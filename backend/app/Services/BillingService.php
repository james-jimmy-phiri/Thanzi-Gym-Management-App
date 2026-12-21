<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\GymProfile;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\Payment;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class BillingService
{
    public function previewMembershipInvoice(Member $member, ?Carbon $periodStart = null): array
    {
        $membership = $member->currentMembership()->with('ratePlan')->first();

        abort_unless($membership, 422, 'Member has no active membership/rate.');

        $start = $periodStart ?: now()->startOfDay();
        $end = $this->periodEnd($start, $membership->frequency);
        $gym = GymProfile::current();
        $amount = (float) $membership->agreed_rate;

        return [
            'member' => $member,
            'membership' => $membership,
            'period_start' => $start,
            'period_end' => $end,
            'due_on' => $end->copy(),
            'amount' => $amount,
            'currency' => $gym->currency,
            'description' => sprintf(
                '%s (%s) %s – %s',
                $membership->ratePlan->name,
                $membership->frequency,
                $start->toDateString(),
                $end->toDateString()
            ),
        ];
    }

    public function issueMembershipInvoice(Member $member, ?Carbon $periodStart = null, ?int $userId = null): Invoice
    {
        $membership = $member->currentMembership()->with('ratePlan')->first();

        abort_unless($membership, 422, 'Member has no active membership/rate.');

        $start = $periodStart ?: now()->startOfDay();
        $end = $this->periodEnd($start, $membership->frequency);

        return DB::transaction(function () use ($member, $membership, $start, $end, $userId) {
            $gym = GymProfile::current();
            $amount = (float) $membership->agreed_rate;

            $invoice = Invoice::query()->create([
                'invoice_number' => $gym->nextInvoiceNumber(),
                'member_id' => $member->id,
                'period_start' => $start,
                'period_end' => $end,
                'issued_on' => now(),
                'due_on' => $end->copy(),
                'subtotal' => $amount,
                'discount' => 0,
                'total' => $amount,
                'amount_paid' => 0,
                'balance' => $amount,
                'status' => 'issued',
                'issued_by' => $userId,
                'issued_at' => now(),
            ]);

            $invoice->lines()->create([
                'description' => sprintf(
                    '%s (%s) %s – %s',
                    $membership->ratePlan->name,
                    $membership->frequency,
                    $start->toDateString(),
                    $end->toDateString()
                ),
                'quantity' => 1,
                'rate' => $amount,
                'amount' => $amount,
            ]);

            AuditLog::record('invoice.issued', Invoice::class, $invoice->id, null, $invoice->toArray());

            return $invoice->load('lines', 'member');
        });
    }

    public function recordPayment(
        Member $member,
        float $amount,
        string $method,
        Carbon $paidOn,
        ?int $invoiceId,
        ?string $reference,
        ?string $notes,
        ?int $userId
    ): Payment {
        return DB::transaction(function () use ($member, $amount, $method, $paidOn, $invoiceId, $reference, $notes, $userId) {
            $gym = GymProfile::current();

            $payment = Payment::query()->create([
                'receipt_number' => $gym->nextReceiptNumber(),
                'member_id' => $member->id,
                'amount' => $amount,
                'method' => $method,
                'paid_on' => $paidOn,
                'reference' => $reference,
                'status' => 'confirmed',
                'received_by' => $userId,
                'notes' => $notes,
            ]);

            $remaining = $amount;
            $invoices = $invoiceId
                ? Invoice::query()->where('id', $invoiceId)->where('member_id', $member->id)->get()
                : Invoice::query()
                    ->where('member_id', $member->id)
                    ->whereIn('status', ['issued', 'part_paid', 'overdue'])
                    ->orderBy('due_on')
                    ->get();

            foreach ($invoices as $invoice) {
                if ($remaining <= 0) {
                    break;
                }
                $allocate = min($remaining, (float) $invoice->balance);
                if ($allocate <= 0) {
                    continue;
                }
                $payment->allocations()->create([
                    'invoice_id' => $invoice->id,
                    'amount' => $allocate,
                ]);
                $invoice->refreshBalances();
                $remaining -= $allocate;
            }

            AuditLog::record('payment.recorded', Payment::class, $payment->id, null, $payment->toArray());

            return $payment->load('allocations.invoice', 'member');
        });
    }

    public function reversePayment(Payment $payment, string $reason): Payment
    {
        abort_unless($payment->status === 'confirmed' && ! $payment->reversed_at, 422, 'Payment cannot be reversed.');

        return DB::transaction(function () use ($payment, $reason) {
            $before = $payment->toArray();
            $invoiceIds = $payment->allocations()->pluck('invoice_id');

            $payment->allocations()->delete();
            $payment->update([
                'status' => 'reversed',
                'reversed_at' => now(),
                'reversal_reason' => $reason,
            ]);

            Invoice::query()->whereIn('id', $invoiceIds)->get()->each->refreshBalances();
            AuditLog::record('payment.reversed', Payment::class, $payment->id, $before, $payment->fresh()->toArray(), $reason);

            return $payment->fresh();
        });
    }

    private function periodEnd(Carbon $start, string $frequency): Carbon
    {
        return match ($frequency) {
            'daily' => $start->copy(),
            'weekly' => $start->copy()->addDays(6),
            'monthly' => $start->copy()->addMonth()->subDay(),
            'quarterly' => $start->copy()->addMonths(3)->subDay(),
            'annual' => $start->copy()->addYear()->subDay(),
            default => $start->copy()->addMonth()->subDay(),
        };
    }
}
