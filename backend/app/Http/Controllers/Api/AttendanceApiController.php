<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\Member;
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
            'source' => ['nullable', Rule::in(['qr', 'barcode', 'nfc', 'device', 'fingerprint'])],
            'date' => ['nullable', 'date'],
        ]);

        $result = $checkIns->checkIn(
            $data['identifier'],
            $data['source'] ?? 'qr',
            isset($data['date']) ? $request->date('date') : null,
            $user->id,
        );

        return response()->json([
            'duplicate' => $result['duplicate'],
            'member' => [
                'id' => $result['member']->id,
                'member_number' => $result['member']->member_number,
                'name' => $result['member']->full_name,
                'status' => $result['member']->status,
            ],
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
            'source' => ['nullable', Rule::in(['trainer', 'app', 'qr'])],
            'notes' => ['nullable', 'string'],
        ]);

        $session = AttendanceSession::openGymFor($data['date'], $user->isTrainer() ? $user->id : null);

        $record = AttendanceRecord::query()->updateOrCreate(
            [
                'member_id' => $data['member_id'],
                'attendance_session_id' => $session->id,
            ],
            [
                'status' => $data['status'],
                'source' => $data['source'] ?? 'app',
                'marked_by' => $user->id,
                'marked_at' => now(),
                'notes' => $data['notes'] ?? null,
            ]
        );

        return response()->json(['record' => $record]);
    }
}
