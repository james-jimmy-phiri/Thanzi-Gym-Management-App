<?php

namespace App\Jobs;

use App\Models\MessageLog;
use App\Services\WhatsAppService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Str;
use Throwable;

class SendWhatsAppMessage implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    /** @var array<int, int> */
    public array $backoff = [10, 60];

    public function __construct(public int $messageLogId) {}

    public function handle(WhatsAppService $whatsapp): void
    {
        $log = MessageLog::query()->with('member')->find($this->messageLogId);
        if (! $log || $log->status === 'sent' || $log->channel !== 'whatsapp') {
            return;
        }

        if (! $log->member?->whatsapp_opt_in) {
            $this->fail($log, 'Member has opted out of WhatsApp messages.');

            return;
        }

        if (blank($log->recipient)) {
            $this->fail($log, 'Recipient phone number is missing.');

            return;
        }

        if (! $whatsapp->isConfigured()) {
            $this->fail($log, 'WhatsApp provider is not configured.');

            return;
        }

        try {
            $result = $whatsapp->sendText($log->recipient, (string) $log->body);

            $log->update([
                'status' => $result['status'] ?? 'sent',
                'provider_reference' => $result['provider_reference'] ?? null,
                'sent_at' => now(),
                'error_message' => null,
            ]);
        } catch (Throwable $exception) {
            $this->fail($log, $exception->getMessage());

            throw $exception;
        }
    }

    private function fail(MessageLog $log, string $message): void
    {
        $log->update([
            'status' => 'failed',
            'error_message' => Str::limit($message, 1000),
        ]);
    }
}
