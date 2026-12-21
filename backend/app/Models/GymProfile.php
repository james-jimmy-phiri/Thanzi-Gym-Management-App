<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GymProfile extends Model
{
    protected $fillable = [
        'name', 'owner_name', 'logo_path', 'email', 'phone', 'whatsapp_number',
        'address', 'city', 'country', 'latitude', 'longitude', 'timezone',
        'currency', 'invoice_prefix', 'invoice_next_number', 'receipt_prefix',
        'receipt_next_number', 'member_prefix', 'member_next_number',
        'billing_cutoff_day', 'settings',
    ];

    protected function casts(): array
    {
        return [
            'latitude' => 'decimal:7',
            'longitude' => 'decimal:7',
            'settings' => 'array',
        ];
    }

    public static function current(): self
    {
        return static::query()->firstOrFail();
    }

    public function nextMemberNumber(): string
    {
        $number = $this->member_next_number;
        $this->increment('member_next_number');
        return sprintf('%s-%04d', $this->member_prefix, $number);
    }

    public function nextInvoiceNumber(): string
    {
        $number = $this->invoice_next_number;
        $this->increment('invoice_next_number');
        return sprintf('%s-%s-%04d', $this->invoice_prefix, now()->format('Y'), $number);
    }

    public function nextReceiptNumber(): string
    {
        $number = $this->receipt_next_number;
        $this->increment('receipt_next_number');
        return sprintf('%s-%s-%04d', $this->receipt_prefix, now()->format('Y'), $number);
    }
}
