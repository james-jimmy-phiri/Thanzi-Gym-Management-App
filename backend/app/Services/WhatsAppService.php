<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use RuntimeException;

class WhatsAppService
{
    public function isConfigured(): bool
    {
        return filled(config('services.whatsapp.phone_number_id'))
            && filled(config('services.whatsapp.access_token'));
    }

    public function sendText(string $recipient, string $body): array
    {
        if (! $this->isConfigured()) {
            throw new RuntimeException('WhatsApp provider is not configured.');
        }

        $to = $this->normalizePhone($recipient);
        $version = config('services.whatsapp.api_version', 'v21.0');
        $phoneNumberId = config('services.whatsapp.phone_number_id');

        $response = Http::withToken(config('services.whatsapp.access_token'))
            ->acceptJson()
            ->timeout(15)
            ->post("https://graph.facebook.com/{$version}/{$phoneNumberId}/messages", [
                'messaging_product' => 'whatsapp',
                'recipient_type' => 'individual',
                'to' => $to,
                'type' => 'text',
                'text' => ['body' => $body],
            ]);

        if ($response->failed()) {
            throw new RuntimeException('WhatsApp API request failed: '.$response->body());
        }

        $payload = $response->json();
        $reference = $payload['messages'][0]['id'] ?? null;

        return [
            'provider_reference' => $reference,
            'status' => 'sent',
        ];
    }

    public function normalizePhone(string $phone): string
    {
        $digits = preg_replace('/\D+/', '', $phone) ?? '';
        if ($digits === '') {
            throw new RuntimeException('Recipient has no WhatsApp phone number.');
        }

        if (str_starts_with($digits, '00')) {
            $digits = substr($digits, 2);
        }

        $countryCode = preg_replace('/\D+/', '', (string) config('services.whatsapp.default_country_code', '265'));
        if ($countryCode !== '' && str_starts_with($digits, '0')) {
            $digits = $countryCode.substr($digits, 1);
        } elseif ($countryCode !== '' && strlen($digits) <= 9) {
            $digits = $countryCode.$digits;
        }

        return $digits;
    }
}
