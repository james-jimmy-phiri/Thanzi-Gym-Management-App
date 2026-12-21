<?php

namespace App\Services;

use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\Member;
use App\Models\MemberIdentifier;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

class AttendanceCheckInService
{
    /** @var array<int, string> */
    private const SOURCES = ['qr', 'barcode', 'nfc', 'device', 'fingerprint'];

    public function checkIn(string $identifier, ?string $source = 'qr', Carbon|string|null $date = null, ?int $markedBy = null): array
    {
        $identifier = trim($identifier);
        $source = $source && in_array($source, self::SOURCES, true) ? $source : 'qr';

        if ($identifier === '') {
            throw ValidationException::withMessages(['identifier' => 'Enter a QR, barcode, NFC or member number.']);
        }

        $member = $this->findMember($identifier);
        if (! $member) {
            throw ValidationException::withMessages(['identifier' => 'Unknown member identifier.']);
        }

        if (! in_array($member->status, ['active', 'trial'], true)) {
            throw ValidationException::withMessages(['identifier' => 'This client account is not active.']);
        }

        $dateString = $date instanceof Carbon ? $date->toDateString() : ($date ?? today()->toDateString());
        $existing = AttendanceRecord::query()
            ->where('member_id', $member->id)
            ->whereHas('session', fn ($query) => $query->whereDate('session_date', $dateString))
            ->latest('marked_at')
            ->first();

        if ($existing) {
            if ($existing->status === 'present') {
                return [
                    'member' => $member,
                    'session' => $existing->session,
                    'record' => $existing,
                    'duplicate' => true,
                ];
            }

            $existing->update([
                'status' => 'present',
                'source' => $source,
                'marked_by' => $markedBy,
                'marked_at' => now(),
                'notes' => "Checked in via {$source}",
            ]);

            return [
                'member' => $member,
                'session' => $existing->session,
                'record' => $existing->fresh(),
                'duplicate' => false,
            ];
        }

        $session = AttendanceSession::openGymFor($dateString, null);
        $record = AttendanceRecord::query()->create([
            'member_id' => $member->id,
            'attendance_session_id' => $session->id,
            'status' => 'present',
            'source' => $source,
            'marked_by' => $markedBy,
            'marked_at' => now(),
            'notes' => "Checked in via {$source}",
        ]);

        return [
            'member' => $member,
            'session' => $session,
            'record' => $record,
            'duplicate' => false,
        ];
    }

    private function findMember(string $identifier): ?Member
    {
        $identifierRecord = MemberIdentifier::query()
            ->with('member')
            ->where('is_active', true)
            ->whereNull('blocked_at')
            ->where('value', $identifier)
            ->first();

        if ($identifierRecord?->member) {
            return $identifierRecord->member;
        }

        return Member::query()
            ->where('qr_token', $identifier)
            ->orWhereRaw('LOWER(member_number) = ?', [strtolower($identifier)])
            ->first();
    }
}
