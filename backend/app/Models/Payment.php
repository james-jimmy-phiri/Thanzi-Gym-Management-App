<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Payment extends Model
{
    public const DEFAULT_METHODS = [
        'cash',
        'bank_transfer',
        'mobile_money',
        'airtel_money',
        'tnm_mpamba',
        'card',
        'other',
    ];

    protected $fillable = [
        'receipt_number', 'member_id', 'membership_id', 'amount', 'method', 'paid_on',
        'reference', 'status', 'received_by', 'notes', 'proof_path',
        'reversed_at', 'reversal_reason',
    ];

    protected $appends = ['proof_url'];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'paid_on' => 'datetime',
            'reversed_at' => 'datetime',
        ];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function membership(): BelongsTo
    {
        return $this->belongsTo(Membership::class);
    }

    public function getProofUrlAttribute(): ?string
    {
        return $this->proof_path
            ? \Illuminate\Support\Facades\Storage::disk('public')->url($this->proof_path)
            : null;
    }

    public function receiver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'received_by');
    }

    public function allocations(): HasMany
    {
        return $this->hasMany(PaymentAllocation::class);
    }
}
