<?php

namespace App\Http\Controllers;

use App\Models\Invoice;
use App\Models\Member;
use App\Models\MessageLog;
use App\Services\BillingService;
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
        ]);

        $member = Member::query()->findOrFail($data['member_id']);
        $invoice = $billing->issueMembershipInvoice(
            $member,
            isset($data['period_start']) ? $request->date('period_start') : null,
            $request->user()->id
        );

        return redirect()->route('invoices.show', $invoice)->with('success', 'Invoice issued.');
    }

    public function send(Invoice $invoice, Request $request): RedirectResponse
    {
        MessageLog::query()->create([
            'member_id' => $invoice->member_id,
            'channel' => 'whatsapp',
            'type' => 'invoice',
            'recipient' => $invoice->member->phone,
            'body' => "Invoice {$invoice->invoice_number} for MWK {$invoice->total} is due {$invoice->due_on?->toDateString()}.",
            'document_type' => Invoice::class,
            'document_id' => $invoice->id,
            'status' => 'queued',
            'sent_by' => $request->user()->id,
        ]);

        return back()->with('success', 'Invoice queued for WhatsApp delivery (provider pending). Download remains available.');
    }
}
