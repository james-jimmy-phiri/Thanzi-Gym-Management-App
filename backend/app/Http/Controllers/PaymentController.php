<?php

namespace App\Http\Controllers;

use App\Models\Invoice;
use App\Models\Member;
use App\Models\MessageLog;
use App\Models\Payment;
use App\Services\BillingService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class PaymentController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Payments/Index', [
            'payments' => Payment::query()->with('member', 'receiver')->latest()->paginate(20),
        ]);
    }

    public function create(Request $request): Response
    {
        return Inertia::render('Payments/Create', [
            'members' => Member::query()->orderBy('first_name')->get(['id', 'first_name', 'last_name', 'member_number', 'phone']),
            'invoices' => Invoice::query()
                ->whereIn('status', ['issued', 'part_paid', 'overdue'])
                ->with('member')
                ->latest()
                ->get(),
            'prefill' => [
                'member_id' => $request->integer('member_id') ?: null,
                'invoice_id' => $request->integer('invoice_id') ?: null,
            ],
        ]);
    }

    public function store(Request $request, BillingService $billing): RedirectResponse
    {
        $data = $request->validate([
            'member_id' => ['required', 'exists:members,id'],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'method' => ['required', Rule::in(['cash', 'bank_transfer', 'mobile_money', 'card', 'other'])],
            'paid_on' => ['required', 'date'],
            'invoice_id' => ['nullable', 'exists:invoices,id'],
            'reference' => ['nullable', 'string', 'max:120'],
            'notes' => ['nullable', 'string'],
        ]);

        $payment = $billing->recordPayment(
            Member::query()->findOrFail($data['member_id']),
            (float) $data['amount'],
            $data['method'],
            $request->date('paid_on'),
            $data['invoice_id'] ?? null,
            $data['reference'] ?? null,
            $data['notes'] ?? null,
            $request->user()->id
        );

        return redirect()->route('payments.index')->with('success', "Receipt {$payment->receipt_number} recorded.");
    }

    public function send(Payment $payment, Request $request): RedirectResponse
    {
        MessageLog::query()->create([
            'member_id' => $payment->member_id,
            'channel' => 'whatsapp',
            'type' => 'receipt',
            'recipient' => $payment->member->phone,
            'body' => "Receipt {$payment->receipt_number} for MWK {$payment->amount} received.",
            'document_type' => Payment::class,
            'document_id' => $payment->id,
            'status' => 'queued',
            'sent_by' => $request->user()->id,
        ]);

        return back()->with('success', 'Receipt queued for WhatsApp delivery (provider pending).');
    }
}
