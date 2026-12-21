<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\GymProfile;
use App\Models\Member;
use App\Models\MemberIdentifier;
use App\Models\RatePlan;
use App\Models\User;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class MemberController extends Controller
{
    public function index(Request $request): Response
    {
        $group = $request->string('status')->toString() ?: 'active_on_ramp';

        $members = Member::query()
            ->with(['currentMembership.ratePlan', 'lastAttendance.session', 'trainer'])
            ->statusGroup($group)
            ->search($request->string('q')->toString() ?: null)
            ->when($request->filled('plan'), fn ($q) => $q->whereHas(
                'currentMembership',
                fn ($m) => $m->where('rate_plan_id', $request->integer('plan'))
            ))
            ->orderBy('first_name')
            ->paginate(20)
            ->withQueryString();

        $counts = [
            'active_on_ramp' => Member::query()->statusGroup('active_on_ramp')->count(),
            'all' => Member::query()->count(),
            'suspended' => Member::query()->statusGroup('suspended')->count(),
            'inactive' => Member::query()->statusGroup('inactive')->count(),
        ];

        return Inertia::render('Members/Index', [
            'members' => $members,
            'filters' => [
                'q' => $request->string('q')->toString(),
                'status' => $group,
                'plan' => $request->integer('plan') ?: null,
            ],
            'counts' => $counts,
            'plans' => RatePlan::query()->where('is_active', true)->get(['id', 'name']),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Members/Form', [
            'member' => null,
            'plans' => RatePlan::query()->where('is_active', true)->get(),
            'trainers' => User::query()->where('role', 'trainer')->where('status', 'active')->get(['id', 'name']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);

        $duplicates = Member::query()
            ->where('phone', $data['phone'])
            ->orWhere(function ($q) use ($data) {
                $q->where('first_name', $data['first_name'])->where('last_name', $data['last_name']);
            })
            ->get(['id', 'member_number', 'first_name', 'last_name', 'phone']);

        if ($duplicates->isNotEmpty() && ! $request->boolean('confirm_duplicate')) {
            return back()->withErrors([
                'phone' => 'A similar client already exists ('.$duplicates->pluck('member_number')->join(', ').'). Confirm to continue.',
            ])->withInput();
        }

        $member = DB::transaction(function () use ($data, $request) {
            $gym = GymProfile::current();
            $member = Member::query()->create([
                ...$data,
                'member_number' => $gym->nextMemberNumber(),
                'assigned_trainer_id' => $request->integer('assigned_trainer_id') ?: null,
            ]);

            MemberIdentifier::query()->create([
                'member_id' => $member->id,
                'type' => 'qr',
                'value' => $member->qr_token,
                'is_active' => true,
            ]);

            $this->syncMembership($member, $request);

            AuditLog::record('member.created', Member::class, $member->id, null, $member->toArray());

            return $member;
        });

        return redirect()->route('members.show', $member)->with('success', 'Client registered.');
    }

    public function show(Member $member): Response
    {
        $member->load([
            'currentMembership.ratePlan',
            'memberships.ratePlan',
            'trainer',
            'attendanceRecords.session',
            'invoices.lines',
            'payments',
            'progressGoals',
            'progressEntries',
            'identifiers',
        ]);

        $qr = $this->qrSvg('thanzi:member:'.$member->qr_token);

        return Inertia::render('Members/Show', [
            'member' => $member,
            'balance' => $member->outstandingBalance(),
            'qrSvg' => $qr,
            'alerts' => $this->alerts($member),
            'canSeeFinance' => request()->user()?->canAccessFinance() ?? false,
        ]);
    }

    public function statement(Request $request, Member $member): Response
    {
        $from = $request->date('from');
        $to = $request->date('to') ?? now();

        $member->load([
            'invoices' => fn ($query) => $query->latest('issued_on'),
            'payments' => fn ($query) => $query->latest('paid_on'),
            'accountAdjustments' => fn ($query) => $query->latest(),
        ]);

        $invoices = $member->invoices;
        $payments = $member->payments->where('status', 'confirmed');
        $adjustments = $member->accountAdjustments;

        $billedBefore = (float) $invoices
            ->filter(fn ($invoice) => $invoice->status !== 'cancelled' && (! $from || ($invoice->issued_on && $invoice->issued_on->lt($from))))
            ->sum('total');

        $paidBefore = (float) $payments
            ->filter(fn ($payment) => ! $from || $payment->paid_on?->lt($from))
            ->sum('amount');

        $opening = $billedBefore - $paidBefore;

        $transactions = collect()
            ->merge($invoices->map(fn ($invoice) => [
                'date' => $invoice->issued_on ?? $invoice->created_at,
                'type' => 'invoice',
                'reference' => $invoice->invoice_number,
                'description' => 'Invoice '.$invoice->invoice_number,
                'debit' => (float) $invoice->total,
                'credit' => 0,
                'status' => $invoice->status,
            ]))
            ->merge($payments->map(fn ($payment) => [
                'date' => $payment->paid_on,
                'type' => 'payment',
                'reference' => $payment->receipt_number,
                'description' => ucfirst(str_replace('_', ' ', $payment->method)).' payment',
                'debit' => 0,
                'credit' => (float) $payment->amount,
                'status' => $payment->status,
            ]))
            ->merge($adjustments->map(fn ($adjustment) => [
                'date' => $adjustment->created_at,
                'type' => 'adjustment',
                'reference' => 'ADJ-'.$adjustment->id,
                'description' => $adjustment->reason,
                'debit' => $adjustment->type === 'debit' ? (float) $adjustment->amount : 0,
                'credit' => $adjustment->type === 'credit' ? (float) $adjustment->amount : 0,
                'status' => 'posted',
            ]))
            ->filter(fn ($transaction) => (! $from || $transaction['date']?->gte($from)) && (! $to || $transaction['date']?->lte($to->copy()->endOfDay())))
            ->sortBy('date')
            ->values();

        $closing = $opening + $transactions->sum('debit') - $transactions->sum('credit');

        return Inertia::render('Members/Statement', [
            'member' => $member,
            'transactions' => $transactions,
            'summary' => [
                'opening' => $opening,
                'closing' => $closing,
                'billed' => $transactions->where('type', 'invoice')->sum('debit'),
                'paid' => $transactions->where('type', 'payment')->sum('credit'),
            ],
            'filters' => [
                'from' => $from?->toDateString(),
                'to' => $to->toDateString(),
            ],
        ]);
    }

    public function edit(Member $member): Response
    {
        $member->load('currentMembership');

        return Inertia::render('Members/Form', [
            'member' => $member,
            'plans' => RatePlan::query()->where('is_active', true)->get(),
            'trainers' => User::query()->where('role', 'trainer')->where('status', 'active')->get(['id', 'name']),
        ]);
    }

    public function update(Request $request, Member $member): RedirectResponse
    {
        $data = $this->validated($request, $member->id);
        $before = $member->toArray();
        $member->update($data);
        $this->syncMembership($member, $request);
        AuditLog::record('member.updated', Member::class, $member->id, $before, $member->fresh()->toArray(), $request->string('change_reason')->toString() ?: null);

        return redirect()->route('members.show', $member)->with('success', 'Client updated.');
    }

    private function validated(Request $request, ?int $memberId = null): array
    {
        return $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'phone' => ['required', 'string', 'max:32', Rule::unique('members', 'phone')->ignore($memberId)],
            'email' => ['nullable', 'email', Rule::unique('members', 'email')->ignore($memberId)],
            'gender' => ['nullable', 'string', 'max:32'],
            'date_of_birth' => ['nullable', 'date'],
            'joined_on' => ['required', 'date'],
            'status' => ['required', Rule::in(['active', 'trial', 'inactive', 'suspended', 'expired', 'archived'])],
            'emergency_name' => ['nullable', 'string', 'max:120'],
            'emergency_phone' => ['nullable', 'string', 'max:32'],
            'notes' => ['nullable', 'string'],
            'whatsapp_opt_in' => ['boolean'],
            'consent_given' => ['boolean'],
            'assigned_trainer_id' => ['nullable', 'exists:users,id'],
        ]);
    }

    private function syncMembership(Member $member, Request $request): void
    {
        if (! $request->filled('rate_plan_id')) {
            return;
        }

        $plan = RatePlan::query()->findOrFail($request->integer('rate_plan_id'));
        $member->memberships()->where('status', 'active')->update(['status' => 'ended', 'ends_on' => now()]);
        $member->memberships()->create([
            'rate_plan_id' => $plan->id,
            'agreed_rate' => $plan->amount,
            'frequency' => $plan->frequency,
            'starts_on' => $request->date('membership_starts_on') ?? now(),
            'ends_on' => $request->date('membership_ends_on'),
            'status' => 'active',
        ]);
    }

    private function alerts(Member $member): array
    {
        $alerts = [];
        if (! $member->currentMembership) {
            $alerts[] = 'No active membership';
        }
        if ((float) $member->outstandingBalance() > 0) {
            $alerts[] = 'Outstanding balance MWK '.$member->outstandingBalance();
        }
        if (in_array($member->status, ['expired', 'suspended', 'inactive'], true)) {
            $alerts[] = 'Access status: '.$member->status;
        }

        return $alerts;
    }

    private function qrSvg(string $payload): string
    {
        $renderer = new ImageRenderer(new RendererStyle(220), new SvgImageBackEnd);
        $writer = new Writer($renderer);

        return $writer->writeString($payload);
    }
}
