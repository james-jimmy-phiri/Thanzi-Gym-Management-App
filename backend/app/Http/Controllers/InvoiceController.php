<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\GymProfile;
use App\Models\Invoice;
use App\Models\Member;
use App\Services\BillingService;
use App\Services\MessageService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class InvoiceController extends Controller
{
    public function index(Request $request): Response
    {
        $invoices = Invoice::query()
            ->with('member')
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')))
            ->latest()
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('Invoices/Index', [
            'invoices' => $invoices,
            'members' => Member::query()->orderBy('first_name')->get(['id', 'first_name', 'last_name', 'member_number']),
            'filters' => ['status' => $request->string('status')->toString()],
        ]);
    }

    public function create(Request $request, BillingService $billing): Response
    {
        $data = $request->validate([
            'member_id' => ['required', 'exists:members,id'],
            'period_start' => ['nullable', 'date'],
            'discount' => ['nullable', 'numeric', 'min:0'],
            'fee' => ['nullable', 'numeric', 'min:0'],
            'amount' => ['nullable', 'numeric', 'min:0'],
        ]);

        $member = Member::query()->findOrFail($data['member_id']);
        $preview = $billing->previewMembershipInvoice(
            $member,
            isset($data['period_start']) ? $request->date('period_start') : null,
            (float) ($data['discount'] ?? 0),
            (float) ($data['fee'] ?? 0),
            isset($data['amount']) ? (float) $data['amount'] : null,
        );

        return Inertia::render('Invoices/Create', [
            'preview' => $preview,
            'payload' => [
                'member_id' => $member->id,
                'period_start' => isset($data['period_start'])
                    ? $request->date('period_start')->toDateString()
                    : null,
                'discount' => (float) ($data['discount'] ?? 0),
                'fee' => (float) ($data['fee'] ?? 0),
                'amount' => isset($data['amount']) ? (float) $data['amount'] : null,
            ],
        ]);
    }

    public function pdf(Invoice $invoice)
    {
        $invoice->load('member', 'lines', 'allocations.payment');

        return Pdf::loadView('pdf.invoice', [
            'gym' => GymProfile::current(),
            'invoice' => $invoice,
        ])->download($invoice->invoice_number.'.pdf');
    }

    public function show(Invoice $invoice): Response
    {
        $invoice->load('member', 'lines', 'allocations.payment');

        return Inertia::render('Invoices/Show', [
            'invoice' => $invoice,
        ]);
    }

    public function store(Request $request, BillingService $billing): RedirectResponse
    {
        $data = $request->validate([
            'member_id' => ['required', 'exists:members,id'],
            'period_start' => ['nullable', 'date'],
            'discount' => ['nullable', 'numeric', 'min:0'],
            'fee' => ['nullable', 'numeric', 'min:0'],
            'amount' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $member = Member::query()->findOrFail($data['member_id']);
        $invoice = $billing->issueMembershipInvoice(
            $member,
            isset($data['period_start']) ? $request->date('period_start') : null,
            $request->user()->id,
            (float) ($data['discount'] ?? 0),
            (float) ($data['fee'] ?? 0),
            $data['notes'] ?? null,
            isset($data['amount']) ? (float) $data['amount'] : null,
        );

        return redirect()->route('invoices.show', $invoice)->with('success', 'Invoice issued.');
    }

    public function cancel(Request $request, Invoice $invoice): RedirectResponse
    {
        $data = $request->validate([
            'reason' => ['required', 'string', 'max:255'],
        ]);

        abort_if((float) $invoice->amount_paid > 0, 422, 'Reverse allocated payments before cancelling this invoice.');
        abort_unless(in_array($invoice->status, ['draft', 'issued', 'overdue'], true), 422, 'Invoice cannot be cancelled.');

        $before = $invoice->toArray();
        $invoice->update(['status' => 'cancelled']);
        AuditLog::record('invoice.cancelled', Invoice::class, $invoice->id, $before, $invoice->fresh()->toArray(), $data['reason']);

        return back()->with('success', 'Invoice cancelled.');
    }

    public function send(Invoice $invoice, Request $request, MessageService $messages): RedirectResponse
    {
        $invoice->loadMissing('member');
        $member = $invoice->member;
        $gym = GymProfile::current();

        $body = $messages->renderTemplate('invoice', [
            'name' => $member->first_name,
            'invoice_number' => $invoice->invoice_number,
            'amount' => number_format((float) $invoice->total, 2),
            'due_date' => $invoice->due_on?->toDateString(),
            'gym_name' => $gym->name,
            'gym_contact' => $gym->phone ?: $gym->whatsapp_number,
        ]) ?? "Invoice {$invoice->invoice_number} for {$gym->currency} {$invoice->total} is due {$invoice->due_on?->toDateString()}. — {$gym->name}";

        $messages->queue([
            'member_id' => $member->id,
            'channel' => 'whatsapp',
            'type' => 'invoice',
            'recipient' => $member->phone,
            'body' => $body,
            'document_type' => Invoice::class,
            'document_id' => $invoice->id,
            'sent_by' => $request->user()->id,
        ]);

        return back()->with('success', 'Invoice queued for WhatsApp delivery. Download remains available as a fallback.');
    }
}
