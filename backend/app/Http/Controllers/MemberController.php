<?php

namespace App\Http\Controllers;

use App\Mail\MemberCredentialsMail;
use App\Models\AccountAdjustment;
use App\Models\AuditLog;
use App\Models\GymProfile;
use App\Models\Member;
use App\Models\MemberIdentifier;
use App\Models\Membership;
use App\Models\RatePlan;
use App\Models\User;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class MemberController extends Controller
{
    public function index(Request $request): Response
    {
        $group = $request->string('status')->toString() ?: 'active_on_ramp';
        $sort = $request->string('sort')->toString();
        $dir = $request->string('dir')->toString() === 'desc' ? 'desc' : 'asc';

        $sortable = [
            'name' => 'first_name',
            'member_number' => 'member_number',
            'phone' => 'phone',
            'email' => 'email',
            'status' => 'status',
            'joined_on' => 'joined_on',
        ];
        $orderColumn = $sortable[$sort] ?? 'first_name';
        $orderDir = $dir;

        $members = Member::query()
            ->with(['currentMembership.ratePlan', 'lastAttendance.session', 'trainer'])
            ->statusGroup($group)
            ->search($request->string('q')->toString() ?: null)
            ->when($request->filled('plan'), fn ($q) => $q->whereHas(
                'currentMembership',
                fn ($m) => $m->where('rate_plan_id', $request->integer('plan'))
            ))
            ->orderBy($orderColumn, $orderDir)
            ->orderBy('id')
            ->paginate(20)
            ->withQueryString();

        $counts = [
            'active_on_ramp' => Member::query()->statusGroup('active_on_ramp')->count(),
            'all' => Member::query()->count(),
            'suspended' => Member::query()->statusGroup('suspended')->count(),
            'inactive' => Member::query()->statusGroup('inactive')->count(),
        ];

        $stats = [
            'total' => Member::query()->count(),
            'active' => Member::query()->where('status', 'active')->count(),
            'trial' => Member::query()->where('status', 'trial')->count(),
            'suspended' => Member::query()->where('status', 'suspended')->count(),
            'expired' => Member::query()->whereIn('status', ['expired', 'inactive'])->count(),
            'new_this_month' => Member::query()->where('joined_on', '>=', now()->startOfMonth())->count(),
            'active_subscriptions' => Membership::query()->where('status', 'active')
                ->where(fn ($q) => $q->whereNull('ends_on')->orWhere('ends_on', '>=', today()))->count(),
            'expiring_14' => Membership::query()->where('status', 'active')
                ->whereNotNull('ends_on')->whereBetween('ends_on', [today(), today()->addDays(14)])->count(),
        ];

        $byStatus = Member::query()
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $newPerMonth = collect(range(5, 0))->map(function ($i) {
            $start = now()->subMonths($i)->startOfMonth();
            $end = now()->subMonths($i)->endOfMonth();

            return [
                'label' => $start->format('M'),
                'value' => Member::query()->whereBetween('joined_on', [$start->toDateString(), $end->toDateString()])->count(),
            ];
        })->values()->all();

        $byPlan = Membership::query()
            ->join('rate_plans', 'memberships.rate_plan_id', '=', 'rate_plans.id')
            ->where('memberships.status', 'active')
            ->selectRaw('rate_plans.name, COUNT(*) as total')
            ->groupBy('rate_plans.name')
            ->orderByDesc('total')
            ->limit(6)
            ->pluck('total', 'name');

        return Inertia::render('Members/Index', [
            'members' => $members,
            'filters' => [
                'q' => $request->string('q')->toString(),
                'status' => $group,
                'plan' => $request->integer('plan') ?: null,
                'sort' => $sort,
                'dir' => $dir,
            ],
            'counts' => $counts,
            'stats' => $stats,
            'charts' => [
                'byStatus' => $byStatus,
                'newPerMonth' => $newPerMonth,
                'byPlan' => $byPlan,
            ],
            'plans' => RatePlan::query()->where('is_active', true)->get(['id', 'name']),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Members/Form', [
            'member' => null,
            'plans' => RatePlan::query()->where('is_active', true)->get(),
            'trainers' => User::query()->where('status', 'active')
                ->where(fn ($q) => $q->where('role', 'trainer')->orWhereJsonContains('extra_roles', 'trainer'))
                ->get(['id', 'name']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);

        $duplicates = Member::query()
            ->where(function ($q) use ($data) {
                $q->where('phone', $data['phone'])
                    ->when($data['email'] ?? null, fn ($qq, $email) => $qq->orWhere('email', $email))
                    ->orWhere(function ($qq) use ($data) {
                        $qq->where('first_name', $data['first_name'])->where('last_name', $data['last_name']);
                    });
            })
            ->get(['id', 'member_number', 'first_name', 'last_name', 'phone', 'email']);

        if ($duplicates->isNotEmpty() && ! $request->boolean('confirm_duplicate')) {
            return back()->withErrors([
                'phone' => 'A similar client already exists ('.$duplicates->pluck('member_number')->join(', ').'). Confirm to continue.',
            ])->withInput();
        }

        $createdPassword = null;
        $userWasCreated = false;

        $member = DB::transaction(function () use ($data, $request, &$createdPassword, &$userWasCreated) {
            $gym = GymProfile::current();
            $avatarPath = $request->hasFile('avatar')
                ? $request->file('avatar')->store('avatars/members', 'public')
                : null;

            $member = Member::query()->create([
                ...$data,
                'avatar_path' => $avatarPath,
                'member_number' => $gym->nextMemberNumber(),
                'assigned_trainer_id' => $request->integer('assigned_trainer_id') ?: null,
            ]);

            $member->ensureIdentifiers();

            $this->syncMembership($member, $request);

            $plainPassword = $request->string('portal_password')->toString() ?: \Illuminate\Support\Str::random(10);
            $user = $this->ensurePortalUser($member, $plainPassword, $userWasCreated);
            if ($user && $userWasCreated) {
                $createdPassword = $plainPassword;
            }

            AuditLog::record('member.created', Member::class, $member->id, null, $member->toArray());

            return $member;
        });

        $portalUser = $member->user()->first();
        $message = 'Client registered.';
        if ($portalUser && $userWasCreated && $createdPassword) {
            if ($member->email) {
                $mailed = false;
                try {
                    Mail::to($member->email)->send(new MemberCredentialsMail(
                        $member->full_name,
                        $portalUser->email,
                        $createdPassword,
                        route('login'),
                    ));
                    $mailed = true;
                } catch (\Throwable $e) {
                    Log::warning('Member credentials email failed', ['email' => $member->email, 'error' => $e->getMessage()]);
                }

                $message .= $mailed
                    ? " Login credentials (email & default password) were sent to {$member->email}."
                    : " User account created ({$portalUser->email}), but email delivery failed. Default password: {$createdPassword}";
            } else {
                $message .= " User account created ({$portalUser->email}) with default password: {$createdPassword}. Add a real email later to update their login.";
            }
        } elseif ($portalUser) {
            $message .= ' Linked to existing user account '.$portalUser->email.'.';
        }

        return redirect()->route('members.show', $member)->with('success', $message);
    }

    public function show(Member $member): Response
    {
        $member->load([
            'currentMembership.ratePlan',
            'memberships.ratePlan',
            'trainer',
            'user',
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
            'paymentTiming' => $member->currentMembership?->paymentTiming(),
            'qrSvg' => $qr,
            'alerts' => $this->alerts($member),
            'canSeeFinance' => request()->user()?->canAccessFinance() ?? false,
            'canAdjust' => request()->user()?->hasPermission('billing.adjust') ?? false,
            'portalUser' => $member->user ? $member->user->only(['id', 'email', 'status', 'must_change_password', 'last_login_at']) : null,
        ]);
    }

    public function adjustCreate(Member $member): Response
    {
        return Inertia::render('Members/Adjust', [
            'member' => $member->only(['id', 'member_number', 'first_name', 'last_name', 'phone']),
            'invoices' => $member->invoices()
                ->whereIn('status', ['issued', 'part_paid', 'overdue'])
                ->where('balance', '>', 0)
                ->latest('issued_on')
                ->get(['id', 'invoice_number', 'due_on', 'total', 'balance', 'status']),
        ]);
    }

    public function storeAdjustment(Request $request, Member $member): RedirectResponse
    {
        $data = $request->validate([
            'type' => ['required', Rule::in(['credit', 'debit'])],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'reason' => ['required', 'string', 'max:255'],
            'invoice_id' => ['nullable', 'exists:invoices,id'],
        ]);

        $invoice = null;
        if (! empty($data['invoice_id'])) {
            $invoice = $member->invoices()->whereKey($data['invoice_id'])->firstOrFail();
            abort_unless(
                in_array($invoice->status, ['issued', 'part_paid', 'overdue'], true) && (float) $invoice->balance > 0,
                422,
                'Selected invoice has no open balance.'
            );
        }

        $adjustment = $member->accountAdjustments()->create([
            'invoice_id' => $invoice?->id,
            'type' => $data['type'],
            'amount' => $data['amount'],
            'reason' => $data['reason'],
            'created_by' => $request->user()->id,
            'approved_by' => $request->user()->id,
        ]);

        $invoice?->refreshBalances();

        AuditLog::record('member.adjustment', AccountAdjustment::class, $adjustment->id, null, $adjustment->toArray());

        return redirect()->route('members.show', $member)->with('success', 'Account adjustment posted.');
    }

    public function statement(Request $request, Member $member): Response
    {
        $from = $request->date('from');
        $to = $request->date('to') ?? now();
        $data = $this->statementData($member, $from, $to);

        return Inertia::render('Members/Statement', [
            'member' => $data['member'],
            'transactions' => $data['transactions'],
            'summary' => $data['summary'],
            'filters' => $data['filters'],
        ]);
    }

    public function statementPdf(Request $request, Member $member)
    {
        $from = $request->date('from');
        $to = $request->date('to') ?? now();
        $data = $this->statementData($member, $from, $to);

        return Pdf::loadView('pdf.statement', [
            'gym' => GymProfile::current(),
            'member' => $data['member'],
            'transactions' => $data['transactions'],
            'summary' => $data['summary'],
            'filters' => $data['filters'],
        ])->download(sprintf('statement-%s-%s.pdf', $member->member_number, $to->toDateString()));
    }

    private function statementData(Member $member, $from, $to): array
    {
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

        $adjustmentsBefore = (float) $adjustments
            ->filter(fn ($adjustment) => ! $from || $adjustment->created_at?->lt($from))
            ->sum(fn ($adjustment) => $adjustment->type === 'debit' ? $adjustment->amount : -$adjustment->amount);

        $opening = $billedBefore - $paidBefore + $adjustmentsBefore;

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

        return [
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
        ];
    }

    public function invite(Request $request, Member $member): RedirectResponse
    {
        abort_unless($member->email, 422, 'Add an email address to this client before inviting them.');

        $user = $member->user;

        if (! $user) {
            $user = User::query()->create([
                'name' => $member->full_name,
                'email' => $member->email,
                'phone' => $member->phone,
                'password' => \Illuminate\Support\Str::random(48),
                'role' => 'member',
                'status' => 'active',
                'member_id' => $member->id,
                'must_change_password' => true,
                'email_verified_at' => now(),
            ]);
        } elseif ($user->status !== 'active') {
            $user->update(['status' => 'active']);
        }

        $status = Password::sendResetLink(['email' => $member->email]);

        AuditLog::record('member.invited', Member::class, $member->id, null, [
            'user_id' => $user->id,
            'email' => $member->email,
            'reset_status' => $status,
        ]);

        return $status === Password::RESET_LINK_SENT
            ? back()->with('success', "Invitation sent to {$member->email}. They can set a password from the email link.")
            : back()->with('error', 'Could not send the invitation email. Check the mail configuration.');
    }

    public function destroy(Member $member): RedirectResponse
    {
        abort_if(
            $member->invoices()->exists() || $member->payments()->exists() || $member->attendanceRecords()->exists(),
            422,
            'This client has billing or attendance history and cannot be deleted. Set their status to Archived instead.'
        );

        DB::transaction(function () use ($member) {
            $member->memberships()->delete();
            $member->identifiers()->delete();
            if ($member->avatar_path) {
                Storage::disk('public')->delete($member->avatar_path);
            }
            $member->user?->delete();
            AuditLog::record('member.deleted', Member::class, $member->id, $member->toArray());
            $member->delete();
        });

        return redirect()->route('members.index')->with('success', 'Client deleted.');
    }

    public function edit(Member $member): Response
    {
        $member->load('currentMembership', 'user:id,email');

        return Inertia::render('Members/Form', [
            'member' => $member,
            'plans' => RatePlan::query()->where('is_active', true)->get(),
            'trainers' => User::query()->where('status', 'active')
                ->where(fn ($q) => $q->where('role', 'trainer')->orWhereJsonContains('extra_roles', 'trainer'))
                ->get(['id', 'name']),
        ]);
    }

    public function update(Request $request, Member $member): RedirectResponse
    {
        $data = $this->validated($request, $member->id);
        $before = $member->toArray();

        $avatarPath = $member->avatar_path;
        if ($request->boolean('remove_avatar')) {
            if ($avatarPath) {
                Storage::disk('public')->delete($avatarPath);
            }
            $avatarPath = null;
        }
        if ($request->hasFile('avatar')) {
            if ($avatarPath) {
                Storage::disk('public')->delete($avatarPath);
            }
            $avatarPath = $request->file('avatar')->store('avatars/members', 'public');
        }

        $member->update([
            ...$data,
            'avatar_path' => $avatarPath,
        ]);
        $this->syncMembership($member, $request);
        $this->syncFreeze($member, $request);
        $portalUser = $this->ensurePortalUser($member->fresh());

        // Admin reset of the member's portal password (edit form).
        $newPassword = $request->string('portal_password')->toString();
        if ($portalUser && $newPassword !== '') {
            $portalUser->update([
                'password' => $newPassword,
                'must_change_password' => true,
            ]);
            AuditLog::record('user.password_reset', User::class, $portalUser->id, null, [
                'member_id' => $member->id,
                'source' => 'member_edit',
            ]);
        }

        AuditLog::record('member.updated', Member::class, $member->id, $before, $member->fresh()->toArray(), $request->string('change_reason')->toString() ?: null);

        return redirect()->route('members.show', $member)->with('success', 'Client updated.');
    }

    private function validated(Request $request, ?int $memberId = null): array
    {
        $request->validate([
            'portal_password' => ['nullable', 'string', 'min:8', 'max:128'],
        ]);

        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'phone' => ['required', 'string', 'max:32', Rule::unique('members', 'phone')->ignore($memberId)],
            'email' => [
                'nullable',
                'email',
                Rule::unique('members', 'email')->ignore($memberId),
                function (string $attribute, mixed $value, \Closure $fail) use ($memberId) {
                    if (! $value) {
                        return;
                    }
                    $existing = User::query()->where('email', $value)->first();
                    if (! $existing) {
                        return;
                    }
                    if ($existing->role !== 'member') {
                        $fail('This email is already used by a staff user account.');
                    } elseif ($existing->member_id && $existing->member_id !== $memberId) {
                        $fail('This email is already linked to another member user account.');
                    }
                },
            ],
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
            'avatar' => ['nullable', 'image', 'max:4096'],
            'remove_avatar' => ['nullable', 'boolean'],
            'auto_bill' => ['nullable', 'boolean'],
            'auto_bill_days' => ['nullable', 'integer', 'min:1', 'max:30'],
            'membership_category' => ['nullable', 'string', 'max:80'],
            'freeze_from' => ['nullable', 'date'],
            'freeze_to' => ['nullable', 'date', 'after_or_equal:freeze_from'],
        ]);

        // Freeze dates belong to the membership, not the member record.
        unset($data['freeze_from'], $data['freeze_to']);

        return $data;
    }

    private function syncMembership(Member $member, Request $request): void
    {
        if (! $request->filled('rate_plan_id')) {
            return;
        }

        $request->validate([
            'rate_plan_id' => ['required', 'exists:rate_plans,id'],
            'membership_starts_on' => ['nullable', 'date'],
            'payment_terms' => ['nullable', Rule::in(['prepaid', 'postpaid'])],
            'discount_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
        ]);

        $plan = RatePlan::query()->findOrFail($request->integer('rate_plan_id'));

        if ($plan->category && $member->membership_category
            && strcasecmp($plan->category, $member->membership_category) !== 0) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'rate_plan_id' => "Plan \"{$plan->name}\" is restricted to the {$plan->category} category.",
            ]);
        }

        // The subscription end is always derived from the start date/time and
        // the plan frequency — it is never entered manually.
        $startsAt = $request->filled('membership_starts_on')
            ? \Illuminate\Support\Carbon::parse($request->input('membership_starts_on'))
            : now();
        $endsAt = Membership::calculateEnd($startsAt, $plan->frequency, $plan->validity_days);

        $before = $member->memberships()->where('status', 'active')->get(['id', 'rate_plan_id', 'agreed_rate', 'frequency', 'starts_on', 'ends_on'])->toArray();
        $member->memberships()->where('status', 'active')->update(['status' => 'ended', 'ends_on' => now()]);
        $membership = $member->memberships()->create([
            'rate_plan_id' => $plan->id,
            'agreed_rate' => $plan->amount,
            'frequency' => $plan->frequency,
            'starts_on' => $startsAt,
            'ends_on' => $endsAt,
            'frozen_from' => $request->date('freeze_from'),
            'frozen_to' => $request->date('freeze_to'),
            'auto_bill' => $request->boolean('auto_bill'),
            'auto_bill_days' => $request->integer('auto_bill_days') ?: 3,
            'payment_terms' => $request->input('payment_terms') === 'postpaid' ? 'postpaid' : 'prepaid',
            'discount_percent' => $request->filled('discount_percent') ? (float) $request->input('discount_percent') : null,
            'status' => 'active',
        ]);

        AuditLog::record('membership.changed', Membership::class, $membership->id, ['previous' => $before], $membership->toArray());
    }

    private function syncFreeze(Member $member, Request $request): void
    {
        if (! $request->has('freeze_from') && ! $request->has('freeze_to')) {
            return;
        }

        $membership = $member->memberships()->where('status', 'active')->latest('id')->first();
        if (! $membership) {
            return;
        }

        $before = $membership->only(['frozen_from', 'frozen_to']);
        $membership->update([
            'frozen_from' => $request->date('freeze_from'),
            'frozen_to' => $request->date('freeze_to'),
        ]);

        if ($before !== $membership->only(['frozen_from', 'frozen_to'])) {
            AuditLog::record('membership.frozen', Membership::class, $membership->id, $before, $membership->only(['frozen_from', 'frozen_to']));
        }
    }

    /**
     * Ensure every member has a linked user account (`role = member`).
     * Uses the member's email when supplied, or a deterministic placeholder
     * (`<member_number>@member.local`) so registration via /members/create
     * always creates a user account. Updating the member with a real email
     * later replaces the placeholder email automatically.
     */
    private function ensurePortalUser(Member $member, ?string $plainPassword = null, bool &$wasCreated = false): ?User
    {
        $wasCreated = false;
        $existingLinked = $member->user()->first();
        if ($existingLinked) {
            $updates = [
                'name' => $member->full_name,
                'phone' => $member->phone,
                'avatar_path' => $member->avatar_path,
            ];
            if ($member->email && $existingLinked->email !== $member->email && str_ends_with($existingLinked->email, '@member.local')) {
                $updates['email'] = $member->email;
            }
            $existingLinked->update($updates);

            return $existingLinked;
        }

        $loginEmail = $member->email ?: strtolower($member->member_number).'@member.local';

        $user = User::query()->where('email', $loginEmail)->first();

        if ($user) {
            if ($user->role !== 'member' || ($user->member_id && $user->member_id !== $member->id)) {
                return null;
            }

            $user->update([
                'member_id' => $member->id,
                'name' => $member->full_name,
                'phone' => $member->phone,
                'avatar_path' => $member->avatar_path,
            ]);

            return $user;
        }

        $created = User::query()->create([
            'name' => $member->full_name,
            'email' => $loginEmail,
            'phone' => $member->phone,
            'avatar_path' => $member->avatar_path,
            'password' => $plainPassword ?: \Illuminate\Support\Str::random(10),
            'role' => 'member',
            'status' => 'active',
            'member_id' => $member->id,
            'must_change_password' => true,
            'email_verified_at' => now(),
        ]);

        $wasCreated = true;

        AuditLog::record('user.created', User::class, $created->id, null, [
            'name' => $created->name,
            'email' => $created->email,
            'role' => $created->role,
            'member_id' => $member->id,
            'source' => 'member_registration',
        ]);

        return $created;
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
