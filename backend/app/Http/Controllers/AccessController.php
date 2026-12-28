<?php

namespace App\Http\Controllers;

use App\Models\AttendanceRecord;
use App\Models\Member;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AccessController extends Controller
{
    /** Check-in desk: live today view for front-desk staff. */
    public function checkIn(Request $request): Response
    {
        $user = $request->user();
        $trainerScoped = $user->isTrainer() && ! $user->hasRole('admin', 'owner', 'manager', 'reception');
        $today = today();

        // Scope by assigned/unassigned member (not session.trainer_id), because
        // QR/barcode/manual check-ins create an Open gym session with trainer_id = null.
        $baseQuery = AttendanceRecord::query()
            ->with(['member:id,member_number,first_name,last_name,status,avatar_path', 'session:id,session_date,name'])
            ->whereHas('session', fn ($q) => $q->whereDate('session_date', $today))
            ->when($trainerScoped, fn ($q) => $q->whereHas('member', function ($m) use ($user) {
                $m->where('assigned_trainer_id', $user->id)
                    ->orWhereNull('assigned_trainer_id');
            }));

        // Accurate stats & hourly distribution across ALL of today's records (no truncation!).
        $allToday = (clone $baseQuery)->get();

        $summary = [
            'checked_in' => $allToday->whereIn('status', ['present', 'late'])->count(),
            'present' => $allToday->where('status', 'present')->count(),
            'late' => $allToday->where('status', 'late')->count(),
            'absent' => $allToday->where('status', 'absent')->count(),
            'excused' => $allToday->where('status', 'excused')->count(),
        ];

        $expected = Member::query()
            ->whereIn('status', ['active', 'trial'])
            ->when($trainerScoped, fn ($q) => $q->where(function ($inner) use ($user) {
                $inner->where('assigned_trainer_id', $user->id)->orWhereNull('assigned_trainer_id');
            }))
            ->count();

        // Hourly check-in distribution for today (05:00–22:00)
        $hourly = collect(range(5, 22))->map(function ($hour) use ($allToday) {
            return [
                'hour' => sprintf('%02d:00', $hour),
                'count' => $allToday->filter(
                    fn ($r) => $r->marked_at && (int) $r->marked_at->format('G') === $hour
                        && in_array($r->status, ['present', 'late'], true)
                )->count(),
            ];
        })->values()->all();

        $peak = collect($hourly)->sortByDesc('count')->first();
        $peakHour = ($peak && $peak['count'] > 0) ? $peak['hour'] : null;

        $sources = $allToday
            ->whereIn('status', ['present', 'late'])
            ->groupBy('source')
            ->map(fn ($items, $source) => [
                'source' => (string) $source,
                'count' => $items->count(),
            ])
            ->sortByDesc('count')
            ->values()
            ->all();

        $recent = $allToday
            ->sortByDesc(fn ($r) => $r->marked_at?->timestamp ?? $r->id)
            ->take(40)
            ->map(fn ($r) => [
                'id' => $r->id,
                'member_id' => $r->member_id,
                'member_name' => $r->member?->full_name ?? 'Unknown',
                'member_number' => $r->member?->member_number ?? '',
                'member_status' => $r->member?->status ?? '',
                'avatar_path' => $r->member?->avatar_path,
                'status' => $r->status,
                'source' => $r->source,
                'session' => $r->session?->name ?? 'Open gym',
                'time' => $r->marked_at?->format('H:i'),
            ])
            ->values();

        return Inertia::render('Access/CheckIn', [
            'today' => $today->toDateString(),
            'summary' => $summary,
            'expected' => $expected,
            'peakHour' => $peakHour,
            'sources' => $sources,
            'hourly' => $hourly,
            'recent' => $recent,
            'canViewMembers' => $user->hasRole('admin', 'owner', 'manager', 'reception', 'auditor'),
        ]);
    }
}
