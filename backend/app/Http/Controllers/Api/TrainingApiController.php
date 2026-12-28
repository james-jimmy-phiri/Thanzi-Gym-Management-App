<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\ClassBooking;
use App\Models\GymClass;
use App\Models\GymProfile;
use App\Models\Member;
use App\Models\Membership;
use App\Models\RatePlan;
use App\Models\TrainerProfile;
use App\Models\TrainerRating;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class TrainingApiController extends Controller
{
    private const STAFF_ROLES = ['admin', 'owner', 'manager', 'reception', 'cashier', 'trainer', 'auditor'];

    /** GET classes — weekly schedule, filterable. */
    public function classes(Request $request): JsonResponse
    {
        $classes = GymClass::query()
            ->with([
                'trainer:id,name',
                'trainer.trainerProfile:id,user_id',
                'bookings' => fn ($q) => $q->where('status', 'booked')->where('scheduled_at', '>=', now()->startOfDay()),
            ])
            ->where('is_active', true)
            ->when($request->filled('category'), fn ($q) => $q->where('category', $request->category))
            ->when($request->filled('day'), fn ($q) => $q->where('day_of_week', (int) $request->day))
            ->when($request->filled('q'), fn ($q) => $q->where('name', 'like', '%'.$request->q.'%'))
            ->orderBy('day_of_week')->orderBy('start_time')
            ->get()
            ->map(function (GymClass $c) {
                $next = $this->nextOccurrence($c);
                $occurrenceDate = $next->toDateString();
                $bookedForNext = $c->bookings
                    ->filter(fn (ClassBooking $b) => $b->scheduled_at->toDateString() === $occurrenceDate)
                    ->count();

                return [
                    'id' => $c->id,
                    'name' => $c->name,
                    'description' => $c->description,
                    'category' => $c->category,
                    'category_label' => GymClass::CATEGORIES[$c->category] ?? ucfirst($c->category),
                    'trainer_id' => $c->trainer_id,
                    'trainer' => $c->trainer?->name,
                    'trainer_profile_id' => $c->trainer?->trainerProfile?->id,
                    'day_of_week' => $c->day_of_week,
                    'day_name' => $c->dayName(),
                    'start_time' => substr($c->start_time, 0, 5),
                    'duration_minutes' => $c->duration_minutes,
                    'capacity' => $c->capacity,
                    'booked' => $bookedForNext,
                    'spots_left' => max(0, $c->capacity - $bookedForNext),
                    'price' => $c->price !== null ? (float) $c->price : null,
                    'next_at' => $next->format('Y-m-d\TH:i'),
                ];
            })
            ->values();

        return response()->json([
            'classes' => $classes,
            'categories' => collect(GymClass::CATEGORIES)->map(fn ($l, $k) => ['key' => $k, 'label' => $l])->values(),
            'currency' => GymProfile::first()?->currency ?? 'MWK',
        ]);
    }

    /** GET trainers directory. */
    public function trainers(Request $request): JsonResponse
    {
        $user = $request->user();
        $memberId = $user->isMember() ? $user->member?->id : null;

        $trainers = TrainerProfile::query()
            ->with(['user:id,name,status'])
            ->withCount([
                'bookings as upcoming_sessions' => fn ($q) => $q
                    ->where('scheduled_at', '>=', now())
                    ->where('status', 'booked'),
            ])
            ->where('is_active', true)
            ->when($request->filled('q'), fn ($q) => $q->whereHas('user', fn ($u) => $u->where('name', 'like', '%'.$request->q.'%')))
            ->when($request->filled('specialty'), fn ($q) => $q->whereJsonContains('specialties', $request->specialty))
            ->orderByDesc('rating_avg')
            ->get()
            ->map(fn (TrainerProfile $t) => $this->trainerPayload($t, $memberId))
            ->values();

        $specialties = TrainerProfile::query()->whereNotNull('specialties')->pluck('specialties')
            ->flatten()->unique()->sort()->values();

        return response()->json([
            'trainers' => $trainers,
            'specialties' => $specialties,
            'currency' => GymProfile::first()?->currency ?? 'MWK',
        ]);
    }

    /** GET trainer detail: bio, rating breakdown, reviews, upcoming sessions. */
    public function trainerShow(Request $request, TrainerProfile $trainer): JsonResponse
    {
        $user = $request->user();
        abort_unless($trainer->is_active || $user->hasRole('admin', 'owner', 'manager'), 404);
        $memberId = $user->isMember() ? $user->member?->id : null;

        $trainer->load('user:id,name,email,status');

        $payload = $this->trainerPayload($trainer, $memberId);
        $payload['bio'] = $trainer->bio;
        $payload['email'] = $trainer->user?->email;

        if ($memberId) {
            $myReview = TrainerRating::where('trainer_profile_id', $trainer->id)
                ->where('member_id', $memberId)
                ->first();
            $payload['my_rating'] = $myReview?->rating;
            $payload['my_comment'] = $myReview?->comment;
        }

        $payload['rating_breakdown'] = $trainer->ratings()
            ->selectRaw('rating, COUNT(*) as count')->groupBy('rating')->pluck('count', 'rating');

        $payload['reviews'] = $trainer->ratings()
            ->with('member:id,first_name,last_name')
            ->latest()->limit(20)->get()
            ->map(fn ($r) => [
                'id' => $r->id,
                'member_name' => $r->member?->full_name ?? 'Member',
                'rating' => $r->rating,
                'comment' => $r->comment,
                'created_at' => $r->created_at->format('d M Y'),
                'mine' => $memberId && $r->member_id === $memberId,
            ])->values();

        $payload['upcoming'] = $trainer->bookings()
            ->with('member:id,first_name,last_name,member_number')
            ->where('scheduled_at', '>=', now())->where('status', 'booked')
            ->orderBy('scheduled_at')->limit(10)->get()
            ->map(fn ($b) => [
                'id' => $b->id,
                'member_name' => $b->member?->full_name ?? '—',
                'scheduled_at' => $b->scheduled_at->format('D, d M Y · H:i'),
                'duration_minutes' => $b->duration_minutes,
                'price' => (float) $b->price,
            ])->values();

        return response()->json(['trainer' => $payload]);
    }

    /** POST rate a trainer (members only — updates existing rating if already rated). */
    public function rateTrainer(Request $request, TrainerProfile $trainer): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->isMember() && $user->member, 403);

        $data = $request->validate([
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['nullable', 'string', 'max:1000'],
            'booking_id' => ['nullable', Rule::exists('class_bookings', 'id')->where('member_id', $user->member->id)],
        ]);

        $rating = TrainerRating::updateOrCreate(
            [
                'trainer_profile_id' => $trainer->id,
                'member_id' => $user->member->id,
            ],
            [
                'booking_id' => $data['booking_id'] ?? null,
                'rating' => $data['rating'],
                'comment' => $data['comment'] ?? null,
            ]
        );

        $trainer->recalculateRating();
        AuditLog::record('trainer.rated', TrainerRating::class, $rating->id, null, ['trainer_profile_id' => $trainer->id, 'rating' => $data['rating']]);

        $fresh = $trainer->fresh();

        return response()->json([
            'message' => 'Thanks for the feedback!',
            'rating_avg' => (float) $fresh->rating_avg,
            'rating_count' => $fresh->rating_count,
        ]);
    }

    /** GET bookings — scoped per role. */
    public function bookings(Request $request): JsonResponse
    {
        $user = $request->user();
        $isMember = $user->isMember();
        $memberId = $isMember ? $user->member?->id : null;
        abort_if($isMember && ! $memberId, 403);
        $scopedTrainer = ! $isMember && $this->trainerScoped($user);

        $bookings = ClassBooking::query()
            ->with([
                'member:id,member_number,first_name,last_name,phone',
                'gymClass:id,name,category,trainer_id',
                'gymClass.trainer:id,name',
                'trainerProfile.user:id,name',
                'trainerProfile:id,user_id',
            ])
            ->when($isMember, fn ($q) => $q->where('member_id', $memberId))
            ->when($scopedTrainer,
                fn ($q) => $q->whereHas('trainerProfile', fn ($t) => $t->where('user_id', $user->id)))
            ->when(! $isMember && ! $scopedTrainer && $request->filled('member_id'),
                fn ($q) => $q->where('member_id', $request->member_id))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->status))
            ->when($request->filled('type'), fn ($q) => $q->where('booking_type', $request->type))
            ->orderByDesc('scheduled_at')
            ->limit(200)
            ->get()
            ->map(fn (ClassBooking $b) => [
                'id' => $b->id,
                'type' => $b->booking_type,
                'member_id' => $b->member_id,
                'member_name' => $b->member?->full_name ?? '—',
                'member_number' => $b->member?->member_number,
                'title' => $b->booking_type === 'class'
                    ? ($b->gymClass?->name ?? 'Class')
                    : 'Private session — '.($b->trainerProfile?->user?->name ?? 'Trainer'),
                'trainer' => $b->booking_type === 'private'
                    ? $b->trainerProfile?->user?->name
                    : $b->gymClass?->trainer?->name,
                'trainer_profile_id' => $b->trainer_profile_id,
                'scheduled_at' => $b->scheduled_at->format('Y-m-d\TH:i'),
                'scheduled_label' => $b->scheduled_at->format('D, d M Y · H:i'),
                'duration_minutes' => $b->duration_minutes,
                'price' => (float) $b->price,
                'status' => $b->status,
                'notes' => $b->notes,
                'cancel_reason' => $b->cancel_reason,
                'is_past' => $b->scheduled_at->isPast(),
            ])
            ->values();

        $baseStats = ClassBooking::query()
            ->when($isMember, fn ($q) => $q->where('member_id', $memberId))
            ->when($scopedTrainer, fn ($q) => $q->whereHas('trainerProfile', fn ($t) => $t->where('user_id', $user->id)));

        $stats = [
            'today' => (clone $baseStats)->whereDate('scheduled_at', today())->count(),
            'this_week' => (clone $baseStats)->whereBetween('scheduled_at', [now()->startOfWeek(), now()->endOfWeek()])->count(),
            'upcoming' => (clone $baseStats)->where('scheduled_at', '>=', now())->where('status', 'booked')->count(),
            'booked' => (clone $baseStats)->where('status', 'booked')->count(),
        ];

        $memberOptions = ! $isMember
            ? Member::query()->whereIn('status', ['active', 'trial'])->orderBy('first_name')->limit(500)
                ->get(['id', 'member_number', 'first_name', 'last_name'])
                ->map(fn ($m) => ['id' => $m->id, 'name' => $m->full_name, 'member_number' => $m->member_number])
                ->values()
            : [];

        $classOptions = GymClass::query()
            ->where('is_active', true)
            ->orderBy('day_of_week')->orderBy('start_time')
            ->get(['id', 'name', 'category', 'day_of_week', 'start_time', 'duration_minutes', 'price'])
            ->map(fn ($c) => [
                'id' => $c->id,
                'name' => $c->name,
                'day_of_week' => $c->day_of_week,
                'day_name' => $c->dayName(),
                'start_time' => substr($c->start_time, 0, 5),
                'duration_minutes' => $c->duration_minutes,
                'price' => $c->price !== null ? (float) $c->price : null,
                'next_at' => $this->nextOccurrence($c)->format('Y-m-d\TH:i'),
            ])
            ->values();

        $trainerOptions = TrainerProfile::query()
            ->where('is_active', true)
            ->with('user:id,name')
            ->get()
            ->map(fn ($t) => [
                'id' => $t->id,
                'name' => $t->user?->name ?? 'Trainer',
                'hourly_rate' => (float) $t->hourly_rate,
                'session_minutes' => $t->session_minutes,
            ])
            ->values();

        return response()->json([
            'bookings' => $bookings,
            'stats' => $stats,
            'member_options' => $memberOptions,
            'class_options' => $classOptions,
            'trainer_options' => $trainerOptions,
            'currency' => GymProfile::first()?->currency ?? 'MWK',
            'can_manage' => $user->hasRole('admin', 'owner', 'manager', 'reception') || $scopedTrainer,
            'is_member' => $isMember,
        ]);
    }

    /** POST create booking (class seat or private session). */
    public function storeBooking(Request $request): JsonResponse
    {
        $user = $request->user();
        $isMember = $user->isMember();
        $canOverridePrice = $user->hasRole('admin', 'owner', 'manager', 'reception');

        $data = $request->validate([
            'booking_type' => ['required', Rule::in(['class', 'private'])],
            'member_id' => [$isMember ? 'nullable' : 'required', 'nullable', Rule::exists('members', 'id')],
            'gym_class_id' => ['nullable', 'required_if:booking_type,class', Rule::exists('gym_classes', 'id')],
            'trainer_profile_id' => ['nullable', 'required_if:booking_type,private', Rule::exists('trainer_profiles', 'id')],
            'scheduled_at' => ['required', 'date', 'after_or_equal:today'],
            'duration_minutes' => ['nullable', 'integer', 'min:15', 'max:480'],
            'price' => ['nullable', 'numeric', 'min:0', 'max:10000000'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $memberId = $isMember ? $user->member?->id : (int) $data['member_id'];
        abort_if(! $memberId, 422, 'No member profile linked to this account.');

        $scheduledAt = Carbon::parse($data['scheduled_at']);
        if ($isMember && $scheduledAt->lt(now()->subMinutes(5))) {
            return response()->json(['message' => 'Please choose a future date and time.'], 422);
        }

        if ($data['booking_type'] === 'class') {
            $class = GymClass::findOrFail($data['gym_class_id']);
            abort_unless($class->is_active, 422, 'This class is no longer active.');

            if ($scheduledAt->dayOfWeek !== $class->day_of_week) {
                return response()->json(['message' => 'This class runs on '.$class->dayName().'s. Please pick a '.$class->dayName().'.'], 422);
            }

            $dayStart = $scheduledAt->copy()->startOfDay();
            $taken = ClassBooking::where('gym_class_id', $class->id)->where('status', 'booked')
                ->whereBetween('scheduled_at', [$dayStart, $dayStart->copy()->endOfDay()])->count();
            if ($taken >= $class->capacity) {
                return response()->json(['message' => 'This class is fully booked for that date.'], 422);
            }

            $duration = $class->duration_minutes;
            $basePrice = (float) ($class->price ?? 0);
            $price = ($canOverridePrice && array_key_exists('price', $data) && $data['price'] !== null)
                ? (float) $data['price']
                : $basePrice;
            $gymClassId = $class->id;
            $trainerProfileId = null;
        } else {
            $trainer = TrainerProfile::findOrFail($data['trainer_profile_id']);
            abort_unless($trainer->is_active, 422, 'This trainer is not available.');

            $duration = (int) ($data['duration_minutes'] ?? $trainer->session_minutes);
            $basePrice = round(((float) $trainer->hourly_rate) * $duration / 60, 2);
            $price = ($canOverridePrice && array_key_exists('price', $data) && $data['price'] !== null)
                ? (float) $data['price']
                : $basePrice;

            if ($this->hasOverlap('trainer_profile_id', $trainer->id, $scheduledAt, $duration)) {
                return response()->json(['message' => 'This trainer already has a private session overlapping that time.'], 422);
            }

            $gymClassId = null;
            $trainerProfileId = $trainer->id;
        }

        if ($this->hasOverlap('member_id', $memberId, $scheduledAt, $duration)) {
            return response()->json(['message' => 'This member already has another booking overlapping that time.'], 422);
        }

        $booking = ClassBooking::create([
            'booking_type' => $data['booking_type'],
            'gym_class_id' => $gymClassId,
            'trainer_profile_id' => $trainerProfileId,
            'member_id' => $memberId,
            'scheduled_at' => $scheduledAt,
            'duration_minutes' => $duration,
            'price' => $price,
            'status' => 'booked',
            'notes' => $data['notes'] ?? null,
            'created_by' => $user->id,
        ]);

        AuditLog::record('booking.created', ClassBooking::class, $booking->id, null, $booking->only([
            'booking_type', 'gym_class_id', 'trainer_profile_id', 'member_id', 'scheduled_at', 'duration_minutes', 'price', 'status',
        ]));

        return response()->json(['message' => 'Booking confirmed.', 'booking' => ['id' => $booking->id, 'price' => (float) $booking->price]], 201);
    }

    /** PATCH booking status. */
    public function updateBookingStatus(Request $request, ClassBooking $booking): JsonResponse
    {
        $user = $request->user();
        $isMember = $user->isMember();

        if ($isMember) {
            abort_unless($booking->member_id === $user->member?->id, 403);
            $data = $request->validate([
                'status' => ['required', Rule::in(['cancelled'])],
                'cancel_reason' => ['nullable', 'string', 'max:500'],
            ]);
        } else {
            if ($this->trainerScoped($user)) {
                abort_unless($booking->trainerProfile?->user_id === $user->id, 403);
            }
            $data = $request->validate([
                'status' => ['required', Rule::in(['booked', 'attended', 'no_show', 'cancelled'])],
                'cancel_reason' => ['nullable', 'string', 'max:500'],
            ]);
        }

        $before = $booking->only(['status', 'cancel_reason']);
        $booking->update([
            'status' => $data['status'],
            'cancel_reason' => $data['status'] === 'cancelled' ? ($data['cancel_reason'] ?? null) : null,
        ]);

        AuditLog::record(
            'booking.'.$data['status'],
            ClassBooking::class,
            $booking->id,
            $before,
            $booking->only(['status', 'cancel_reason']),
            $data['cancel_reason'] ?? null,
        );

        return response()->json(['message' => 'Booking updated.', 'status' => $booking->status]);
    }

    /** GET members — light list for staff (booking picker + member browser). */
    public function members(Request $request): JsonResponse
    {
        $user = $request->user();
        $scopedTrainer = $this->trainerScoped($user);

        $members = Member::query()
            ->with(['currentMembership.ratePlan:id,name,frequency'])
            ->whereIn('status', ['active', 'trial', 'suspended', 'inactive'])
            ->when($request->filled('q'), function ($q) use ($request) {
                $term = '%'.$request->q.'%';
                $q->where(fn ($inner) => $inner
                    ->where('first_name', 'like', $term)
                    ->orWhere('last_name', 'like', $term)
                    ->orWhere('member_number', 'like', $term)
                    ->orWhere('phone', 'like', $term));
            })
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->status))
            ->when($scopedTrainer, fn ($q) => $q->where(fn ($inner) => $inner
                ->where('assigned_trainer_id', $user->id)->orWhereNull('assigned_trainer_id')))
            ->orderBy('first_name')->limit(200)
            ->get()
            ->map(fn (Member $m) => [
                'id' => $m->id,
                'member_number' => $m->member_number,
                'name' => $m->full_name,
                'phone' => $m->phone,
                'email' => $m->email,
                'avatar_url' => $m->avatar_url,
                'status' => $m->status,
                'plan' => $m->currentMembership?->ratePlan?->name,
                'membership_status' => $m->currentMembership?->status,
                'membership_ends' => $m->currentMembership?->ends_on?->toDateString(),
            ])->values();

        $stats = [
            'total' => Member::count(),
            'active' => Member::where('status', 'active')->count(),
            'trial' => Member::where('status', 'trial')->count(),
            'active_subscriptions' => Membership::where('status', 'active')->where(fn ($q) => $q->whereNull('ends_on')->orWhereDate('ends_on', '>=', today()))->count(),
        ];

        return response()->json([
            'members' => $members,
            'stats' => $stats,
            'currency' => GymProfile::first()?->currency ?? 'MWK',
        ]);
    }

    /** GET plans — membership plans catalog. */
    public function plans(): JsonResponse
    {
        $plans = RatePlan::query()
            ->withCount(['memberships as active_count' => fn ($q) => $q->where('status', 'active')])
            ->orderByDesc('is_active')
            ->orderBy('amount')
            ->get()
            ->map(fn (RatePlan $p) => [
                'id' => $p->id,
                'name' => $p->name,
                'description' => $p->description,
                'amount' => (float) $p->amount,
                'frequency' => $p->frequency,
                'duration_days' => $p->duration_days,
                'is_active' => (bool) $p->is_active,
                'active_count' => $p->active_count,
            ])->values();

        return response()->json([
            'plans' => $plans,
            'currency' => GymProfile::first()?->currency ?? 'MWK',
        ]);
    }

    /** GET subscriptions — subscribed members only. */
    public function subscriptions(Request $request): JsonResponse
    {
        $subs = Membership::query()
            ->with(['member:id,member_number,first_name,last_name,phone', 'ratePlan:id,name,frequency'])
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->status))
            ->when($request->filled('q'), fn ($q) => $q->whereHas('member', fn ($m) => $m
                ->where('first_name', 'like', '%'.$request->q.'%')
                ->orWhere('last_name', 'like', '%'.$request->q.'%')
                ->orWhere('member_number', 'like', '%'.$request->q.'%')))
            ->orderByDesc('starts_on')
            ->limit(200)
            ->get()
            ->map(fn (Membership $ms) => [
                'id' => $ms->id,
                'member_id' => $ms->member_id,
                'member_name' => $ms->member?->full_name ?? '—',
                'member_number' => $ms->member?->member_number,
                'plan' => $ms->ratePlan?->name,
                'frequency' => $ms->frequency ?? $ms->ratePlan?->frequency,
                'agreed_rate' => (float) $ms->agreed_rate,
                'status' => $ms->status,
                'starts_on' => $ms->starts_on?->toDateString(),
                'ends_on' => $ms->ends_on?->toDateString(),
                'days_left' => $ms->ends_on
                    ? (int) floor((strtotime($ms->ends_on->toDateString()) - strtotime(today()->toDateString())) / 86400)
                    : null,
            ])->values();

        return response()->json([
            'subscriptions' => $subs,
            'currency' => GymProfile::first()?->currency ?? 'MWK',
            'stats' => [
                'total' => Membership::count(),
                'active' => Membership::where('status', 'active')->count(),
                'expiring_soon' => Membership::where('status', 'active')->whereBetween('ends_on', [today(), today()->addDays(14)])->count(),
                'expired' => Membership::where('status', 'expired')->count(),
            ],
        ]);
    }

    /** GET staff users — directory with stats & filters. */
    public function staff(Request $request): JsonResponse
    {
        $query = User::query()->where('role', '!=', 'member')
            ->when($request->filled('q'), fn ($q) => $q->where(fn ($w) => $w
                ->where('name', 'like', '%'.$request->q.'%')
                ->orWhere('email', 'like', '%'.$request->q.'%')
                ->orWhere('phone', 'like', '%'.$request->q.'%')))
            ->when($request->filled('role'), fn ($q) => $q->where(fn ($w) => $w
                ->where('role', $request->role)
                ->orWhereJsonContains('extra_roles', $request->role)))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->status))
            ->orderBy('name');

        $staff = $query->limit(200)->get()
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'phone' => $u->phone,
                'role' => $u->role,
                'extra_roles' => $u->extra_roles ?? [],
                'roles' => $u->allRoles(),
                'avatar_url' => $u->avatar_url,
                'status' => $u->status,
                'must_change_password' => (bool) $u->must_change_password,
                'last_login_at' => $u->last_login_at?->toDateTimeString(),
            ])->values();

        $all = User::where('role', '!=', 'member')->get(['status', 'last_login_at']);

        return response()->json([
            'staff' => $staff,
            'roles' => self::STAFF_ROLES,
            'stats' => [
                'total' => $all->count(),
                'active' => $all->where('status', 'active')->count(),
                'suspended' => $all->where('status', 'suspended')->count(),
                'logged_in_7d' => $all->filter(fn ($u) => $u->last_login_at && $u->last_login_at->gte(now()->subDays(7)))->count(),
            ],
        ]);
    }

    /** POST create staff user (admin/owner/manager). */
    public function storeStaff(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', Rule::unique('users', 'email')],
            'phone' => ['nullable', 'string', 'max:32'],
            'role' => ['required', Rule::in(self::STAFF_ROLES)],
            'extra_roles' => ['nullable', 'array'],
            'extra_roles.*' => ['string', Rule::in(self::STAFF_ROLES), 'distinct'],
            'status' => ['nullable', Rule::in(['active', 'suspended', 'inactive'])],
            'password' => ['required', 'string', 'min:8'],
        ]);

        $extras = array_values(array_unique(array_filter($data['extra_roles'] ?? [], fn ($r) => $r !== $data['role'])));
        $staff = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'phone' => $data['phone'] ?? null,
            'role' => $data['role'],
            'extra_roles' => $extras ?: null,
            'status' => $data['status'] ?? 'active',
            'must_change_password' => true,
            'email_verified_at' => now(),
            'password' => $data['password'],
        ]);

        AuditLog::record('staff.created', User::class, $staff->id, null, $staff->only(['name', 'email', 'role', 'extra_roles', 'status']));

        return response()->json(['message' => 'Staff account created.', 'id' => $staff->id], 201);
    }

    /** PUT update staff user (admin/owner/manager). */
    public function updateStaff(Request $request, User $staff): JsonResponse
    {
        abort_if($staff->isMember(), 404);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', Rule::unique('users', 'email')->ignore($staff->id)],
            'phone' => ['nullable', 'string', 'max:32'],
            'role' => ['required', Rule::in(self::STAFF_ROLES)],
            'extra_roles' => ['nullable', 'array'],
            'extra_roles.*' => ['string', Rule::in(self::STAFF_ROLES), 'distinct'],
            'status' => ['required', Rule::in(['active', 'suspended', 'inactive'])],
            'password' => ['nullable', 'string', 'min:8'],
        ]);

        $extras = array_values(array_unique(array_filter($data['extra_roles'] ?? [], fn ($r) => $r !== $data['role'])));
        $wasOwner = $staff->hasRole('owner');
        $willBeOwner = $data['role'] === 'owner' || in_array('owner', $extras, true);
        if ($wasOwner && ($data['status'] !== 'active' || ! $willBeOwner) && ! $this->hasAnotherActiveOwner($staff->id)) {
            return response()->json(['message' => 'Cannot demote or deactivate the last active owner account.'], 422);
        }

        $before = $staff->only(['name', 'email', 'role', 'extra_roles', 'status']);
        $staff->update([
            'name' => $data['name'],
            'email' => $data['email'],
            'phone' => $data['phone'] ?? null,
            'role' => $data['role'],
            'extra_roles' => $extras ?: null,
            'status' => $data['status'],
        ]);
        if (! empty($data['password'])) {
            $staff->update(['password' => $data['password']]);
        }
        if ($data['status'] !== 'active') {
            $staff->tokens()->delete();
        }

        AuditLog::record('staff.updated', User::class, $staff->id, $before, $staff->fresh()->only(['name', 'email', 'role', 'extra_roles', 'status']));

        return response()->json(['message' => 'Staff account updated.']);
    }

    /** DELETE staff user (admin/owner/manager). */
    public function destroyStaff(Request $request, User $staff): JsonResponse
    {
        abort_if($staff->isMember(), 404);
        if ($staff->id === $request->user()->id) {
            return response()->json(['message' => 'You cannot delete your own account.'], 422);
        }
        if ($staff->hasRole('owner') && ! $this->hasAnotherActiveOwner($staff->id)) {
            return response()->json(['message' => 'Cannot delete the last active owner account.'], 422);
        }

        AuditLog::record('staff.deleted', User::class, $staff->id, $staff->only(['name', 'email', 'role', 'extra_roles', 'status']));
        $staff->tokens()->delete();
        $staff->delete();

        return response()->json(['message' => 'Staff account deleted.']);
    }

    /** GET activity logs — recent audit events + summary stats. */
    public function logs(Request $request): JsonResponse
    {
        $logs = AuditLog::query()
            ->with('user:id,name,role')
            ->when($request->filled('q'), fn ($q) => $q->where(fn ($w) => $w
                ->where('action', 'like', '%'.$request->q.'%')
                ->orWhere('entity_type', 'like', '%'.$request->q.'%')
                ->orWhereHas('user', fn ($u) => $u->where('name', 'like', '%'.$request->q.'%'))))
            ->when($request->filled('user_id'), fn ($q) => $q->where('user_id', $request->user_id))
            ->when($request->filled('action'), fn ($q) => $q->where('action', 'like', $request->action.'%'))
            ->latest()->limit(100)->get()
            ->map(fn ($l) => [
                'id' => $l->id,
                'action' => $l->action,
                'entity_type' => $l->entity_type ? class_basename($l->entity_type) : null,
                'entity_id' => $l->entity_id,
                'user' => $l->user?->name ?? 'System',
                'user_role' => $l->user?->role,
                'reason' => $l->reason,
                'created_at' => $l->created_at->format('Y-m-d H:i'),
            ])->values();

        $dailyCounts = AuditLog::query()
            ->where('created_at', '>=', today()->subDays(6)->startOfDay())
            ->selectRaw('DATE(created_at) as day, COUNT(*) as count')
            ->groupBy('day')
            ->pluck('count', 'day');

        $series = collect(range(6, 0))->map(function ($i) use ($dailyCounts) {
            $d = today()->subDays($i);

            return ['label' => $d->format('D'), 'value' => (int) ($dailyCounts[$d->toDateString()] ?? 0)];
        })->values();

        return response()->json([
            'logs' => $logs,
            'stats' => [
                'total' => AuditLog::count(),
                'today' => AuditLog::whereDate('created_at', today())->count(),
                'this_week' => AuditLog::where('created_at', '>=', now()->startOfWeek())->count(),
                'unique_actors' => AuditLog::where('created_at', '>=', now()->subDays(30))->whereNotNull('user_id')->distinct('user_id')->count('user_id'),
            ],
            'series' => $series,
        ]);
    }

    /** GET gym info / settings + app version for mobile Settings & About. */
    public function gymInfo(Request $request): JsonResponse
    {
        $gym = GymProfile::current();

        return response()->json([
            'gym' => $gym->only([
                'name', 'owner_name', 'email', 'phone', 'whatsapp_number',
                'address', 'city', 'country', 'timezone', 'currency',
                'invoice_prefix', 'receipt_prefix', 'member_prefix', 'billing_cutoff_day',
            ]),
            'app' => [
                'name' => config('app.name', 'Thanzi Gym'),
                'version' => '1.0.0',
                'environment' => app()->environment(),
            ],
            'can_edit' => $request->user()->canManageSettings(),
        ]);
    }

    /** PUT update gym settings (admin/owner only). */
    public function updateGymInfo(Request $request): JsonResponse
    {
        abort_unless($request->user()->canManageSettings(), 403);
        $gym = GymProfile::current();
        $before = $gym->toArray();

        $data = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'owner_name' => ['nullable', 'string', 'max:160'],
            'email' => ['nullable', 'email'],
            'phone' => ['nullable', 'string', 'max:32'],
            'whatsapp_number' => ['nullable', 'string', 'max:32'],
            'address' => ['nullable', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:120'],
            'country' => ['nullable', 'string', 'max:120'],
            'timezone' => ['required', 'string', 'max:64'],
            'currency' => ['required', 'string', 'max:8'],
            'invoice_prefix' => ['required', 'string', 'max:12'],
            'receipt_prefix' => ['required', 'string', 'max:12'],
            'member_prefix' => ['required', 'string', 'max:12'],
            'billing_cutoff_day' => ['required', 'integer', 'min:1', 'max:28'],
        ]);

        $gym->update($data);
        AuditLog::record('gym.updated', GymProfile::class, $gym->id, $before, $gym->fresh()->toArray());

        return response()->json(['message' => 'Gym settings saved.', 'gym' => $gym->fresh()]);
    }

    private function trainerPayload(TrainerProfile $t, ?int $memberId): array
    {
        $t->loadMissing('user:id,name,status');

        return [
            'id' => $t->id,
            'name' => $t->user?->name ?? 'Trainer',
            'avatar_url' => $t->avatar_path ? Storage::disk('public')->url($t->avatar_path) : $t->user?->avatar_url,
            'headline' => $t->headline,
            'specialties' => $t->specialties ?? [],
            'hourly_rate' => (float) $t->hourly_rate,
            'session_minutes' => $t->session_minutes,
            'rating_avg' => (float) $t->rating_avg,
            'rating_count' => $t->rating_count,
            'upcoming_sessions' => $t->upcoming_sessions ?? 0,
            'my_rating' => $memberId
                ? TrainerRating::where('trainer_profile_id', $t->id)->where('member_id', $memberId)->value('rating')
                : null,
        ];
    }

    private function nextOccurrence(GymClass $c): Carbon
    {
        $daysAhead = ($c->day_of_week - (int) now()->dayOfWeek + 7) % 7;
        $next = Carbon::parse(now()->addDays($daysAhead)->toDateString().' '.substr($c->start_time, 0, 5));
        if ($next->isPast()) {
            $next->addWeek();
        }

        return $next;
    }

    private function hasOverlap(string $column, int $ownerId, Carbon $start, int $durationMinutes): bool
    {
        $end = $start->copy()->addMinutes($durationMinutes);

        return ClassBooking::query()
            ->where($column, $ownerId)
            ->where('status', 'booked')
            ->where('scheduled_at', '<', $end)
            ->where('scheduled_at', '>', $start->copy()->subHours(8))
            ->get(['id', 'scheduled_at', 'duration_minutes'])
            ->contains(function (ClassBooking $existing) use ($start, $end) {
                $existingStart = $existing->scheduled_at;
                $existingEnd = $existingStart->copy()->addMinutes($existing->duration_minutes);

                return $existingStart->lt($end) && $existingEnd->gt($start);
            });
    }

    private function hasAnotherActiveOwner(int $excludeId): bool
    {
        return User::query()
            ->where('status', 'active')
            ->where('id', '!=', $excludeId)
            ->where(fn ($q) => $q->where('role', 'owner')->orWhereJsonContains('extra_roles', 'owner'))
            ->exists();
    }

    private function trainerScoped($user): bool
    {
        return $user->isTrainer() && ! $user->hasRole('admin', 'owner', 'manager', 'reception');
    }
}
