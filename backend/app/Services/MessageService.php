<?php

namespace App\Services;

use App\Jobs\SendWhatsAppMessage;
use App\Models\MessageLog;
use App\Models\NotificationTemplate;

class MessageService
{
    public function queue(array $attributes): MessageLog
    {
        $log = MessageLog::query()->create([
            ...$attributes,
            'status' => 'queued',
            'sent_at' => null,
            'error_message' => null,
            'provider_reference' => null,
        ]);

        if ($log->channel === 'whatsapp') {
            SendWhatsAppMessage::dispatch($log->id);
        }

        return $log;
    }

    public function retry(MessageLog $log, ?int $sentBy = null): MessageLog
    {
        abort_unless(in_array($log->status, ['queued', 'failed'], true), 422, 'Only queued or failed messages can be retried.');

        $log->update([
            'status' => 'queued',
            'sent_by' => $sentBy ?? $log->sent_by,
            'sent_at' => null,
            'error_message' => null,
            'provider_reference' => null,
        ]);

        if ($log->channel === 'whatsapp') {
            SendWhatsAppMessage::dispatch($log->id);
        }

        return $log->fresh();
    }

    public function renderTemplate(string $type, array $replacements, string $language = 'en'): ?string
    {
        $template = NotificationTemplate::query()
            ->where('type', $type)
            ->where('channel', 'whatsapp')
            ->where('language', $language)
            ->where('is_active', true)
            ->latest()
            ->first();

        if (! $template) {
            return null;
        }

        $content = $template->content;
        foreach ($replacements as $key => $value) {
            $content = str_replace('{'.$key.'}', (string) $value, $content);
        }

        return $content;
    }
}
