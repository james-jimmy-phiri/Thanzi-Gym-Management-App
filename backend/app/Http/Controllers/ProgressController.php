<?php

namespace App\Http\Controllers;

use App\Models\Member;
use App\Models\ProgressEntry;
use App\Models\ProgressGoal;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ProgressController extends Controller
{
    public function index(Request $request): Response
    {
        $memberId = $request->integer('member_id') ?: null;
        $member = $memberId ? Member::query()->with(['progressGoals', 'progressEntries.trainer', 'progressReports'])->find($memberId) : null;

        return Inertia::render('Progress/Index', [
            'members' => Member::query()->orderBy('first_name')->get(['id', 'first_name', 'last_name', 'member_number']),
            'member' => $member,
        ]);
    }

    public function storeGoal(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'member_id' => ['required', 'exists:members,id'],
            'goal' => ['required', 'string', 'max:255'],
            'baseline' => ['nullable', 'string', 'max:120'],
            'target' => ['nullable', 'string', 'max:120'],
            'starts_on' => ['nullable', 'date'],
            'target_on' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        ProgressGoal::query()->create($data);

        return back()->with('success', 'Goal saved.');
    }

    public function storeEntry(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'member_id' => ['required', 'exists:members,id'],
            'measured_on' => ['required', 'date'],
            'metric' => ['required', 'string', 'max:80'],
            'value' => ['required', 'string', 'max:80'],
            'unit' => ['nullable', 'string', 'max:32'],
            'notes' => ['nullable', 'string'],
        ]);

        ProgressEntry::query()->create([
            ...$data,
            'trainer_id' => $request->user()->id,
        ]);

        return back()->with('success', 'Progress entry saved.');
    }
}
