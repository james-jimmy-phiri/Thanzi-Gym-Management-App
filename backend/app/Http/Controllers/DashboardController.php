<?php

namespace App\Http\Controllers;

use App\Models\AttendanceRecord;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\Payment;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $from = $request->date('from') ?? now()->startOfMonth();
        $to = $request->date('to') ?? now();

        $clients = Member::query()->whereNotIn('status', ['archived']);
        $canSeeFinance = $request->user()?->canAccessFinance() ?? false;

        $stats = [
            'registered' => (clone $clients)->count(),
            'active' => (clone $clients)->where('status', 'active')->count(),
            'trial' => (clone $clients)->where('status', 'trial')->count(),
            'new' => (clone $clients)->whereBetween('joined_on', [$from, $to])->count(),
            'expired' => Member::query()->where('status', 'expired')->count(),
            'attendance_today' => AttendanceRecord::query()
                ->whereHas('session', fn ($q) => $q->whereDate('session_date', today()))
                ->where('status', 'present')
                ->count(),
        ];

        if ($canSeeFinance) {
            $stats += [
                'billed' => (float) Invoice::query()->whereBetween('issued_on', [$from, $to])->sum('total'),
                'collected' => (float) Payment::query()->where('status', 'confirmed')->whereBetween('paid_on', [$from, $to])->sum('amount'),
                'outstanding' => (float) Invoice::query()->whereIn('status', ['issued', 'part_paid', 'overdue'])->sum('balance'),
                'overdue' => Invoice::query()->where('status', 'overdue')->count(),
            ];
        }

        $recentMembers = Member::query()
            ->with(['currentMembership.ratePlan', 'lastAttendance.session'])
            ->latest()
            ->limit(8)
            ->get();

        $expiring = Member::query()
            ->whereHas('currentMembership', function ($query) {
                $query->where('status', 'active')
                    ->whereNotNull('ends_on')
                    ->whereBetween('ends_on', [now(), now()->addDays(14)]);
            })
            ->with('currentMembership.ratePlan')
            ->limit(8)
            ->get();

        return Inertia::render('Dashboard', [
            'stats' => $stats,
            'filters' => [
                'from' => $from->toDateString(),
                'to' => $to->toDateString(),
            ],
            'recentMembers' => $recentMembers,
            'expiring' => $expiring,
            'canSeeFinance' => $canSeeFinance,
        ]);
    }
}
