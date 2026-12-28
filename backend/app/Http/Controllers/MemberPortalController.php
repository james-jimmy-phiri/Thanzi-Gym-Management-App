<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Member;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class MemberPortalController extends Controller
{
    public function show(Request $request): Response|RedirectResponse
    {
        if ($request->user()->isMember() && ! $request->user()->member_id) {
            return redirect()->route('invite.complete');
        }

        $member = $this->member($request)->load([
            'currentMembership.ratePlan',
            'trainer:id,name,phone',
            'attendanceRecords' => fn ($q) => $q->with('session:id,session_date,name')->latest('marked_at')->limit(10),
            'invoices' => fn ($q) => $q->latest('issued_on')->limit(6),
            'payments' => fn ($q) => $q->latest('paid_on')->limit(6),
            'progressGoals' => fn ($q) => $q->latest()->limit(6),
            'progressEntries' => fn ($q) => $q->latest('measured_on')->limit(6),
        ]);

        // Single query for the past year of attendance records (zero N+1 chart queries!).
        $yearRecords = $member->attendanceRecords()
            ->join('attendance_sessions', 'attendance_records.attendance_session_id', '=', 'attendance_sessions.id')
            ->where('attendance_sessions.session_date', '>=', today()->subYear()->toDateString())
            ->select([
                'attendance_sessions.session_date as session_date',
                'attendance_sessions.name as session_name',
                'attendance_records.status as status',
                'attendance_records.source as source',
                'attendance_records.marked_at as marked_at',
            ])
            ->orderByDesc('attendance_records.marked_at')
            ->get();

        $attendedRecords = $yearRecords->whereIn('status', ['present', 'late']);
        $byDate = $attendedRecords->groupBy(fn ($r) => Carbon::parse($r->session_date)->toDateString());

        $attendedDates = $attendedRecords
            ->where('status', 'present')
            ->map(fn ($r) => Carbon::parse($r->session_date)->toDateString())
            ->unique()
            ->values();

        $lateDates = $attendedRecords
            ->where('status', 'late')
            ->map(fn ($r) => Carbon::parse($r->session_date)->toDateString())
            ->unique()
            ->values();

        $attendanceByDate = $yearRecords
            ->groupBy(fn ($r) => Carbon::parse($r->session_date)->toDateString())
            ->map(function ($items) {
                $first = $items->first();

                return [
                    'status' => $first->status,
                    'session' => $first->session_name ?? 'Open gym',
                    'source' => $first->source,
                    'time' => $first->marked_at ? Carbon::parse($first->marked_at)->format('H:i') : null,
                ];
            });

        // Compute current consecutive day streak (allowing today not yet visited if yesterday was visited).
        $allAttendedSet = $byDate->keys()->flip();
        $streak = 0;
        $cursor = $allAttendedSet->has(today()->toDateString()) ? today()->copy() : today()->subDay();
        while ($allAttendedSet->has($cursor->toDateString())) {
            $streak++;
            $cursor->subDay();
        }

        $weekStart = now()->startOfWeek()->toDateString();
        $weekEnd = now()->endOfWeek()->toDateString();
        $monthStart = now()->startOfMonth()->toDateString();
        $monthEnd = now()->endOfMonth()->toDateString();

        $visitsThisWeek = $attendedRecords->filter(function ($r) use ($weekStart, $weekEnd) {
            $d = Carbon::parse($r->session_date)->toDateString();

            return $d >= $weekStart && $d <= $weekEnd;
        })->count();

        $visitsThisMonth = $attendedRecords->filter(function ($r) use ($monthStart, $monthEnd) {
            $d = Carbon::parse($r->session_date)->toDateString();

            return $d >= $monthStart && $d <= $monthEnd;
        })->count();

        $attendanceSeries = [
            'daily' => collect(range(13, 0))->map(function ($i) use ($byDate) {
                $d = today()->subDays($i);
                $key = $d->toDateString();

                return [
                    'label' => $d->format('D d'),
                    'value' => $byDate->get($key)?->count() ?? 0,
                ];
            })->values()->all(),
            'weekly' => collect(range(7, 0))->map(function ($i) use ($attendedRecords) {
                $start = now()->subWeeks($i)->startOfWeek();
                $end = $start->copy()->endOfWeek();
                $sKey = $start->toDateString();
                $eKey = $end->toDateString();

                return [
                    'label' => $i === 0 ? 'This wk' : $start->format('d M'),
                    'value' => $attendedRecords->filter(function ($r) use ($sKey, $eKey) {
                        $d = Carbon::parse($r->session_date)->toDateString();

                        return $d >= $sKey && $d <= $eKey;
                    })->count(),
                ];
            })->values()->all(),
            'monthly' => collect(range(5, 0))->map(function ($i) use ($attendedRecords) {
                $start = now()->subMonths($i)->startOfMonth();
                $end = $start->copy()->endOfMonth();
                $sKey = $start->toDateString();
                $eKey = $end->toDateString();

                return [
                    'label' => $start->format('M'),
                    'value' => $attendedRecords->filter(function ($r) use ($sKey, $eKey) {
                        $d = Carbon::parse($r->session_date)->toDateString();

                        return $d >= $sKey && $d <= $eKey;
                    })->count(),
                ];
            })->values()->all(),
        ];

        $membership = $member->currentMembership;
        $endsOn = $membership?->ends_on;

        return Inertia::render('Me/Index', [
            'member' => $member->only([
                'id', 'member_number', 'qr_token', 'first_name', 'last_name', 'phone', 'email',
                'gender', 'date_of_birth', 'joined_on', 'status', 'emergency_name',
                'emergency_phone', 'whatsapp_opt_in', 'notes', 'avatar_url',
            ]),
            'qrPayload' => 'thanzi:member:'.$member->qr_token,
            'plan' => $membership?->ratePlan?->only(['name', 'amount', 'frequency']),
            'membershipStarts' => $membership?->starts_on?->toDateString(),
            'membershipEnds' => $endsOn?->toDateString(),
            'membershipDaysLeft' => $endsOn
                ? (int) floor((strtotime($endsOn->toDateString()) - strtotime(today()->toDateString())) / 86400)
                : null,
            'trainer' => $member->trainer ? $member->trainer->only(['name', 'phone']) : null,
            'outstandingBalance' => (float) $member->outstandingBalance(),
            'visitsThisMonth' => $visitsThisMonth,
            'visitsThisWeek' => $visitsThisWeek,
            'currentStreak' => $streak,
            'attendedDates' => $attendedDates,
            'lateDates' => $lateDates,
            'attendanceByDate' => $attendanceByDate,
            'attendanceSeries' => $attendanceSeries,
            'totalVisits' => $member->attendanceRecords()->whereIn('status', ['present', 'late'])->count(),
            'lastVisit' => $member->lastAttendance?->session?->session_date?->toDateString()
                ?? $member->lastAttendance?->marked_at?->toDateString(),
            'attendance' => $member->attendanceRecords->map(fn ($r) => [
                'id' => $r->id,
                'date' => $r->session?->session_date?->toDateString() ?? $r->marked_at?->toDateString(),
                'session' => $r->session?->name ?? 'Open gym',
                'status' => $r->status,
                'source' => $r->source,
                'marked_at' => $r->marked_at?->format('H:i'),
            ])->values(),
            'invoices' => $member->invoices->map(fn ($i) => [
                'id' => $i->id,
                'invoice_number' => $i->invoice_number,
                'total' => (float) $i->total,
                'balance' => (float) $i->balance,
                'status' => $i->status,
                'due_on' => $i->due_on?->toDateString(),
            ])->values(),
            'payments' => $member->payments->map(fn ($p) => [
                'id' => $p->id,
                'receipt_number' => $p->receipt_number,
                'amount' => (float) $p->amount,
                'method' => $p->method,
                'paid_on' => $p->paid_on?->toDateString(),
                'status' => $p->status,
            ])->values(),
            'goals' => $member->progressGoals->map(fn ($g) => [
                'id' => $g->id,
                'goal' => $g->goal,
                'baseline' => $g->baseline,
                'target' => $g->target,
                'target_on' => $g->target_on?->toDateString(),
                'status' => $g->status,
            ])->values(),
            'progressEntries' => $member->progressEntries->map(fn ($e) => [
                'id' => $e->id,
                'metric' => $e->metric,
                'value' => $e->value,
                'unit' => $e->unit,
                'measured_on' => $e->measured_on?->toDateString(),
            ])->values(),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $member = $this->member($request);

        $data = $request->validate([
            'phone' => ['required', 'string', 'max:32', Rule::unique('members', 'phone')->ignore($member->id)],
            'email' => ['nullable', 'email', Rule::unique('members', 'email')->ignore($member->id)],
            'gender' => ['nullable', 'string', 'max:32'],
            'date_of_birth' => ['nullable', 'date'],
            'emergency_name' => ['nullable', 'string', 'max:120'],
            'emergency_phone' => ['nullable', 'string', 'max:32'],
            'whatsapp_opt_in' => ['boolean'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'avatar' => ['nullable', 'image', 'max:4096'],
            'remove_avatar' => ['nullable', 'boolean'],
        ]);

        $avatarPath = $member->avatar_path;
        if ($request->boolean('remove_avatar')) {
            if ($avatarPath) {
                Storage::disk('public')->delete($avatarPath);
            }
            $avatarPath = null;
        }
        if ($request->hasFile('avatar')) {
            if ($avatarPath) {
                Storage::disk('public')->delete($avatarPath);
            }
            $avatarPath = $request->file('avatar')->store('avatars/members', 'public');
        }
        unset($data['avatar'], $data['remove_avatar']);
        $data['avatar_path'] = $avatarPath;

        $before = $member->only(array_keys($data));
        $member->update($data);
        $request->user()->update(['avatar_path' => $avatarPath]);
        AuditLog::record('member.self_updated', Member::class, $member->id, $before, $member->fresh()->only(array_keys($data)));

        return back()->with('success', 'Your details were saved.');
    }

    private function member(Request $request): Member
    {
        $member = $request->user()->member;
        abort_unless($member, 403, 'No client profile is linked to this account.');

        return $member;
    }
}
