<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\GymProfile;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\Membership;
use App\Models\Payment;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class BillingService
{
    public function previewMembershipInvoice(Member $member, ?Carbon $periodStart = null, float $discount = 0, float $fee = 0, ?float $amountOverride = null): array
    {
        $membership = $member->currentMembership()->with('ratePlan')->first();

        abort_unless($membership, 422, 'Member has no active membership/rate.');

        $start = $periodStart ?: now()->startOfDay();
        $end = $this->periodEnd($start, $membership->frequency);
        $gym = GymProfile::current();
        $amount = $amountOverride !== null ? max(0, $amountOverride) : (float) $membership->agreed_rate;
        $discountPercent = $membership->effectiveDiscountPercent();
        $planDiscount = round($amount * $discountPercent / 100, 2);
        $discount = max(0, $discount) + $planDiscount;
        $fee = max(0, $fee);
        $subtotal = $amount + $fee;
        $total = max(0, $subtotal - $discount);

        return [
            'member' => $member,
            'membership' => $membership,
            'period_start' => $start,
            'period_end' => $end,
            'due_on' => $this->dueDate($end, $membership, $start),
            'amount' => $amount,
            'fee' => $fee,
            'discount' => $discount,
            'discount_percent' => $discountPercent,
            'plan_discount' => $planDiscount,
            'subtotal' => $subtotal,
            'total' => $total,
            'currency' => $gym->currency,
            'description' => sprintf(
                '%s (%s) %s – %s',
                $membership->ratePlan->name,
                $membership->frequency,
                $start->toDateString(),
                $end->toDateString()
            ).($amountOverride !== null ? ' (adjusted amount)' : ''),
        ];
    }

    public function issueMembershipInvoice(
        Member $member,
        ?Carbon $periodStart = null,
        ?int $userId = null,
        float $discount = 0,
        float $fee = 0,
        ?string $notes = null,
        ?float $amountOverride = null
    ): Invoice {
        $membership = $member->currentMembership()->with('ratePlan')->first();

        abort_unless($membership, 422, 'Member has no active membership/rate.');

        $start = $periodStart ?: now()->startOfDay();
        $end = $this->periodEnd($start, $membership->frequency);
        $amount = $amountOverride !== null ? max(0, $amountOverride) : (float) $membership->agreed_rate;
        $description = sprintf(
            '%s (%s) %s – %s',
            $membership->ratePlan->name,
            $membership->frequency,
            $start->toDateString(),
            $end->toDateString()
        ).($amountOverride !== null ? ' (adjusted amount)' : '');

        return DB::transaction(function () use ($member, $membership, $start, $end, $description, $amount, $userId, $discount, $fee, $notes) {
            $discountPercent = $membership->effectiveDiscountPercent();
            $discount += round($amount * $discountPercent / 100, 2);

            $invoice = $this->createInvoice(
                $member,
                $start,
                $end,
                $amount,
                $description,
                $userId,
                $discount,
                $fee,
                $notes,
                $membership
            );

            AuditLog::record('invoice.issued', Invoice::class, $invoice->id, null, $invoice->toArray());

            return $invoice->load('lines', 'member');
        });
    }

    /**
     * Issue the renewal invoice for an auto-billing membership.
     *
     * The billed period runs from the day after the current expiry to the
     * day before the same point in the next cycle (e.g. for a monthly
     * membership expiring on the 15th, the next invoice covers the 16th of
     * this month to the 15th of next month).
     */
    public function issueRenewalInvoice(Membership $membership, ?int $userId = null): ?Invoice
    {
        $membership->loadMissing(['member', 'ratePlan']);
        $member = $membership->member;

        if (! $member || $membership->status !== 'active' || ! $membership->ends_on) {
            return null;
        }

        $start = $membership->ends_on->copy()->addDay()->startOfDay();

        // Skip renewals whose period starts while the membership is frozen.
        if ($membership->frozen_from && $membership->frozen_from->lte($start)
            && (! $membership->frozen_to || $membership->frozen_to->gte($start))) {
            return null;
        }

        // Never bill the same renewal period twice.
        $exists = Invoice::query()
            ->where('member_id', $member->id)
            ->whereDate('period_start', $start->toDateString())
            ->where('status', '!=', 'cancelled')
            ->exists();

        if ($exists) {
            return null;
        }

        $end = $this->periodEnd($start, $membership->frequency);
        $amount = (float) $membership->agreed_rate;
        $discount = round($amount * $membership->effectiveDiscountPercent() / 100, 2);

        return DB::transaction(function () use ($member, $membership, $start, $end, $amount, $discount, $userId) {
            $invoice = $this->createInvoice(
                $member,
                $start,
                $end,
                $amount,
                sprintf(
                    '%s renewal (%s) %s – %s',
                    $membership->ratePlan->name,
                    $membership->frequency,
                    $start->toDateString(),
                    $end->toDateString()
                ),
                $userId,
                $discount,
                0,
                null,
                $membership
            );

            AuditLog::record('invoice.renewal_issued', Invoice::class, $invoice->id, null, $invoice->toArray());

            return $invoice->load('lines', 'member');
        });
    }

    private function createInvoice(
        Member $member,
        Carbon $start,
        Carbon $end,
        float $amount,
        string $description,
        ?int $userId,
        float $discount = 0,
        float $fee = 0,
        ?string $notes = null,
        ?Membership $membership = null
    ): Invoice {
        $discount = max(0, $discount);
        $fee = max(0, $fee);
        $subtotal = $amount + $fee;
        $total = max(0, $subtotal - $discount);

        $invoice = Invoice::query()->create([
            'invoice_number' => GymProfile::current()->nextInvoiceNumber(),
            'member_id' => $member->id,
            'membership_id' => $membership?->id,
            'period_start' => $start,
            'period_end' => $end,
            'issued_on' => now(),
            'due_on' => $this->dueDate($end, $membership, $start),
            'subtotal' => $subtotal,
            'discount' => $discount,
            'total' => $total,
            'amount_paid' => 0,
            'balance' => $total,
            'status' => 'issued',
            'issued_by' => $userId,
            'issued_at' => now(),
            'notes' => $notes,
        ]);

        $invoice->lines()->create([
            'description' => $description,
            'quantity' => 1,
            'rate' => $amount,
            'amount' => $amount,
        ]);

        if ($fee > 0) {
            $invoice->lines()->create([
                'description' => 'Surcharge / fee',
                'quantity' => 1,
                'rate' => $fee,
                'amount' => $fee,
            ]);
        }

        return $invoice;
    }

    /**
     * Configured payment terms, in order of precedence:
     *  1. `invoice_due_days` > 0 → due that many days after issue.
     *  2. Membership `payment_terms`:
     *     - prepaid  → due on the first day of the billed period
     *     - postpaid → due on the last day of the billed period
     *  3. Fallback → period end (historic behaviour).
     */
    private function dueDate(Carbon $periodEnd, ?Membership $membership = null, ?Carbon $periodStart = null): Carbon
    {
        $gym = GymProfile::current();
        $days = (int) ($gym->invoice_due_days ?? 0);

        if ($days > 0) {
            return now()->addDays($days)->startOfDay();
        }

        if ($membership?->payment_terms === 'postpaid') {
            return $periodEnd->copy();
        }

        return ($periodStart ?? $periodEnd)->copy();
    }

    public function recordPayment(
        Member $member,
        float $amount,
        string $method,
        Carbon $paidOn,
        ?int $invoiceId,
        ?string $reference,
        ?string $notes,
        ?int $userId,
        ?string $proofPath = null,
        ?int $membershipId = null
    ): Payment {
        return DB::transaction(function () use ($member, $amount, $method, $paidOn, $invoiceId, $reference, $notes, $userId, $proofPath, $membershipId) {
            $gym = GymProfile::current();

            $payment = Payment::query()->create([
                'receipt_number' => $gym->nextReceiptNumber(),
                'member_id' => $member->id,
                'membership_id' => $membershipId,
                'amount' => $amount,
                'method' => $method,
                'paid_on' => $paidOn,
                'reference' => $reference,
                'status' => 'confirmed',
                'received_by' => $userId,
                'notes' => $notes,
                'proof_path' => $proofPath,
            ]);

            $remaining = $amount;
            $openInvoices = Invoice::query()
                ->where('member_id', $member->id)
                ->whereIn('status', ['issued', 'part_paid', 'overdue'])
                ->orderBy('due_on')
                ->get();

            $invoices = $invoiceId
                ? $openInvoices->sortByDesc(fn ($invoice) => $invoice->id === (int) $invoiceId)->values()
                : $openInvoices;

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
