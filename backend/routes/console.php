<?php

use App\Models\Invoice;
use App\Models\Membership;
use App\Services\BillingService;
use App\Services\MessageService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('invoices:mark-overdue', function () {
    $count = 0;
    $graceDays = (int) (\App\Models\GymProfile::current()->overdue_grace_days ?? 0);
    $cutoff = today()->subDays($graceDays)->toDateString();

    Invoice::query()
        ->whereIn('status', ['issued', 'part_paid'])
        ->whereDate('due_on', '<', $cutoff)
        ->chunkById(100, function ($invoices) use (&$count) {
            foreach ($invoices as $invoice) {
                $invoice->refreshBalances();
                $count++;
            }
        });

    $this->info("Marked {$count} invoice(s) as overdue.");
})->purpose('Mark issued/part-paid invoices past their due date as overdue');

Schedule::command('invoices:mark-overdue')->daily();

Artisan::command('billing:issue-renewals', function (BillingService $billing, MessageService $messages) {
    $issued = 0;
    $skipped = 0;

    Membership::query()
        ->with(['member', 'ratePlan'])
        ->where('status', 'active')
        ->where('auto_bill', true)
        ->whereNotNull('ends_on')
        // Bill once we are within the member's lead-time window before expiry.
        ->whereDate('ends_on', '<=', today()->addDays(30))
        ->chunkById(100, function ($memberships) use ($billing, $messages, &$issued, &$skipped) {
            foreach ($memberships as $membership) {
                $leadDays = max(1, (int) ($membership->auto_bill_days ?: 3));
                if (today()->lt($membership->ends_on->copy()->subDays($leadDays))) {
                    continue;
                }

                try {
                    $invoice = $billing->issueRenewalInvoice($membership);
                } catch (\Throwable $e) {
                    $skipped++;
                    report($e);
                    continue;
                }

                if (! $invoice) {
                    $skipped++;
                    continue;
                }

                $issued++;

                $member = $membership->member;
                if ($member?->phone && $member->whatsapp_opt_in) {
                    $gym = \App\Models\GymProfile::current();
                    $body = $messages->renderTemplate('invoice', [
                        'name' => $member->first_name,
                        'invoice_number' => $invoice->invoice_number,
                        'amount' => number_format((float) $invoice->total, 2),
                        'due_date' => $invoice->due_on?->toDateString(),
                        'gym_name' => $gym->name,
                        'gym_contact' => $gym->phone ?: $gym->whatsapp_number,
                    ]) ?? "Invoice {$invoice->invoice_number} for {$gym->currency} {$invoice->total} is due {$invoice->due_on?->toDateString()}. — {$gym->name}";

                    $messages->queue([
                        'member_id' => $member->id,
                        'channel' => 'whatsapp',
                        'type' => 'invoice',
                        'recipient' => $member->phone,
                        'body' => $body,
                        'document_type' => Invoice::class,
                        'document_id' => $invoice->id,
                    ]);
                }
            }
        });

    $this->info("Issued {$issued} renewal invoice(s); skipped {$skipped}.");
})->purpose('Issue renewal invoices for auto-billing memberships nearing expiry');

Schedule::command('billing:issue-renewals')->dailyAt('06:00');

Artisan::command('messages:send-motivational', function (MessageService $messages) {
    $sent = 0;
    $weekStart = today()->startOfWeek();

    \App\Models\Member::query()
        ->where('status', 'active')
        ->where('whatsapp_opt_in', true)
        ->whereNotNull('phone')
        ->chunkById(100, function ($members) use ($messages, $weekStart, &$sent) {
            foreach ($members as $member) {
                // Only one motivational message per member per week.
                $already = \App\Models\MessageLog::query()
                    ->where('member_id', $member->id)
                    ->where('type', 'motivational')
                    ->where('created_at', '>=', $weekStart)
                    ->exists();

                if ($already) {
                    continue;
                }

                $gym = \App\Models\GymProfile::current();
                $weekVisits = \App\Models\AttendanceRecord::query()
                    ->where('member_id', $member->id)
                    ->whereIn('status', ['present', 'late'])
                    ->whereHas('session', fn ($q) => $q->where('session_date', '>=', today()->subDays(7)))
                    ->count();

                $body = $messages->renderTemplate('motivational', [
                    'name' => $member->first_name,
                    'gym_name' => $gym->name,
                    'gym_contact' => $gym->phone ?: $gym->whatsapp_number,
                    'week_visits' => $weekVisits,
                ]) ?? "Hi {$member->first_name}! You've trained {$weekVisits} time(s) this week — keep it going at {$gym->name}.";

                $messages->queue([
                    'member_id' => $member->id,
                    'channel' => 'whatsapp',
                    'type' => 'motivational',
                    'recipient' => $member->phone,
                    'body' => $body,
                ]);

                $sent++;
            }
        });

    $this->info("Queued {$sent} motivational message(s).");
})->purpose('Queue weekly motivational WhatsApp messages for opted-in members');

Schedule::command('messages:send-motivational')->weeklyOn(1, '08:00');

