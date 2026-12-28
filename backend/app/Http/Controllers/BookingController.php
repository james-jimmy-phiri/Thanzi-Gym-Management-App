<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\ClassBooking;
use App\Models\GymClass;
use App\Models\GymProfile;
use App\Models\Member;
use App\Models\TrainerProfile;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class BookingController extends Controller
{
    /** Appointments & bookings: classes + private trainer sessions. */
    public function index(Request $request): Response
    {
        $user = $request->user();
        $isMember = $user->isMember();
        $memberId = $isMember ? $user->member?->id : null;

        abort_if($isMember && ! $memberId, 403);

        $scopedTrainer = ! $isMember && $user->isTrainer() && ! $user->hasRole('admin', 'owner', 'manager', 'reception');

        $bookings = ClassBooking::query()
            ->with([
                'member:id,member_number,first_name,last_name,phone',
                'gymClass:id,name,category,start_time,duration_minutes,trainer_id',
                'gymClass.trainer:id,name',
                'trainerProfile.user:id,name',
                'trainerProfile:id,user_id,hourly_rate,session_minutes',
                'creator:id,name',
            ])
            ->when($isMember, fn ($q) => $q->where('member_id', $memberId))
            ->when($scopedTrainer, fn ($q) => $q->whereHas('trainerProfile', fn ($t) => $t->where('user_id', $user->id)))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->status))
            ->when($request->filled('type'), fn ($q) => $q->where('booking_type', $request->type))
            ->when($request->filled('trainer_id'), fn ($q) => $q->where('trainer_profile_id', (int) $request->trainer_id))
            ->when($request->filled('from'), fn ($q) => $q->where('scheduled_at', '>=', $request->from.' 00:00:00'))
            ->when($request->filled('to'), fn ($q) => $q->where('scheduled_at', '<=', $request->to.' 23:59:59'))
            ->when($request->filled('q'), fn ($q) => $q->whereHas('member', fn ($m) => $m
                ->where('first_name', 'like', '%'.$request->q.'%')
                ->orWhere('last_name', 'like', '%'.$request->q.'%')
                ->orWhere('member_number', 'like', '%'.$request->q.'%')))
            ->orderByDesc('scheduled_at')
            ->limit(300)
            ->get()
            ->map(fn (ClassBooking $b) => [
                'id' => $b->id,
                'type' => $b->booking_type,
                'member_name' => $b->member?->full_name ?? '—',
                'member_number' => $b->member?->member_number,
                'member_phone' => $b->member?->phone,
                'title' => $b->booking_type === 'class'
                    ? ($b->gymClass?->name ?? 'Class')
                    : 'Private session — '.($b->trainerProfile?->user?->name ?? 'Trainer'),
                'category' => $b->gymClass?->category,
                'trainer' => $b->booking_type === 'private' ? $b->trainerProfile?->user?->name : ($b->gymClass?->trainer?->name ?? null),
                'scheduled_at' => $b->scheduled_at->format('Y-m-d\TH:i'),
                'scheduled_label' => $b->scheduled_at->format('D, d M Y · H:i'),
                'duration_minutes' => $b->duration_minutes,
                'price' => (float) $b->price,
                'status' => $b->status,
                'notes' => $b->notes,
                'cancel_reason' => $b->cancel_reason,
                'created_by' => $b->creator?->name,
                'is_past' => $b->scheduled_at->isPast(),
            ])
            ->values();

        $stats = $this->bookingStats($isMember ? $memberId : null, $user);

        $filterMembers = $isMember ? collect() : Member::query()
            ->whereIn('status', ['active', 'trial'])
            ->orderBy('first_name')
            ->limit(500)
            ->get(['id', 'member_number', 'first_name', 'last_name'])
            ->map(fn ($m) => ['id' => $m->id, 'name' => $m->full_name, 'member_number' => $m->member_number]);

        $classOptions = GymClass::query()
            ->where('is_active', true)
            ->orderBy('day_of_week')->orderBy('start_time')
            ->get(['id', 'name', 'category', 'day_of_week', 'start_time', 'duration_minutes', 'capacity', 'price'])
            ->map(fn ($c) => [
                'id' => $c->id,
                'name' => $c->name,
                'category' => $c->category,
                'day_of_week' => $c->day_of_week,
                'start_time' => substr($c->start_time, 0, 5),
                'duration_minutes' => $c->duration_minutes,
                'capacity' => $c->capacity,
                'price' => $c->price !== null ? (float) $c->price : null,
            ]);

        $trainerOptions = TrainerProfile::query()
            ->where('is_active', true)
            ->with('user:id,name')
            ->get()
            ->map(fn ($t) => [
                'id' => $t->id,
                'name' => $t->user?->name ?? 'Trainer',
                'hourly_rate' => (float) $t->hourly_rate,
                'session_minutes' => $t->session_minutes,
            ]);

        return Inertia::render('Bookings/Index', [
            'bookings' => $bookings,
            'stats' => $stats,
            'filters' => $request->only(['status', 'type', 'trainer_id', 'from', 'to', 'q']),
            'memberOptions' => $filterMembers,
            'classOptions' => $classOptions,
            'trainerOptions' => $trainerOptions,
            'statuses' => ['booked', 'attended', 'cancelled', 'no_show'],
            'canManage' => $user->hasRole('admin', 'owner', 'manager', 'reception') || $scopedTrainer,
            'canBook' => $user->hasRole('admin', 'owner', 'manager', 'reception', 'trainer', 'member'),
            'isMember' => $isMember,
            'currency' => GymProfile::first()?->currency ?? 'MWK',
        ]);
    }

    /** Create a booking: group class seat or private trainer session. */
    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();
        $isMember = $user->isMember();
        $canOverridePrice = $user->hasRole('admin', 'owner', 'manager', 'reception');

        $data = $request->validate([
            'booking_type' => ['required', Rule::in(['class', 'private'])],
            'member_id' => [
                $isMember ? 'nullable' : 'required',
                'nullable', Rule::exists('members', 'id'),
            ],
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
            return back()->withErrors(['scheduled_at' => 'Please choose a future date and time.']);
        }

        if ($data['booking_type'] === 'class') {
            $class = GymClass::findOrFail($data['gym_class_id']);
            abort_unless($class->is_active, 422, 'This class is no longer active.');

            if ($scheduledAt->dayOfWeek !== $class->day_of_week) {
                return back()->withErrors(['scheduled_at' => 'This class runs on '.$class->dayName().'s. Please pick a '.$class->dayName().'.']);
            }

            $duration = $class->duration_minutes;
            $basePrice = (float) ($class->price ?? 0);
            $price = ($canOverridePrice && array_key_exists('price', $data) && $data['price'] !== null)
                ? (float) $data['price']
                : $basePrice;

            // Enforce capacity for the chosen occurrence.
            $occurrenceStart = $scheduledAt->copy()->startOfDay();
            $taken = ClassBooking::where('gym_class_id', $class->id)
                ->where('status', 'booked')
                ->whereBetween('scheduled_at', [$occurrenceStart, $occurrenceStart->copy()->endOfDay()])
                ->count();
            if ($taken >= $class->capacity) {
                return back()->withErrors(['gym_class_id' => 'This class is fully booked for that date.']);
            }

            $gymClassId = $class->id;
            $trainerProfileId = null;
        } else {
            $trainer = TrainerProfile::with('user')->findOrFail($data['trainer_profile_id']);
            abort_unless($trainer->is_active, 422, 'This trainer is not available.');

            $duration = (int) ($data['duration_minutes'] ?? $trainer->session_minutes);
            // Always compute price server-side for members (prevent price tampering).
            $basePrice = round(((float) $trainer->hourly_rate) * $duration / 60, 2);
            $price = ($canOverridePrice && array_key_exists('price', $data) && $data['price'] !== null)
                ? (float) $data['price']
                : $basePrice;

            // Prevent double-booking the trainer across overlapping private sessions.
            if ($this->hasOverlap('trainer_profile_id', $trainer->id, $scheduledAt, $duration)) {
                return back()->withErrors(['scheduled_at' => 'This trainer already has a private session overlapping that time.']);
            }

            $gymClassId = null;
            $trainerProfileId = $trainer->id;
        }

        // Prevent double-booking the same member across overlapping sessions.
        if ($this->hasOverlap('member_id', $memberId, $scheduledAt, $duration)) {
            return back()->withErrors(['scheduled_at' => 'This member already has another booking overlapping that time.']);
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

        return back()->with('success', 'Booking confirmed.');
    }

    /** Update booking status: attended / no_show / cancelled / rebook. */
    public function updateStatus(Request $request, ClassBooking $booking): RedirectResponse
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
            $scopedTrainer = $user->isTrainer() && ! $user->hasRole('admin', 'owner', 'manager', 'reception');
            if ($scopedTrainer) {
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

        return back()->with('success', 'Booking updated.');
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

    private function bookingStats(?int $memberId, User $user): array
    {
        $base = ClassBooking::query()
            ->when($memberId, fn ($q) => $q->where('member_id', $memberId))
            ->when(! $memberId && $user->isTrainer() && ! $user->hasRole('admin', 'owner', 'manager', 'reception'),
                fn ($q) => $q->whereHas('trainerProfile', fn ($t) => $t->where('user_id', $user->id)));

        $today = (clone $base)->whereDate('scheduled_at', today());
        $week = (clone $base)->whereBetween('scheduled_at', [now()->startOfWeek(), now()->endOfWeek()]);
        $upcoming = (clone $base)->where('scheduled_at', '>=', now())->where('status', 'booked');

        return [
            'today' => (clone $today)->count(),
            'today_attended' => (clone $today)->where('status', 'attended')->count(),
            'this_week' => (clone $week)->count(),
            'upcoming' => (clone $upcoming)->count(),
            'booked' => (clone $base)->where('status', 'booked')->count(),
            'revenue' => (float) (clone $base)->where('status', '!=', 'cancelled')->sum('price'),
        ];
    }
}
