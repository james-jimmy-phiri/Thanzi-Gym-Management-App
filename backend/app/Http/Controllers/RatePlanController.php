<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Membership;
use App\Models\RatePlan;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class RatePlanController extends Controller
{
    public function index(Request $request): Response
    {
        $plans = RatePlan::query()
            ->withCount([
                'memberships as active_subscribers_count' => fn ($q) => $q
                    ->where('status', 'active')
                    ->where(fn ($inner) => $inner->whereNull('ends_on')->orWhere('ends_on', '>=', today())),
                'memberships as total_subscribers_count',
            ])
            ->orderByDesc('is_active')
            ->orderByDesc('active_subscribers_count')
            ->orderBy('amount')
            ->get();

        $topPlan = $plans
            ->where('is_active', true)
            ->sortByDesc('active_subscribers_count')
            ->first();

        $activeSubscribers = (int) Membership::query()
            ->where('status', 'active')
            ->where(fn ($q) => $q->whereNull('ends_on')->orWhere('ends_on', '>=', today()))
            ->count();

        return Inertia::render('Plans/Index', [
            'plans' => $plans,
            'canManage' => $request->user()?->hasRole('admin', 'owner', 'manager') ?? false,
            'popularPlanId' => ($topPlan && $topPlan->active_subscribers_count > 0) ? $topPlan->id : null,
            'stats' => [
                'total' => $plans->count(),
                'active' => $plans->where('is_active', true)->count(),
                'inactive' => $plans->where('is_active', false)->count(),
                'subscribers' => $activeSubscribers,
                'top_plan' => $topPlan?->name,
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);
        $plan = RatePlan::query()->create($data);
        AuditLog::record('plan.created', RatePlan::class, $plan->id, null, $plan->toArray());

        return back()->with('success', 'Membership plan created.');
    }

    public function update(Request $request, RatePlan $plan): RedirectResponse
    {
        $before = $plan->toArray();
        $plan->update($this->validated($request));
        AuditLog::record('plan.updated', RatePlan::class, $plan->id, $before, $plan->fresh()->toArray());

        return back()->with('success', 'Membership plan updated.');
    }

    private function validated(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'amount' => ['required', 'numeric', 'min:0'],
            'frequency' => ['required', Rule::in(['daily', 'weekly', 'monthly', 'quarterly', 'annual', 'session'])],
            'validity_days' => ['nullable', 'integer', 'min:1'],
            'effective_from' => ['nullable', 'date'],
            'effective_to' => ['nullable', 'date', 'after_or_equal:effective_from'],
            'conditions' => ['nullable', 'string'],
            'category' => ['nullable', 'string', 'max:80'],
            'discount_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'is_active' => ['boolean'],
        ]);
    }
}
