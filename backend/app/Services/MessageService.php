<?php

namespace App\Services;

use App\Jobs\SendWhatsAppMessage;
use App\Models\MessageLog;
use App\Models\NotificationTemplate;

class MessageService
{
    public function queue(array $attributes): MessageLog
    {
        // Avoid accidental duplicate sends: if a queued or already-sent log
        // exists for the same member + type + document, return it unchanged.
        if (isset($attributes['member_id'], $attributes['type'], $attributes['document_type'], $attributes['document_id'])) {
            $existing = MessageLog::query()
                ->where('member_id', $attributes['member_id'])
                ->where('type', $attributes['type'])
                ->where('document_type', $attributes['document_type'])
                ->where('document_id', $attributes['document_id'])
                ->whereIn('status', ['queued', 'sent'])
                ->latest()
                ->first();

            if ($existing) {
                return $existing;
            }
        }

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
