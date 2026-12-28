<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\MotivationalContent;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class MotivationalContentController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Messages/Motivation', [
            'contents' => MotivationalContent::query()
                ->orderBy('sort_order')
                ->orderBy('title')
                ->get(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:120'],
            'body' => ['required', 'string', 'max:1000'],
            'category' => ['nullable', 'string', 'max:60'],
            'image' => ['nullable', 'image', 'max:4096'],
            'is_active' => ['boolean'],
        ]);

        $content = MotivationalContent::create([
            'title' => $data['title'],
            'body' => $data['body'],
            'category' => $data['category'] ?? 'general',
            'image_path' => $request->hasFile('image')
                ? $request->file('image')->store('motivational', 'public')
                : null,
            'is_active' => $request->boolean('is_active', true),
            'sort_order' => (int) MotivationalContent::max('sort_order') + 1,
        ]);

        AuditLog::record('motivational.created', MotivationalContent::class, $content->id, null, $content->toArray());

        return back()->with('success', 'Motivational item added.');
    }

    public function update(Request $request, MotivationalContent $motivational): RedirectResponse
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:120'],
            'body' => ['required', 'string', 'max:1000'],
            'category' => ['nullable', 'string', 'max:60'],
            'image' => ['nullable', 'image', 'max:4096'],
            'is_active' => ['boolean'],
        ]);

        $before = $motivational->toArray();
        $motivational->title = $data['title'];
        $motivational->body = $data['body'];
        $motivational->category = $data['category'] ?? 'general';
        $motivational->is_active = $request->boolean('is_active');
        if ($request->hasFile('image')) {
            if ($motivational->image_path) {
                Storage::disk('public')->delete($motivational->image_path);
            }
            $motivational->image_path = $request->file('image')->store('motivational', 'public');
        }
        $motivational->save();

        AuditLog::record('motivational.updated', MotivationalContent::class, $motivational->id, $before, $motivational->fresh()->toArray());

        return back()->with('success', 'Motivational item updated.');
    }

    public function destroy(MotivationalContent $motivational): RedirectResponse
    {
        AuditLog::record('motivational.deleted', MotivationalContent::class, $motivational->id, $motivational->toArray());
        if ($motivational->image_path) {
            Storage::disk('public')->delete($motivational->image_path);
        }
        $motivational->delete();

        return back()->with('success', 'Motivational item removed.');
    }
}
