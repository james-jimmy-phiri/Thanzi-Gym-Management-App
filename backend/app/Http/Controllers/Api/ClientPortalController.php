<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Exercise;
use App\Models\GymProfile;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\MotivationalContent;
use App\Models\Payment;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

class ClientPortalController extends Controller
{
    public function dashboard(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->isMember() && $user->member, 403, 'Client profile not linked.');

        $member = $user->member()->with([
            'currentMembership.ratePlan',
            'trainer:id,name,phone',
            'attendanceRecords' => fn ($q) => $q->with('session')->latest('marked_at')->limit(30),
            'invoices' => fn ($q) => $q->latest()->limit(12),
            'payments' => fn ($q) => $q->latest()->limit(12),
            'progressEntries' => fn ($q) => $q->latest('measured_on')->limit(12),
            'progressGoals',
        ])->first();

        $membership = $member->currentMembership;
        $endsOn = $membership?->ends_on;

        // Build calendar map (last 180 days) + daily/weekly/monthly visit series for mobile parity.
        $allRecords = $member->attendanceRecords()
            ->with('session:id,session_date')
            ->whereHas('session', fn ($q) => $q->where('session_date', '>=', today()->subDays(180)))
            ->get();

        $calendar = [];
        $visitDates = [];
        foreach ($allRecords as $rec) {
            $d = $rec->session?->session_date?->toDateString() ?? $rec->marked_at?->toDateString();
            if (! $d) {
                continue;
            }
            $calendar[$d] = $rec->status;
            if (in_array($rec->status, ['present', 'late'], true)) {
                $visitDates[$d] = true;
            }
        }
        ksort($calendar);

        // Streak (consecutive attended days ending today or yesterday).
        $streak = 0;
        $cursor = today();
        if (! isset($visitDates[$cursor->toDateString()])) {
            $cursor = $cursor->copy()->subDay();
        }
        while (isset($visitDates[$cursor->toDateString()])) {
            $streak++;
            $cursor = $cursor->copy()->subDay();
        }

        // Daily (last 14 days), Weekly (last 8 weeks), Monthly (last 6 months).
        $daily = collect(range(13, 0))->map(function ($i) use ($visitDates) {
            $d = today()->subDays($i);

            return ['label' => $d->format('d'), 'value' => isset($visitDates[$d->toDateString()]) ? 1 : 0];
        })->values();

        $weekly = collect(range(7, 0))->map(function ($i) use ($visitDates) {
            $start = today()->startOfWeek()->subWeeks($i);
            $end = $start->copy()->endOfWeek();
            $count = 0;
            for ($d = $start->copy(); $d->lte($end); $d->addDay()) {
                if (isset($visitDates[$d->toDateString()])) {
                    $count++;
                }
            }

            return ['label' => $start->format('d M'), 'value' => $count];
        })->values();

        $monthly = collect(range(5, 0))->map(function ($i) use ($visitDates) {
            $m = today()->startOfMonth()->subMonths($i);
            $prefix = $m->format('Y-m-');
            $count = collect(array_keys($visitDates))->filter(fn ($d) => str_starts_with($d, $prefix))->count();

            return ['label' => $m->format('M'), 'value' => $count];
        })->values();

