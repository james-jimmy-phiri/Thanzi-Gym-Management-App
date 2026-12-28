<?php

namespace App\Http\Controllers;

use App\Models\Membership;
use App\Models\RatePlan;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SubscriptionController extends Controller
{
    public function index(Request $request): Response
    {
        $group = $request->string('group')->toString() ?: 'active';
        $search = $request->string('q')->toString();
        $planId = $request->integer('plan') ?: null;

        $subscriptions = Membership::query()
            ->with(['member:id,member_number,first_name,last_name,phone,status,avatar_path', 'ratePlan:id,name,amount,frequency'])
            ->when($group === 'active', fn ($q) => $q->where('status', 'active')
                ->where(fn ($inner) => $inner->whereNull('ends_on')->orWhere('ends_on', '>=', today())))
            ->when($group === 'expiring', fn ($q) => $q->where('status', 'active')
                ->whereNotNull('ends_on')
                ->whereBetween('ends_on', [today(), today()->addDays(30)]))
            ->when($group === 'expired', fn ($q) => $q->where('status', 'active')
                ->whereNotNull('ends_on')
                ->where('ends_on', '<', today()))
            ->when($group === 'ended', fn ($q) => $q->where('status', 'ended'))
            ->when($planId, fn ($q) => $q->where('rate_plan_id', $planId))
            ->when($search !== '', fn ($q) => $q->whereHas('member', fn ($m) => $m->search($search)))
            ->orderByRaw("CASE WHEN status = 'active' AND ends_on IS NOT NULL THEN 0 ELSE 1 END")
            ->orderBy('ends_on')
            ->latest()
            ->paginate(20)
            ->withQueryString();

        $activeCurrent = Membership::query()
            ->where('status', 'active')
            ->where(fn ($q) => $q->whereNull('ends_on')->orWhere('ends_on', '>=', today()));

        $counts = [
            'active' => (clone $activeCurrent)->count(),
            'expiring' => Membership::query()->where('status', 'active')
                ->whereNotNull('ends_on')->whereBetween('ends_on', [today(), today()->addDays(30)])->count(),
            'expired' => Membership::query()->where('status', 'active')
                ->whereNotNull('ends_on')->where('ends_on', '<', today())->count(),
            'ended' => Membership::query()->where('status', 'ended')->count(),
            'all' => Membership::query()->count(),
        ];

        // Normalized monthly recurring revenue across recurring plan frequencies.
        $mrr = (float) (clone $activeCurrent)->get(['agreed_rate', 'frequency'])
            ->sum(function (Membership $m) {
                $rate = (float) $m->agreed_rate;

                return match ($m->frequency) {
                    'weekly' => $rate * 4.33,
                    'monthly' => $rate,
                    'quarterly' => $rate / 3,
                    'annual' => $rate / 12,
                    default => 0,
                };
            });

        $stats = [
            'active' => $counts['active'],
            'expiring_30' => $counts['expiring'],
            'expired' => $counts['expired'],
            'ended' => $counts['ended'],
            'monthly_value' => (float) (clone $activeCurrent)->where('frequency', 'monthly')->sum('agreed_rate'),
            'estimated_mrr' => round($mrr, 2),
        ];

        $byStatus = [
            ['name' => 'Active', 'value' => $counts['active'], 'color' => '#22c55e'],
            ['name' => 'Expiring ≤30d', 'value' => $counts['expiring'], 'color' => '#f59e0b'],
            ['name' => 'Lapsed', 'value' => $counts['expired'], 'color' => '#ef4444'],
            ['name' => 'Ended', 'value' => $counts['ended'], 'color' => '#64748b'],
        ];

        $byPlan = Membership::query()
            ->join('rate_plans', 'memberships.rate_plan_id', '=', 'rate_plans.id')
            ->where('memberships.status', 'active')
            ->where(fn ($q) => $q->whereNull('memberships.ends_on')->orWhere('memberships.ends_on', '>=', today()))
            ->selectRaw('rate_plans.name, COUNT(*) as value')
            ->groupBy('rate_plans.name')
            ->orderByDesc('value')
            ->limit(6)
            ->get()
            ->map(fn ($row) => ['name' => $row->name, 'value' => (int) $row->value])
            ->all();

        $renewalsForecast = collect(range(0, 3))->map(function ($week) {
            $start = today()->addDays($week * 7);
            $end = $start->copy()->addDays(6);

            return [
                'label' => $week === 0 ? 'This wk' : ($week === 1 ? 'Next wk' : "Wk +{$week}"),
                'value' => Membership::query()
                    ->where('status', 'active')
                    ->whereNotNull('ends_on')
                    ->whereBetween('ends_on', [$start, $end])
                    ->count(),
            ];
        })->values()->all();

        return Inertia::render('Subscriptions/Index', [
            'subscriptions' => $subscriptions,
            'filters' => [
                'q' => $search,
                'group' => $group,
                'plan' => $planId,
            ],
            'counts' => $counts,
            'stats' => $stats,
            'charts' => [
                'byStatus' => $byStatus,
                'byPlan' => $byPlan,
                'renewalsForecast' => $renewalsForecast,
            ],
            'plans' => RatePlan::query()->where('is_active', true)->get(['id', 'name']),
            'canBill' => $request->user()?->hasRole('admin', 'owner', 'manager', 'reception') ?? false,
        ]);
    }
}
