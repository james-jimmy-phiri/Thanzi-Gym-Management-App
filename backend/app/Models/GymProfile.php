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
        'billing_cutoff_day', 'invoice_due_days', 'overdue_grace_days', 'billing_run_day', 'settings',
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

    /**
     * Generate a unique, memorable member number.
     * Format: PREFIX-XXXX-XXXX using an unambiguous charset (no 0/O, 1/I/L)
     * so it is easy to read aloud and type at the front desk.
     */
    public function nextMemberNumber(): string
    {
        $charset = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
        $max = strlen($charset) - 1;

        for ($attempt = 0; $attempt < 50; $attempt++) {
            $code = '';
            for ($i = 0; $i < 8; $i++) {
                $code .= $charset[random_int(0, $max)];
            }
            $number = sprintf('%s-%s-%s', $this->member_prefix, substr($code, 0, 4), substr($code, 4));

            if (! Member::query()->where('member_number', $number)->exists()) {
                return $number;
            }
        }

        // Extremely unlikely fallback: keep uniqueness guaranteed.
        do {
            $number = sprintf('%s-%s-%s', $this->member_prefix, strtoupper(bin2hex(random_bytes(2))), strtoupper(bin2hex(random_bytes(2))));
        } while (Member::query()->where('member_number', $number)->exists());

        return $number;
    }

    public function nextInvoiceNumber(): string
    {
        $locked = static::query()->whereKey($this->getKey())->lockForUpdate()->firstOrFail();
        $number = $locked->invoice_next_number;
        $locked->increment('invoice_next_number');
        return sprintf('%s-%s-%04d', $locked->invoice_prefix, now()->format('Y'), $number);
    }

    /**
     * Configured payment methods (FR-M5-03). Stored in the `settings` JSON
     * column; falls back to the defaults when not configured.
     */
    public function paymentMethods(): array
    {
        $methods = $this->settings['payment_methods'] ?? null;

        return is_array($methods) && count($methods) > 0
            ? array_values($methods)
            : Payment::DEFAULT_METHODS;
    }

    public static function paymentMethodLabel(string $method): string
    {
        return \Illuminate\Support\Str::headline(str_replace('_', ' ', $method));
    }

    public function nextReceiptNumber(): string
    {
        $locked = static::query()->whereKey($this->getKey())->lockForUpdate()->firstOrFail();
        $number = $locked->receipt_next_number;
        $locked->increment('receipt_next_number');
        return sprintf('%s-%s-%04d', $locked->receipt_prefix, now()->format('Y'), $number);
    }
}
