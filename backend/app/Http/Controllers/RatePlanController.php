<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\RatePlan;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class RatePlanController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Plans/Index', [
            'plans' => RatePlan::query()->latest()->get(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);
        $plan = RatePlan::query()->create($data);
        AuditLog::record('plan.created', RatePlan::class, $plan->id, null, $plan->toArray());

        return back()->with('success', 'Rate plan saved.');
    }

    public function update(Request $request, RatePlan $plan): RedirectResponse
    {
        $before = $plan->toArray();
        $plan->update($this->validated($request));
        AuditLog::record('plan.updated', RatePlan::class, $plan->id, $before, $plan->fresh()->toArray());

        return back()->with('success', 'Rate plan updated.');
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
            'is_active' => ['boolean'],
        ]);
    }
}
