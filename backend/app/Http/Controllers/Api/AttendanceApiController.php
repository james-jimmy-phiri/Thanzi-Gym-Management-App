<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\AuditLog;
use App\Models\AttendanceSession;
use App\Models\Member;
use App\Services\AttendanceBulkMarker;
use App\Services\AttendanceCheckInService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AttendanceApiController extends Controller
{
    public function roster(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->hasRole('trainer', 'manager', 'admin', 'owner', 'reception'), 403);

        $date = $request->date('date') ?? today();
        $session = AttendanceSession::openGymFor($date, $user->isTrainer() ? $user->id : null);

        $members = Member::query()
            ->whereIn('status', ['active', 'trial'])
            ->when($user->isTrainer(), fn ($q) => $q->where(function ($inner) use ($user) {
                $inner->where('assigned_trainer_id', $user->id)->orWhereNull('assigned_trainer_id');
            }))
            ->orderBy('first_name')
            ->get();

        $records = AttendanceRecord::query()
            ->where('attendance_session_id', $session->id)
            ->get()
            ->keyBy('member_id');

        return response()->json([
            'date' => $date->toDateString(),
            'session_id' => $session->id,
            'roster' => $members->map(fn (Member $member) => [
                'id' => $member->id,
                'member_number' => $member->member_number,
                'name' => $member->full_name,
                'phone' => $member->phone,
                'status' => $member->status,
                'membership_ok' => (bool) $member->currentMembership()->exists(),
                'attendance' => $records->get($member->id)?->status ?? 'not_marked',
            ]),
        ]);
    }

    public function checkIn(Request $request, AttendanceCheckInService $checkIns): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->hasRole('trainer', 'manager', 'admin', 'owner', 'reception', 'cashier'), 403);

        $data = $request->validate([
            'identifier' => ['required', 'string', 'max:120'],
            'source' => ['nullable', Rule::in(['qr', 'barcode', 'manual', 'nfc', 'device', 'fingerprint'])],
            'date' => ['nullable', 'date'],
        ]);

        $result = $checkIns->checkIn(
            $data['identifier'],
            $data['source'] ?? 'qr',
            isset($data['date']) ? $request->date('date') : null,
            $user->id,
        );

        $member = $result['member']->load('currentMembership.ratePlan');
        $membership = $member->currentMembership;
        $daysLeft = $membership?->ends_on
            ? (int) floor((strtotime($membership->ends_on->toDateString()) - strtotime(today()->toDateString())) / 86400)
            : null;

        $warning = match (true) {
            ! $membership => 'no_subscription',
            $daysLeft !== null && $daysLeft < 0 => 'subscription_expired',
            $daysLeft !== null && $daysLeft <= 7 => 'subscription_expiring',
            default => null,
        };

        $canSeeFinance = $user->canAccessFinance();

        return response()->json([
            'success' => true,
            'duplicate' => $result['duplicate'],
            'checked_in_at' => $result['record']->marked_at?->toIso8601String(),
            'source' => $result['record']->source,
            'member' => [
                'id' => $member->id,
                'member_number' => $member->member_number,
                'name' => $member->full_name,
                'phone' => $member->phone,
                'status' => $member->status,
                'outstanding_balance' => $canSeeFinance ? (float) $member->outstandingBalance() : null,
            ],
            'subscription' => $membership ? [
                'plan' => $membership->ratePlan?->name,
                'status' => $membership->status,
                'frequency' => $membership->frequency,
                'agreed_rate' => $canSeeFinance ? $membership->agreed_rate : null,
                'starts_on' => $membership->starts_on?->toDateString(),
                'ends_on' => $membership->ends_on?->toDateString(),
                'days_left' => $daysLeft,
            ] : null,
            'warning' => $warning,
            'can_see_finance' => $canSeeFinance,
            'attendance' => $result['record'],
        ]);
    }

    public function mark(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->hasRole('trainer', 'manager', 'admin', 'owner', 'reception'), 403);

        $data = $request->validate([
            'member_id' => ['required', 'exists:members,id'],
            'date' => ['required', 'date'],
            'status' => ['required', Rule::in(['present', 'absent', 'late', 'excused'])],
            'source' => ['nullable', Rule::in(['trainer', 'app', 'qr', 'barcode', 'nfc', 'device', 'fingerprint'])],
            'notes' => ['nullable', 'string'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $session = AttendanceSession::openGymFor($data['date'], $user->isTrainer() ? $user->id : null);

        // Look across every session on this date (open gym + trainer sessions)
        // so a QR check-in and a manual mark never create duplicate records.
        $existing = AttendanceRecord::query()
            ->where('member_id', $data['member_id'])
            ->whereHas('session', fn ($q) => $q->whereDate('session_date', $data['date']))
            ->latest('marked_at')
            ->first();

        if ($existing) {
            $before = $existing->status;
            $existing->update([
                'previous_status' => $existing->statusSnapshot(),
                'status' => $data['status'],
                'source' => $data['source'] ?? 'app',
                'marked_by' => $user->id,
                'marked_at' => now(),
                'notes' => $data['notes'] ?? $existing->notes,
                'correction_reason' => $data['reason'] ?? $existing->correction_reason,
            ]);
            AuditLog::record('attendance.corrected', AttendanceRecord::class, $existing->id, ['status' => $before], ['status' => $data['status']], $data['reason'] ?? null);
            $record = $existing->fresh();
        } else {
            $record = AttendanceRecord::query()->create([
                'member_id' => $data['member_id'],
                'attendance_session_id' => $session->id,
                'status' => $data['status'],
                'source' => $data['source'] ?? 'app',
                'marked_by' => $user->id,
                'marked_at' => now(),
                'notes' => $data['notes'] ?? null,
            ]);
            AuditLog::record('attendance.marked', AttendanceRecord::class, $record->id, null, $record->toArray());
        }

        return response()->json(['record' => $record]);
    }

    public function bulk(Request $request, AttendanceBulkMarker $bulk): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->hasRole('trainer', 'manager', 'admin', 'owner', 'reception'), 403);

        $data = $request->validate([
            'date' => ['required', 'date'],
            'status' => ['required', Rule::in(['present', 'absent', 'late', 'excused'])],
            'member_ids' => ['nullable', 'array'],
            'member_ids.*' => ['integer', 'exists:members,id'],
        ]);

        $result = $bulk->mark(
            $request->date('date'),
            $data['status'],
            $data['member_ids'] ?? null,
            $user,
            'app',
        );

        return response()->json($result);
    }

    public function summary(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->hasRole('trainer', 'manager', 'admin', 'owner', 'reception', 'auditor'), 403);

        $base = AttendanceRecord::query()->whereIn('status', ['present', 'late']);

        $todayCount = (clone $base)->whereHas('session', fn ($q) => $q->whereDate('session_date', today()))->count();
        $weekCount = (clone $base)->whereHas('session', fn ($q) => $q->whereBetween('session_date', [today()->startOfWeek(), today()->endOfWeek()]))->count();
        $monthCount = (clone $base)->whereHas('session', fn ($q) => $q->whereBetween('session_date', [today()->startOfMonth(), today()->endOfMonth()]))->count();

        $dailyRows = (clone $base)
            ->join('attendance_sessions', 'attendance_records.attendance_session_id', '=', 'attendance_sessions.id')
            ->where('attendance_sessions.session_date', '>=', today()->subDays(13)->toDateString())
            ->selectRaw('attendance_sessions.session_date as d, COUNT(*) as c')
            ->groupBy('d')
            ->pluck('c', 'd');

        $daily = collect(range(13, 0))->map(function ($i) use ($dailyRows) {
            $d = today()->subDays($i);

            return ['label' => $d->format('d'), 'value' => (int) ($dailyRows[$d->toDateString()] ?? 0)];
        })->values();

        $weekly = collect(range(7, 0))->map(function ($i) use ($base) {
            $start = today()->startOfWeek()->subWeeks($i);
            $end = $start->copy()->endOfWeek();
            $count = (clone $base)->whereHas('session', fn ($q) => $q->whereBetween('session_date', [$start->toDateString(), $end->toDateString()]))->count();

            return ['label' => $start->format('d M'), 'value' => $count];
        })->values();

        $monthly = collect(range(5, 0))->map(function ($i) use ($base) {
            $start = today()->startOfMonth()->subMonths($i);
            $end = $start->copy()->endOfMonth();
            $count = (clone $base)->whereHas('session', fn ($q) => $q->whereBetween('session_date', [$start->toDateString(), $end->toDateString()]))->count();

            return ['label' => $start->format('M'), 'value' => $count];
        })->values();

        return response()->json([
            'stats' => [
                'today' => $todayCount,
                'this_week' => $weekCount,
                'this_month' => $monthCount,
            ],
            'series' => [
                'daily' => $daily,
                'weekly' => $weekly,
                'monthly' => $monthly,
            ],
        ]);
    }
}
