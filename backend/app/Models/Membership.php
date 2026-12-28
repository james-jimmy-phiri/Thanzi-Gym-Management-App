<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

class Membership extends Model
{
    protected $fillable = [
        'member_id', 'rate_plan_id', 'agreed_rate', 'frequency', 'starts_on',
        'ends_on', 'frozen_from', 'frozen_to', 'status', 'auto_bill', 'auto_bill_days',
        'payment_terms', 'discount_percent',
    ];

    protected function casts(): array
    {
        return [
            'agreed_rate' => 'decimal:2',
            'discount_percent' => 'decimal:2',
            'starts_on' => 'datetime',
            'ends_on' => 'datetime',
            'frozen_from' => 'date',
            'frozen_to' => 'date',
            'auto_bill' => 'boolean',
        ];
    }

    /**
     * Calculate the last covered instant of a subscription period.
     *
     * The end is derived from the start date/time and billing frequency —
     * it is never entered manually:
     *  - daily:   one day, ending a minute before the same time next day
     *  - weekly:  exactly seven days, ending at the same time next week
     *  - monthly/quarterly/annual: ending on the day before the same calendar
     *    date of the next cycle, at the same time of day
     *    (e.g. subscribed 13 Jun 10:00 monthly → ends 12 Jul 10:00).
     *  - session/other packages: end after the plan's validity_days.
     */
    public static function calculateEnd(Carbon $start, string $frequency, ?int $validityDays = null): Carbon
    {
        return match ($frequency) {
            'daily' => $start->copy()->addDay()->subMinute(),
            'weekly' => $start->copy()->addWeek(),
            'quarterly' => $start->copy()->addMonths(3)->subDay(),
            'annual' => $start->copy()->addYear()->subDay(),
            'monthly' => $start->copy()->addMonth()->subDay(),
            default => $validityDays
                ? $start->copy()->addDays($validityDays)
                : $start->copy()->addMonth()->subDay(),
        };
    }

    /** Effective discount percent: membership override wins over the plan default. */
    public function effectiveDiscountPercent(): float
    {
        if ($this->discount_percent !== null) {
            return (float) $this->discount_percent;
        }

        return (float) ($this->ratePlan?->discount_percent ?? 0);
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function ratePlan(): BelongsTo
    {
        return $this->belongsTo(RatePlan::class);
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }

    /**
     * Settlement timing for this subscription (FR-M4-01): whether the
     * subscription was paid before it started, during the period, or at/after
     * the end — or is still outstanding.
     */
    public function paymentTiming(): ?array
    {
        $invoices = $this->invoices()
            ->where('status', '!=', 'cancelled')
            ->with('allocations.payment')
            ->get();

        // Fall back to unlinked member invoices overlapping this window so
        // subscriptions billed before membership_id existed still resolve.
        if ($invoices->isEmpty() && $this->starts_on && $this->ends_on) {
            $invoices = Invoice::query()
                ->where('member_id', $this->member_id)
                ->whereNull('membership_id')
                ->whereDate('period_start', '<=', $this->ends_on->toDateString())
                ->whereDate('period_end', '>=', $this->starts_on->toDateString())
                ->where('status', '!=', 'cancelled')
                ->with('allocations.payment')
                ->get();
        }

        if ($invoices->isEmpty()) {
            return null;
        }

        $outstanding = (float) $invoices->sum('balance');
        $paidDates = $invoices
            ->flatMap(fn (Invoice $invoice) => $invoice->allocations->map(fn ($a) => $a->payment?->paid_on))
            ->filter()
            ->sort()
            ->values();

        $base = [
            'invoice_count' => $invoices->count(),
            'total' => (float) $invoices->sum('total'),
            'outstanding' => $outstanding,
        ];

        if ($outstanding > 0) {
            return $base + [
                'status' => $paidDates->isNotEmpty() ? 'part_paid' : 'unpaid',
                'label' => $paidDates->isNotEmpty() ? 'Part paid' : 'Unpaid',
            ];
        }

        $firstPaid = $paidDates->first();
        if (! $firstPaid) {
            return $base + ['status' => 'settled', 'label' => 'Settled (no payment records)'];
        }

        $paidOn = Carbon::parse($firstPaid);
        if ($this->starts_on && $paidOn->lt($this->starts_on)) {
            return $base + ['status' => 'paid_in_advance', 'label' => 'Paid before start', 'paid_on' => $paidOn->toDateString()];
        }
        if ($this->ends_on && $paidOn->gt($this->ends_on)) {
            return $base + ['status' => 'paid_at_end', 'label' => 'Paid at/after end', 'paid_on' => $paidOn->toDateString()];
        }

        return $base + ['status' => 'paid_within', 'label' => 'Paid during subscription', 'paid_on' => $paidOn->toDateString()];
    }
}
