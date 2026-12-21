<?php

namespace App\Http\Controllers;

use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\AuditLog;
use App\Models\Member;
use App\Services\AttendanceCheckInService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AttendanceController extends Controller
{
    public function index(Request $request): Response
    {
        $date = $request->date('date') ?? today();
        $user = $request->user();
        $session = AttendanceSession::openGymFor($date, $user->isTrainer() ? $user->id : null);

        $membersQuery = Member::query()
            ->whereIn('status', ['active', 'trial'])
            ->with(['currentMembership.ratePlan']);

        if ($user->isTrainer()) {
            $membersQuery->where(function ($q) use ($user) {
                $q->where('assigned_trainer_id', $user->id)
                    ->orWhereNull('assigned_trainer_id');
            });
        }

        $members = $membersQuery->orderBy('first_name')->get();
        $records = AttendanceRecord::query()
            ->where('attendance_session_id', $session->id)
            ->get()
            ->keyBy('member_id');

        $roster = $members->map(function (Member $member) use ($records) {
            $record = $records->get($member->id);
            return [
                'id' => $member->id,
                'member_number' => $member->member_number,
                'name' => $member->full_name,
                'phone' => $member->phone,
                'status' => $member->status,
                'membership_ok' => (bool) $member->currentMembership,
                'attendance' => $record?->status ?? 'not_marked',
                'record_id' => $record?->id,
            ];
        });

        return Inertia::render('Attendance/Index', [
            'date' => $date->toDateString(),
            'session' => $session,
            'roster' => $roster,
            'summary' => [
                'present' => $records->where('status', 'present')->count(),
                'late' => $records->where('status', 'late')->count(),
                'absent' => $records->where('status', 'absent')->count(),
                'excused' => $records->where('status', 'excused')->count(),
            ],
        ]);
    }

    public function checkIn(Request $request, AttendanceCheckInService $checkIns): RedirectResponse
    {
        $data = $request->validate([
            'identifier' => ['required', 'string', 'max:120'],
            'source' => ['nullable', Rule::in(['qr', 'barcode', 'nfc', 'device', 'fingerprint'])],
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
        $session = AttendanceSession::openGymFor($data['date'], $user->isTrainer() ? $user->id : null);
        $existing = AttendanceRecord::query()
            ->where('member_id', $data['member_id'])
            ->where('attendance_session_id', $session->id)
            ->first();

        if ($existing) {
            $before = $existing->status;
            $existing->update([
                'previous_status' => ['status' => $before, 'at' => now()->toIso8601String()],
                'status' => $data['status'],
                'notes' => $data['notes'] ?? $existing->notes,
                'correction_reason' => $data['reason'] ?? $existing->correction_reason,
                'marked_by' => $user->id,
                'marked_at' => now(),
                'source' => 'trainer',
            ]);
            AuditLog::record('attendance.corrected', AttendanceRecord::class, $existing->id, ['status' => $before], ['status' => $data['status']], $data['reason'] ?? null);
        } else {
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
}
