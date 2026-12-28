<?php

namespace App\Http\Controllers;

use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\AuditLog;
use App\Models\GymProfile;
use App\Models\Member;
use App\Services\AttendanceBulkMarker;
use App\Services\AttendanceCheckInService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AttendanceController extends Controller
{
    public function index(Request $request): Response
    {
        $date = $request->date('date') ?? today();
        $dateString = $date->toDateString();
        $user = $request->user();
        $trainerScoped = $user->isTrainer() && ! $user->hasRole('admin', 'owner', 'manager', 'reception');
        $session = AttendanceSession::openGymFor($date, $trainerScoped ? $user->id : null);

        $membersQuery = Member::query()
            ->whereIn('status', ['active', 'trial'])
            ->with(['currentMembership.ratePlan']);

        if ($trainerScoped) {
            $membersQuery->where(function ($q) use ($user) {
                $q->where('assigned_trainer_id', $user->id)
                    ->orWhereNull('assigned_trainer_id');
            });
        }

        $members = $membersQuery->orderBy('first_name')->get();

        // Include check-ins logged on Open gym (trainer_id = null) as well as trainer-specific sessions
        // so QR/barcode check-ins always appear on the roster for the selected day.
        $records = AttendanceRecord::query()
            ->whereHas('session', fn ($q) => $q->whereDate('session_date', $dateString))
            ->when($trainerScoped, fn ($q) => $q->whereIn('member_id', $members->pluck('id')))
            ->orderByDesc('marked_at')
            ->get()
            ->unique('member_id')
            ->keyBy('member_id');

        $roster = $members->map(function (Member $member) use ($records) {
            $record = $records->get($member->id);

            return [
                'id' => $member->id,
                'member_number' => $member->member_number,
                'name' => $member->full_name,
                'phone' => $member->phone,
                'status' => $member->status,
                'plan' => $member->currentMembership?->ratePlan?->name,
                'membership_ok' => (bool) $member->currentMembership,
                'attendance' => $record?->status ?? 'not_marked',
                'source' => $record?->source,
                'time' => $record?->marked_at?->format('H:i'),
                'record_id' => $record?->id,
            ];
        })->values();

        // Single grouped fetch for the last 6 months (fast, zero N+1 loops!)
        $sixMonthsAgo = now()->subMonths(5)->startOfMonth()->toDateString();
        $history = AttendanceRecord::query()
            ->join('attendance_sessions', 'attendance_records.attendance_session_id', '=', 'attendance_sessions.id')
            ->when($trainerScoped, function ($q) use ($user) {
                $q->join('members', 'attendance_records.member_id', '=', 'members.id')
                    ->where(function ($inner) use ($user) {
                        $inner->where('members.assigned_trainer_id', $user->id)
                            ->orWhereNull('members.assigned_trainer_id');
                    });
            })
            ->whereIn('attendance_records.status', ['present', 'late'])
            ->where('attendance_sessions.session_date', '>=', $sixMonthsAgo)
            ->select([
                'attendance_sessions.session_date as session_date',
                'attendance_records.marked_at as marked_at',
                'attendance_records.status as status',
            ])
            ->get();

        $byDate = $history->groupBy(fn ($r) => Carbon::parse($r->session_date)->toDateString());

        $todayKey = today()->toDateString();
        $weekStart = now()->startOfWeek()->toDateString();
        $weekEnd = now()->endOfWeek()->toDateString();
        $monthStart = now()->startOfMonth()->toDateString();
        $monthEnd = now()->endOfMonth()->toDateString();

        $monthCount = $history->filter(function ($r) use ($monthStart, $monthEnd) {
            $d = Carbon::parse($r->session_date)->toDateString();

            return $d >= $monthStart && $d <= $monthEnd;
        })->count();

        $periodStats = [
            'today' => $byDate->get($todayKey)?->count() ?? 0,
            'week' => $history->filter(function ($r) use ($weekStart, $weekEnd) {
                $d = Carbon::parse($r->session_date)->toDateString();

                return $d >= $weekStart && $d <= $weekEnd;
            })->count(),
            'month' => $monthCount,
            'daily_avg' => round($monthCount / max(1, (int) now()->day), 1),
        ];

        $dailySeries = collect(range(13, 0))->map(function ($i) use ($byDate) {
            $d = today()->subDays($i);
            $key = $d->toDateString();

            return [
                'label' => $d->format('D d'),
                'date' => $key,
                'value' => $byDate->get($key)?->count() ?? 0,
            ];
        })->values()->all();

        $weeklySeries = collect(range(7, 0))->map(function ($i) use ($history) {
            $start = now()->subWeeks($i)->startOfWeek();
            $end = $start->copy()->endOfWeek();
            $sKey = $start->toDateString();
            $eKey = $end->toDateString();

            return [
                'label' => $i === 0 ? 'This wk' : $start->format('d M'),
                'date' => "{$sKey} – {$eKey}",
                'value' => $history->filter(function ($r) use ($sKey, $eKey) {
                    $d = Carbon::parse($r->session_date)->toDateString();

                    return $d >= $sKey && $d <= $eKey;
                })->count(),
            ];
        })->values()->all();

        $monthlySeries = collect(range(5, 0))->map(function ($i) use ($history) {
            $start = now()->subMonths($i)->startOfMonth();
            $end = $start->copy()->endOfMonth();
            $sKey = $start->toDateString();
            $eKey = $end->toDateString();

            return [
                'label' => $start->format('M Y'),
                'date' => $start->format('F Y'),
                'value' => $history->filter(function ($r) use ($sKey, $eKey) {
                    $d = Carbon::parse($r->session_date)->toDateString();

                    return $d >= $sKey && $d <= $eKey;
                })->count(),
            ];
        })->values()->all();

        return Inertia::render('Attendance/Index', [
            'date' => $dateString,
            'session' => $session,
            'roster' => $roster,
            'periodStats' => $periodStats,
            'charts' => [
                'daily' => $dailySeries,
                'weekly' => $weeklySeries,
                'monthly' => $monthlySeries,
            ],
            'summary' => [
                'present' => $records->where('status', 'present')->count(),
                'late' => $records->where('status', 'late')->count(),
                'absent' => $records->where('status', 'absent')->count(),
                'excused' => $records->where('status', 'excused')->count(),
            ],
            'canViewMembers' => $user->hasRole('admin', 'owner', 'manager', 'reception', 'auditor'),
        ]);
    }

    public function checkIn(Request $request, AttendanceCheckInService $checkIns): RedirectResponse
    {
        $data = $request->validate([
            'identifier' => ['required', 'string', 'max:120'],
            'source' => ['nullable', Rule::in(['qr', 'barcode', 'manual', 'nfc', 'device', 'fingerprint'])],
            'date' => ['nullable', 'date'],
        ]);

        $result = $checkIns->checkIn(
            $data['identifier'],
            $data['source'] ?? 'qr',
            isset($data['date']) ? $request->date('date') : null,
            $request->user()->id,
        );

        $message = $result['duplicate']
            ? "{$result['member']->full_name} already checked in today."
            : "{$result['member']->full_name} checked in.";

        return back()->with('success', $message);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'member_id' => ['required', 'exists:members,id'],
            'date' => ['required', 'date'],
            'status' => ['required', Rule::in(['present', 'absent', 'late', 'excused'])],
            'notes' => ['nullable', 'string'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $user = $request->user();
        $trainerScoped = $user->isTrainer() && ! $user->hasRole('admin', 'owner', 'manager', 'reception');

        // Look up any existing record for this member on this date first (handles QR/desk check-ins cleanly).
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
                'notes' => $data['notes'] ?? $existing->notes,
                'correction_reason' => $data['reason'] ?? $existing->correction_reason,
                'marked_by' => $user->id,
                'marked_at' => now(),
                'source' => 'trainer',
            ]);
            AuditLog::record('attendance.corrected', AttendanceRecord::class, $existing->id, ['status' => $before], ['status' => $data['status']], $data['reason'] ?? null);
        } else {
            $session = AttendanceSession::openGymFor($data['date'], $trainerScoped ? $user->id : null);
            $record = AttendanceRecord::query()->create([
                'member_id' => $data['member_id'],
                'attendance_session_id' => $session->id,
                'status' => $data['status'],
                'source' => 'trainer',
                'marked_by' => $user->id,
                'marked_at' => now(),
                'notes' => $data['notes'] ?? null,
            ]);
            AuditLog::record('attendance.marked', AttendanceRecord::class, $record->id, null, $record->toArray());
        }

        return back()->with('success', 'Attendance saved.');
    }

    public function bulk(Request $request, AttendanceBulkMarker $bulk): RedirectResponse
    {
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
            $request->user(),
            'trainer',
        );

        return back()->with('success', "Bulk mark complete: {$result['marked']} marked, {$result['skipped']} already recorded.");
    }

    public function register(Request $request)
    {
        $date = $request->date('date') ?? today();
        $dateString = $date->toDateString();
        $user = $request->user();
        $trainerScoped = $user->isTrainer() && ! $user->hasRole('admin', 'owner', 'manager', 'reception');

        $members = Member::query()
            ->whereIn('status', ['active', 'trial'])
            ->with('currentMembership.ratePlan')
            ->when($trainerScoped, fn ($q) => $q->where(function ($inner) use ($user) {
                $inner->where('assigned_trainer_id', $user->id)->orWhereNull('assigned_trainer_id');
            }))
            ->orderBy('first_name')
            ->get();

        $records = AttendanceRecord::query()
            ->whereHas('session', fn ($q) => $q->whereDate('session_date', $dateString))
            ->with('marker:id,name')
            ->get()
            ->unique('member_id')
            ->keyBy('member_id');

        $rows = $members->map(function (Member $member) use ($records) {
            $record = $records->get($member->id);

            return [
                'member_number' => $member->member_number,
                'name' => $member->full_name,
                'phone' => $member->phone,
                'plan' => $member->currentMembership?->ratePlan?->name,
                'status' => $record?->status ?? 'not_marked',
                'time' => $record?->marked_at?->format('H:i'),
                'source' => $record?->source,
                'marked_by' => $record?->marker?->name,
            ];
        })->values();

        return response()->view('attendance.register', [
            'gym' => GymProfile::current(),
            'date' => $dateString,
            'rows' => $rows,
            'generatedBy' => $user->name,
            'generatedAt' => now(),
        ]);
    }
}