        return response()->json([
            'gym' => GymProfile::current()->only(['name', 'currency', 'whatsapp_number']),
            'member' => [
                'id' => $member->id,
                'member_number' => $member->member_number,
                'name' => $member->full_name,
                'phone' => $member->phone,
                'email' => $member->email,
                'avatar_url' => $member->avatar_url,
                'status' => $member->status,
                'joined_on' => $member->joined_on?->toDateString(),
                'qr_token' => $member->qr_token,
                'qr_payload' => 'thanzi:member:'.$member->qr_token,
                'balance' => (float) $member->outstandingBalance(),
                'plan' => $membership?->ratePlan?->only(['name', 'amount', 'frequency']),
                'membership_starts' => $membership?->starts_on?->toDateString(),
                'membership_ends' => $endsOn?->toDateString(),
                'membership_ends_at' => $membership?->ends_on?->toIso8601String(),
                'membership_days_left' => $endsOn
                    ? (int) floor((strtotime($endsOn->toDateString()) - strtotime(today()->toDateString())) / 86400)
                    : null,
                'payment_terms' => $membership?->payment_terms,
                'discount_percent' => $membership?->effectiveDiscountPercent(),
                'settlement' => $membership?->paymentTiming(),
                'unread_notifications' => $member->notifications()->whereNull('read_at')->count(),
                'trainer' => $member->trainer ? $member->trainer->only(['name', 'phone']) : null,
            ],
            'stats' => [
                'visits_this_month' => $member->attendanceRecords()
                    ->whereIn('status', ['present', 'late'])
                    ->whereHas('session', fn ($q) => $q->whereBetween('session_date', [now()->startOfMonth(), now()->endOfMonth()]))
                    ->count(),
                'total_visits' => $member->attendanceRecords()->whereIn('status', ['present', 'late'])->count(),
                'streak' => $streak,
                'last_visit' => $member->lastAttendance?->session?->session_date?->toDateString()
                    ?? $member->lastAttendance?->marked_at?->toDateString(),
            ],
            'attendance_calendar' => $calendar,
            'attendance_series' => [
                'daily' => $daily,
                'weekly' => $weekly,
                'monthly' => $monthly,
            ],
            'attendance' => $member->attendanceRecords,
            'invoices' => $member->invoices,
            'payments' => $member->payments,
            'goals' => $member->progressGoals,
            'progress' => $member->progressEntries,
        ]);
    }

    public function profile(Request $request): JsonResponse
    {
        $member = $this->member($request);

        return response()->json([
            'member' => $member->only([
                'id', 'member_number', 'first_name', 'last_name', 'phone', 'email',
                'gender', 'date_of_birth', 'joined_on', 'status', 'emergency_name',
                'emergency_phone', 'whatsapp_opt_in', 'notes', 'avatar_url',
                'fitness_profile',
            ]),
            'plan' => $member->currentMembership?->ratePlan?->only(['name', 'amount', 'frequency']),
            'membership_starts' => $member->currentMembership?->starts_on?->toIso8601String(),
            'membership_ends' => $member->currentMembership?->ends_on?->toIso8601String(),
            'payment_terms' => $member->currentMembership?->payment_terms,
            'discount_percent' => $member->currentMembership?->effectiveDiscountPercent(),
            'settlement' => $member->currentMembership?->paymentTiming(),
        ]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $member = $this->member($request);

        $data = $request->validate([
            'phone' => ['required', 'string', 'max:32', Rule::unique('members', 'phone')->ignore($member->id)],
            'email' => ['nullable', 'email', Rule::unique('members', 'email')->ignore($member->id)],
            'gender' => ['nullable', 'string', 'max:32'],
            'date_of_birth' => ['nullable', 'date'],
            'emergency_name' => ['nullable', 'string', 'max:120'],
            'emergency_phone' => ['nullable', 'string', 'max:32'],
            'whatsapp_opt_in' => ['boolean'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $before = $member->only(array_keys($data));
        $member->update($data);
        AuditLog::record('member.self_updated', Member::class, $member->id, $before, $member->fresh()->only(array_keys($data)));

        return response()->json(['message' => 'Profile updated.', 'member' => $member->fresh()]);
    }

    /**
     * Sync first-run onboarding answers (fitness profile + personal details)
     * collected on the mobile app before the member had an account.
     */
    public function onboarding(Request $request): JsonResponse
    {
        $member = $this->member($request);

        $data = $request->validate([
            'fitness_profile' => ['nullable', 'array'],
            'gender' => ['nullable', 'string', 'max:32'],
            'date_of_birth' => ['nullable', 'date'],
            'phone' => ['nullable', 'string', 'max:32', Rule::unique('members', 'phone')->ignore($member->id)],
            'emergency_name' => ['nullable', 'string', 'max:120'],
            'emergency_phone' => ['nullable', 'string', 'max:32'],
            'whatsapp_opt_in' => ['boolean'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $fitnessProfile = $data['fitness_profile'] ?? null;
        unset($data['fitness_profile']);
        $data = array_filter($data, fn ($value) => ! is_null($value));

        $before = $member->only(array_merge(array_keys($data), ['fitness_profile']));

        if ($fitnessProfile !== null) {
            $member->fitness_profile = $fitnessProfile;
        }
        $member->update($data);

        AuditLog::record(
            'member.onboarding_synced',
            Member::class,
            $member->id,
            $before,
            $member->fresh()->only(array_merge(array_keys($data), ['fitness_profile']))
        );

        return response()->json([
            'message' => 'Onboarding details saved.',
            'member' => $member->fresh()->only([
                'id', 'gender', 'date_of_birth', 'phone', 'emergency_name',
                'emergency_phone', 'whatsapp_opt_in', 'notes', 'fitness_profile',
            ]),
        ]);
    }

    public function notifications(Request $request): JsonResponse
    {
        $member = $this->member($request);

        $notifications = $member->notifications()
            ->latest()
            ->limit(50)
            ->get()
            ->map(fn ($n) => [
                'id' => $n->id,
                'type' => $n->type,
                'title' => $n->title,
                'body' => $n->body,
                'data' => $n->data,
                'read' => $n->read_at !== null,
                'created_at' => $n->created_at?->toIso8601String(),
            ]);

        return response()->json([
            'notifications' => $notifications,
            'unread_count' => $member->notifications()->whereNull('read_at')->count(),
        ]);
    }

    public function readNotification(Request $request, int $notification): JsonResponse
    {
        $member = $this->member($request);

        $member->notifications()
            ->whereKey($notification)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->json(['message' => 'Marked as read.']);
    }

    public function readAllNotifications(Request $request): JsonResponse
    {
        $member = $this->member($request);

        $member->notifications()->whereNull('read_at')->update(['read_at' => now()]);

        return response()->json(['message' => 'All notifications marked as read.']);
    }

    /**
     * Exercise library grouped by body-part category for the member app.
     */
    public function exercises(Request $request): JsonResponse
    {
        $this->member($request);

        $exercises = Exercise::query()
            ->where('is_active', true)
            ->orderBy('category')
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get()
            ->map(fn ($e) => [
                'id' => $e->id,
                'name' => $e->name,
                'category' => $e->category,
                'muscle_group' => $e->muscle_group,
                'description' => $e->description,
                'image_url' => $e->image_url,
            ]);

        return response()->json([
            'categories' => $exercises->pluck('category')->unique()->values(),
            'exercises' => $exercises->groupBy('category'),
        ]);
    }

    /**
     * Pick one active motivational item at random for the member app popup.
     */
    public function motivational(Request $request): JsonResponse
    {
        $member = $this->member($request);

        $item = MotivationalContent::query()
            ->where('is_active', true)
            ->inRandomOrder()
            ->first();

        return response()->json([
            'item' => $item ? [
                'id' => $item->id,
                'title' => $item->title,
                'body' => $item->body,
                'image_url' => $item->image_url,
            ] : null,
        ]);
    }

    /**
     * Member self-entry of a progress measurement (weight, measurements, etc.).
     */
    public function storeProgress(Request $request): JsonResponse
    {
        $member = $this->member($request);

        $data = $request->validate([
            'metric' => ['required', 'string', 'max:80'],
            'value' => ['required', 'string', 'max:40'],
            'unit' => ['nullable', 'string', 'max:30'],
            'measured_on' => ['nullable', 'date', 'before_or_equal:today'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $entry = $member->progressEntries()->create([
            'metric' => $data['metric'],
            'value' => $data['value'],
            'unit' => $data['unit'] ?? null,
            'measured_on' => $data['measured_on'] ?? today(),
            'notes' => $data['notes'] ?? null,
        ]);

        AuditLog::record('progress.self_entry', \App\Models\ProgressEntry::class, $entry->id, null, $entry->toArray());

        return response()->json(['message' => 'Measurement saved.', 'entry' => $entry], 201);
    }

    /**
     * Member-scoped invoice PDF download (manual fallback for WhatsApp).
     */
    public function invoicePdf(Request $request, Invoice $invoice)
    {
        $member = $this->member($request);
        abort_unless($invoice->member_id === $member->id, 403);

        $invoice->load('member', 'lines', 'allocations.payment');

        return Pdf::loadView('pdf.invoice', [
            'gym' => GymProfile::current(),
            'invoice' => $invoice,
        ])->download($invoice->invoice_number.'.pdf');
    }

    /**
     * Member-scoped payment receipt PDF download.
     */
    public function receiptPdf(Request $request, Payment $payment)
    {
        $member = $this->member($request);
        abort_unless($payment->member_id === $member->id, 403);

        $payment->load('member', 'receiver', 'allocations.invoice');

        return Pdf::loadView('pdf.receipt', [
            'gym' => GymProfile::current(),
            'payment' => $payment,
        ])->download($payment->receipt_number.'.pdf');
    }

    private function member(Request $request): Member
    {
        $member = $request->user()->member;
        abort_unless($member, 403, 'No client profile is linked to this account.');

        return $member;
    }
}
