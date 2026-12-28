<?php

namespace App\Http\Controllers;

use App\Models\GymProfile;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\Payment;
use App\Services\BillingService;
use App\Services\MessageService;
use Barryvdh\DomPDF\Facade\Pdf;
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
            'payments' => Payment::query()
                ->with('member', 'receiver', 'membership.ratePlan')
                ->latest('paid_on')
                ->paginate(20),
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
            'paymentMethods' => GymProfile::current()->paymentMethods(),
            'membershipOptions' => \App\Models\Membership::query()
                ->with('ratePlan:id,name,frequency')
                ->where('status', 'active')
                ->get()
                ->map(fn ($m) => [
                    'id' => $m->id,
                    'member_id' => $m->member_id,
                    'label' => trim(($m->ratePlan?->name ?? 'Subscription').' ('.$m->frequency.')'),
                ])
                ->values(),
            'prefill' => [
                'member_id' => $request->integer('member_id') ?: null,
                'invoice_id' => $request->integer('invoice_id') ?: null,
            ],
        ]);
    }

    public function store(Request $request, BillingService $billing): RedirectResponse
    {
        $gym = GymProfile::current();

        $data = $request->validate([
            'member_id' => ['required', 'exists:members,id'],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'method' => ['required', Rule::in($gym->paymentMethods())],
            'paid_on' => ['required', 'date'],
            'invoice_id' => ['nullable', 'exists:invoices,id'],
            'membership_id' => [
                'nullable',
                'exists:memberships,id',
                function (string $attribute, mixed $value, \Closure $fail) use ($request) {
                    $membership = \App\Models\Membership::query()->find($value);
                    if ($membership && (int) $membership->member_id !== (int) $request->input('member_id')) {
                        $fail('The selected subscription does not belong to this client.');
                    }
                },
            ],
            'reference' => ['nullable', 'string', 'max:120'],
            'notes' => ['nullable', 'string'],
            'proof' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
            'confirm_duplicate' => ['nullable', 'boolean'],
        ]);

        $duplicate = Payment::query()
            ->where('member_id', $data['member_id'])
            ->where('amount', $data['amount'])
            ->whereDate('paid_on', $data['paid_on'])
            ->where('status', 'confirmed')
            ->when(
                filled($data['reference'] ?? null),
                fn ($query) => $query->where('reference', $data['reference']),
                fn ($query) => $query->where('method', $data['method'])->whereNull('reference')
            )
            ->exists();

        if ($duplicate && ! $request->boolean('confirm_duplicate')) {
            return back()
                ->withErrors(['reference' => 'A similar payment already exists. Confirm to record it anyway.'])
                ->withInput();
        }

        $proofPath = $request->hasFile('proof')
            ? $request->file('proof')->store('payment-proofs', 'public')
            : null;

        $payment = $billing->recordPayment(
            Member::query()->findOrFail($data['member_id']),
            (float) $data['amount'],
            $data['method'],
            $request->date('paid_on'),
            $data['invoice_id'] ?? null,
            $data['reference'] ?? null,
            $data['notes'] ?? null,
            $request->user()->id,
            $proofPath,
            isset($data['membership_id']) ? (int) $data['membership_id'] : null
        );

        return redirect()->route('payments.index')->with('success', "Receipt {$payment->receipt_number} recorded.");
    }

    public function reverse(Request $request, Payment $payment, BillingService $billing): RedirectResponse
    {
        $data = $request->validate([
            'reason' => ['required', 'string', 'max:255'],
        ]);

        $billing->reversePayment($payment, $data['reason']);

        return back()->with('success', "Payment {$payment->receipt_number} reversed.");
    }

    public function receiptPdf(Payment $payment)
    {
        $payment->load('member', 'receiver', 'allocations.invoice');

        return Pdf::loadView('pdf.receipt', [
            'gym' => GymProfile::current(),
            'payment' => $payment,
        ])->download($payment->receipt_number.'.pdf');
    }

    public function send(Payment $payment, Request $request, MessageService $messages): RedirectResponse
    {
        $payment->loadMissing('member');
        $member = $payment->member;
        $gym = GymProfile::current();

        $body = $messages->renderTemplate('receipt', [
            'name' => $member->first_name,
            'receipt_number' => $payment->receipt_number,
            'amount' => number_format((float) $payment->amount, 2),
            'gym_name' => $gym->name,
            'gym_contact' => $gym->phone ?: $gym->whatsapp_number,
        ]) ?? "Receipt {$payment->receipt_number} for {$gym->currency} {$payment->amount} received. — {$gym->name}";

        $messages->queue([
            'member_id' => $member->id,
            'channel' => 'whatsapp',
            'type' => 'receipt',
            'recipient' => $member->phone,
            'body' => $body,
            'document_type' => Payment::class,
            'document_id' => $payment->id,
            'sent_by' => $request->user()->id,
        ]);

        return back()->with('success', 'Receipt queued for WhatsApp delivery.');
    }
}
