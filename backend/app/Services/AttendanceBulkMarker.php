<?php

namespace App\Services;

use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\AuditLog;
use App\Models\Member;
use App\Models\User;
use Illuminate\Support\Carbon;

class AttendanceBulkMarker
{
    /**
     * Mark every in-scope member that does not already have an attendance
     * record for the given date. Members who already have a record (check-in,
     * individual mark or earlier bulk mark) are skipped so corrections are
     * never overwritten by a bulk action.
     *
     * @param  list<int>|null  $memberIds  Restrict to these members; null = whole roster scope.
     * @return array{marked: int, skipped: int, session_id: int|null}
     */
    public function mark(Carbon|string $date, string $status, ?array $memberIds, User $user, string $source = 'trainer'): array
    {
        $trainerScoped = $user->isTrainer() && ! $user->hasRole('admin', 'owner', 'manager', 'reception');

        $memberQuery = Member::query()
            ->whereIn('status', ['active', 'trial'])
            ->when($trainerScoped, fn ($q) => $q->where(function ($inner) use ($user) {
                $inner->where('assigned_trainer_id', $user->id)->orWhereNull('assigned_trainer_id');
            }))
            ->when($memberIds, fn ($q) => $q->whereIn('id', $memberIds));

        $memberIdsInScope = $memberQuery->pluck('id');
        if ($memberIdsInScope->isEmpty()) {
            return ['marked' => 0, 'skipped' => 0, 'session_id' => null];
        }

        $dateString = $date instanceof Carbon ? $date->toDateString() : $date;

        $alreadyMarked = AttendanceRecord::query()
            ->whereIn('member_id', $memberIdsInScope)
            ->whereHas('session', fn ($q) => $q->whereDate('session_date', $dateString))
            ->pluck('member_id');

        $toMark = $memberIdsInScope->diff($alreadyMarked)->values();
        if ($toMark->isEmpty()) {
            return ['marked' => 0, 'skipped' => $alreadyMarked->count(), 'session_id' => null];
        }

        $session = AttendanceSession::openGymFor($dateString, $trainerScoped ? $user->id : null);

        foreach ($toMark as $memberId) {
            AttendanceRecord::query()->create([
                'member_id' => $memberId,
                'attendance_session_id' => $session->id,
                'status' => $status,
                'source' => $source,
                'marked_by' => $user->id,
                'marked_at' => now(),
                'notes' => 'Bulk mark',
            ]);
        }

        AuditLog::record(
            'attendance.bulk_marked',
            AttendanceRecord::class,
            null,
            null,
            [
                'date' => $dateString,
                'status' => $status,
                'session_id' => $session->id,
                'marked' => $toMark->all(),
                'skipped' => $alreadyMarked->count(),
            ],
        );

        return ['marked' => $toMark->count(), 'skipped' => $alreadyMarked->count(), 'session_id' => $session->id];
    }
}