Artisan::command('billing:weekly-run', function (MessageService $messages) {
    $gym = \App\Models\GymProfile::current();
    $runDay = (int) ($gym->billing_run_day ?? 3);

    if (today()->dayOfWeek !== $runDay) {
        $this->info('Not the configured billing run day — skipping.');

        return;
    }

    $reminded = 0;
    $weekStart = today()->startOfWeek();

    // Members with open invoice balances get a reminder + in-app notification.
    \App\Models\Member::query()
        ->whereHas('invoices', fn ($q) => $q->whereIn('status', ['issued', 'part_paid', 'overdue'])->where('balance', '>', 0))
        ->with(['invoices' => fn ($q) => $q->whereIn('status', ['issued', 'part_paid', 'overdue'])->where('balance', '>', 0)])
        ->chunkById(100, function ($members) use ($messages, $gym, $weekStart, &$reminded) {
            foreach ($members as $member) {
                $open = $member->invoices;
                $total = (float) $open->sum('balance');
                $count = $open->count();
                $oldestDue = $open->min('due_on');

                // One reminder per member per week.
                $alreadySent = \App\Models\MessageLog::query()
                    ->where('member_id', $member->id)
                    ->where('type', 'invoice_reminder')
                    ->where('created_at', '>=', $weekStart)
                    ->exists();

                if (! $alreadySent) {
                    if ($member->phone && $member->whatsapp_opt_in) {
                        $body = $messages->renderTemplate('invoice_reminder', [
                            'name' => $member->first_name,
                            'invoice_count' => $count,
                            'amount' => number_format($total, 2),
                            'due_date' => $oldestDue ? \Illuminate\Support\Carbon::parse($oldestDue)->toDateString() : '—',
                            'gym_name' => $gym->name,
                            'gym_contact' => $gym->phone ?: $gym->whatsapp_number,
                        ]) ?? "Hello {$member->first_name}, you have {$count} unpaid invoice(s) totalling {$gym->currency} ".number_format($total, 2)." at {$gym->name}. Please settle at reception. — {$gym->name}";

                        $messages->queue([
                            'member_id' => $member->id,
                            'channel' => 'whatsapp',
                            'type' => 'invoice_reminder',
                            'recipient' => $member->phone,
                            'body' => $body,
                        ]);
                    }

                    \App\Models\MemberNotification::query()->create([
                        'member_id' => $member->id,
                        'type' => 'invoice_reminder',
                        'title' => 'Payment reminder',
                        'body' => "You have {$count} unpaid invoice(s) totalling {$gym->currency} ".number_format($total, 2).'. Please visit reception or pay via the app.',
                        'data' => [
                            'invoice_count' => $count,
                            'total' => $total,
                            'oldest_due' => $oldestDue ? \Illuminate\Support\Carbon::parse($oldestDue)->toDateString() : null,
                        ],
                    ]);

                    $reminded++;
                }
            }
        });

    $this->info("Weekly billing run: reminded {$reminded} member(s).");
})->purpose('Weekly billing run: remind members with unpaid invoices (WhatsApp + in-app)');

Schedule::command('billing:weekly-run')->dailyAt('09:00');

Artisan::command('reports:generate-progress {--type=monthly : weekly|monthly} {--start= : Period start (Y-m-d), defaults to last completed period}', function () {
    $type = $this->option('type') === 'weekly' ? 'weekly' : 'monthly';
    $start = $this->option('start')
        ? \Illuminate\Support\Carbon::parse($this->option('start'))->startOfDay()
        : ($type === 'weekly' ? now()->subWeek()->startOfWeek() : now()->subMonth()->startOfMonth());
    $end = $type === 'weekly'
        ? $start->copy()->addDays(6)->endOfDay()
        : $start->copy()->addMonth()->subDay()->endOfDay();

    // Members with any attendance or progress activity in the period.
    $memberIds = \App\Models\AttendanceRecord::query()
        ->whereHas('session', fn ($q) => $q->whereBetween('session_date', [$start->toDateString(), $end->toDateString()]))
        ->distinct()->pluck('member_id')
        ->merge(
            \App\Models\ProgressEntry::query()
                ->whereBetween('measured_on', [$start->toDateString(), $end->toDateString()])
                ->distinct()->pluck('member_id')
        )
        ->unique();

    $created = 0;
    foreach (\App\Models\Member::query()->whereIn('id', $memberIds)->whereIn('status', ['active', 'trial'])->get() as $member) {
        $exists = \App\Models\ProgressReport::query()
            ->where('member_id', $member->id)
            ->where('period_type', $type)
            ->where('period_start', $start->toDateString())
            ->exists();
        if ($exists) continue;

        $attendance = \App\Models\AttendanceRecord::query()
            ->where('member_id', $member->id)
            ->whereHas('session', fn ($q) => $q->whereBetween('session_date', [$start->toDateString(), $end->toDateString()]))
            ->get();
        $entries = \App\Models\ProgressEntry::query()
            ->where('member_id', $member->id)
            ->whereBetween('measured_on', [$start->toDateString(), $end->toDateString()])
            ->with('trainer:id,name')
            ->latest('measured_on')
            ->get();

        \App\Models\ProgressReport::query()->create([
            'member_id' => $member->id,
            'period_type' => $type,
            'period_start' => $start->toDateString(),
            'period_end' => $end->toDateString(),
            'compiled_data' => [
                'attendance' => [
                    'total' => $attendance->count(),
                    'present' => $attendance->where('status', 'present')->count(),
                    'late' => $attendance->where('status', 'late')->count(),
                    'absent' => $attendance->where('status', 'absent')->count(),
                    'excused' => $attendance->where('status', 'excused')->count(),
                ],
                'progress_entries' => $entries,
                'goals' => \App\Models\ProgressGoal::query()->where('member_id', $member->id)->get(),
                'disclaimer' => 'This report is an informational fitness record and is not medical advice.',
            ],
            'status' => 'draft',
        ]);
        $created++;
    }

    $this->info("Generated {$created} {$type} progress report draft(s) for {$start->toDateString()} to {$end->toDateString()}.");
})->purpose('Generate draft progress reports for the last completed period (review before send)');

Schedule::command('reports:generate-progress --type=monthly')->monthlyOn(1, '07:00');
Schedule::command('reports:generate-progress --type=weekly')->weeklyOn(1, '07:30');
