<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\MessageLog;
use App\Models\NotificationTemplate;
use App\Services\MessageService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class MessageController extends Controller
{
    public function index(Request $request): Response
    {
        $logs = MessageLog::query()
            ->with(['member', 'sentBy'])
            ->when($request->filled('type'), fn ($query) => $query->where('type', $request->string('type')))
            ->when($request->filled('status'), fn ($query) => $query->where('status', $request->string('status')))
            ->latest()
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('Messages/Index', [
            'logs' => $logs,
            'filters' => [
                'type' => $request->string('type')->toString(),
                'status' => $request->string('status')->toString(),
            ],
        ]);
    }

    public function retry(Request $request, MessageLog $log, MessageService $messages): RedirectResponse
    {
        $messages->retry($log, $request->user()->id);

        return back()->with('success', 'Message re-queued for delivery.');
    }

    public function templates(): Response
    {
        return Inertia::render('Messages/Templates', [
            'templates' => NotificationTemplate::query()->latest()->get(),
        ]);
    }

    public function storeTemplate(Request $request): RedirectResponse
    {
        $template = NotificationTemplate::query()->create($this->templateData($request));
        AuditLog::record('template.created', NotificationTemplate::class, $template->id, null, $template->toArray());

        return back()->with('success', 'Message template created.');
    }

    public function updateTemplate(Request $request, NotificationTemplate $template): RedirectResponse
    {
        $before = $template->toArray();
        $template->update($this->templateData($request));
        AuditLog::record('template.updated', NotificationTemplate::class, $template->id, $before, $template->fresh()->toArray());

        return back()->with('success', 'Message template updated.');
    }

    private function templateData(Request $request): array
    {
        return $request->validate([
            'type' => ['required', 'string', 'max:80'],
            'channel' => ['required', Rule::in(['whatsapp', 'sms', 'email'])],
            'language' => ['required', 'string', 'max:8'],
            'name' => ['required', 'string', 'max:120'],
            'content' => ['required', 'string'],
            'is_active' => ['boolean'],
        ]);
    }
}
