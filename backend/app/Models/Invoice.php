<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Invoice extends Model
{
    protected $fillable = [
        'invoice_number', 'member_id', 'period_start', 'period_end', 'issued_on',
        'due_on', 'subtotal', 'discount', 'total', 'amount_paid', 'balance',
        'status', 'issued_by', 'issued_at', 'notes',
    ];

    protected function casts(): array
    {
        return [
            'period_start' => 'date',
            'period_end' => 'date',
            'issued_on' => 'date',
            'due_on' => 'date',
            'issued_at' => 'datetime',
            'subtotal' => 'decimal:2',
            'discount' => 'decimal:2',
            'total' => 'decimal:2',
            'amount_paid' => 'decimal:2',
            'balance' => 'decimal:2',
        ];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function issuer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'issued_by');
    }

    public function lines(): HasMany
    {
        return $this->hasMany(InvoiceLine::class);
    }

    public function allocations(): HasMany
    {
        return $this->hasMany(PaymentAllocation::class);
    }

    public function refreshBalances(): void
    {
        $paid = (float) $this->allocations()->sum('amount');
        $this->amount_paid = $paid;
        $this->balance = (float) $this->total - $paid;

        if ($this->status === 'cancelled') {
            $this->save();
            return;
        }

        $this->status = match (true) {
            $this->balance <= 0 => 'paid',
            $paid > 0 => 'part_paid',
            $this->due_on && $this->due_on->isPast() => 'overdue',
            default => 'issued',
        };
        $this->save();
    }
}
