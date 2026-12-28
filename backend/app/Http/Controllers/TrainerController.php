<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\GymProfile;
use App\Models\Member;
use App\Models\TrainerProfile;
use App\Models\TrainerRating;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class TrainerController extends Controller
{
    /** Trainer directory: profiles, ratings, private-session pricing. */
    public function index(Request $request): Response
    {
        $user = $request->user();
        $memberId = $user->isMember() ? $user->member?->id : null;

        $profiles = TrainerProfile::query()
            ->with(['user:id,name,email,status'])
            ->withCount([
                'bookings as upcoming_sessions' => fn ($q) => $q
                    ->where('scheduled_at', '>=', now())
                    ->where('status', 'booked'),
            ])
            ->when($request->filled('q'), fn ($q) => $q->whereHas('user', fn ($u) => $u->where('name', 'like', '%'.$request->q.'%')))
            ->when($request->filled('specialty'), fn ($q) => $q->whereJsonContains('specialties', $request->specialty))
            ->orderByDesc('rating_avg')
            ->orderBy('user_id')
            ->get()
            ->map(fn (TrainerProfile $p) => [
                'id' => $p->id,
                'user_id' => $p->user_id,
                'name' => $p->user?->name ?? 'Trainer',
                'email' => $p->user?->email,
                'avatar_url' => $p->avatar_path ? Storage::disk('public')->url($p->avatar_path) : $p->user?->avatar_url,
                'headline' => $p->headline,
                'specialties' => $p->specialties ?? [],
                'hourly_rate' => (float) $p->hourly_rate,
                'session_minutes' => $p->session_minutes,
                'rating_avg' => (float) $p->rating_avg,
                'rating_count' => $p->rating_count,
                'is_active' => $p->is_active,
                'upcoming_sessions' => $p->upcoming_sessions,
                'my_rating' => $memberId
                    ? TrainerRating::where('trainer_profile_id', $p->id)->where('member_id', $memberId)->value('rating')
                    : null,
            ])
            ->values();

        $allSpecialties = TrainerProfile::query()
            ->whereNotNull('specialties')
            ->pluck('specialties')
            ->flatten()
            ->unique()
            ->sort()
            ->values();

        $trainerUsers = $user->hasRole('admin', 'owner', 'manager')
            ? User::query()
                ->where('status', 'active')
                ->where(fn ($q) => $q->where('role', 'trainer')->orWhereJsonContains('extra_roles', 'trainer'))
                ->whereDoesntHave('trainerProfile')
                ->orderBy('name')
                ->get(['id', 'name', 'email'])
                ->map(fn ($u) => ['id' => $u->id, 'name' => $u->name, 'email' => $u->email])
                ->values()
            : collect();

        return Inertia::render('Trainers/Index', [
            'trainers' => $profiles,
            'trainerUsers' => $trainerUsers,
            'specialties' => $allSpecialties,
            'filters' => $request->only(['q', 'specialty']),
            'canManage' => $user->hasRole('admin', 'owner', 'manager'),
            'canBook' => $user->hasRole('admin', 'owner', 'manager', 'reception', 'trainer', 'member'),
            'isMember' => $user->isMember(),
            'memberOptions' => ! $user->isMember()
                ? Member::query()->whereIn('status', ['active', 'trial'])->orderBy('first_name')->limit(500)
                    ->get(['id', 'member_number', 'first_name', 'last_name'])
                    ->map(fn ($m) => ['id' => $m->id, 'name' => $m->full_name, 'member_number' => $m->member_number])
                    ->values()
                : [],
            'currency' => GymProfile::first()?->currency ?? 'MWK',
        ]);
    }

    /** Trainer profile detail: bio, stats, reviews, upcoming sessions. */
    public function show(Request $request, TrainerProfile $trainer): Response
    {
        $user = $request->user();
        abort_unless($trainer->is_active || $user->hasRole('admin', 'owner', 'manager'), 404);

        $memberId = $user->isMember() ? $user->member?->id : null;

        $trainer->load(['user:id,name,email,status']);

        $upcoming = $trainer->bookings()
            ->with('member:id,first_name,last_name,member_number')
            ->where('scheduled_at', '>=', now())
            ->where('status', 'booked')
            ->orderBy('scheduled_at')
            ->limit(10)
            ->get()
            ->map(fn ($b) => [
                'id' => $b->id,
                'member_name' => $b->member?->full_name ?? '—',
                'member_number' => $b->member?->member_number,
                'scheduled_at' => $b->scheduled_at->format('D, d M Y · H:i'),
                'duration_minutes' => $b->duration_minutes,
                'price' => (float) $b->price,
            ]);

        $reviews = $trainer->ratings()
            ->with('member:id,first_name,last_name')
            ->latest()
            ->limit(20)
            ->get()
            ->map(fn ($r) => [
                'id' => $r->id,
                'member_name' => $r->member?->full_name ?? 'Member',
                'rating' => $r->rating,
                'comment' => $r->comment,
                'created_at' => $r->created_at->format('d M Y'),
                'mine' => $memberId && $r->member_id === $memberId,
            ]);

        $ratingBreakdown = $trainer->ratings()
            ->selectRaw('rating, COUNT(*) as count')
            ->groupBy('rating')
            ->pluck('count', 'rating');

        $myReview = $memberId
            ? TrainerRating::where('trainer_profile_id', $trainer->id)->where('member_id', $memberId)->first()
            : null;

        return Inertia::render('Trainers/Show', [
            'trainer' => [
                'id' => $trainer->id,
                'user_id' => $trainer->user_id,
                'name' => $trainer->user?->name ?? 'Trainer',
                'email' => $trainer->user?->email,
                'avatar_url' => $trainer->avatar_path ? Storage::disk('public')->url($trainer->avatar_path) : $trainer->user?->avatar_url,
                'headline' => $trainer->headline,
                'bio' => $trainer->bio,
                'specialties' => $trainer->specialties ?? [],
                'hourly_rate' => (float) $trainer->hourly_rate,
                'session_minutes' => $trainer->session_minutes,
                'rating_avg' => (float) $trainer->rating_avg,
                'rating_count' => $trainer->rating_count,
                'is_active' => $trainer->is_active,
            ],
            'upcoming' => $upcoming,
            'reviews' => $reviews,
            'ratingBreakdown' => $ratingBreakdown,
            'myRating' => $myReview?->rating,
            'myComment' => $myReview?->comment ?? '',
            'canManage' => $user->hasRole('admin', 'owner', 'manager'),
            'canBook' => $user->hasRole('admin', 'owner', 'manager', 'reception', 'trainer', 'member'),
            'canRate' => (bool) $memberId,
            'isMember' => $user->isMember(),
            'memberOptions' => ! $user->isMember()
                ? Member::query()->whereIn('status', ['active', 'trial'])->orderBy('first_name')->limit(500)
                    ->get(['id', 'member_number', 'first_name', 'last_name'])
                    ->map(fn ($m) => ['id' => $m->id, 'name' => $m->full_name, 'member_number' => $m->member_number])
                    ->values()
                : [],
            'currency' => GymProfile::first()?->currency ?? 'MWK',
        ]);
    }

    /** Update a trainer profile. */
    public function update(Request $request, TrainerProfile $trainer): RedirectResponse
    {
        $this->authorizeManagement($request);

        $before = $trainer->only(['headline', 'bio', 'specialties', 'hourly_rate', 'session_minutes', 'is_active']);
        $data = $request->validate([
            'headline' => ['nullable', 'string', 'max:120'],
            'bio' => ['nullable', 'string', 'max:2000'],
            'specialties' => ['nullable', 'array', 'max:12'],
            'specialties.*' => ['string', 'max:40'],
            'hourly_rate' => ['required', 'numeric', 'min:0', 'max:10000000'],
            'session_minutes' => ['required', 'integer', 'min:15', 'max:480'],
            'is_active' => ['boolean'],
            'avatar' => ['nullable', 'image', 'max:4096'],
        ]);

        if ($request->hasFile('avatar')) {
            if ($trainer->avatar_path) {
                Storage::disk('public')->delete($trainer->avatar_path);
            }
            $data['avatar_path'] = $request->file('avatar')->store('trainers', 'public');
        }
        unset($data['avatar']);

        $trainer->update($data);
        AuditLog::record('trainer.updated', TrainerProfile::class, $trainer->id, $before, $trainer->fresh()->only(array_keys($before)));

        return back()->with('success', 'Trainer profile updated.');
    }

    /** Attach a profile to a trainer user who doesn't have one yet. */
    public function store(Request $request): RedirectResponse
    {
        $this->authorizeManagement($request);

        $data = $request->validate([
            'user_id' => [
                'required',
                Rule::exists('users', 'id'),
                function (string $attribute, mixed $value, \Closure $fail) {
                    if ($value && ! User::find($value)?->isTrainer()) {
                        $fail('The selected user does not have the trainer role.');
                    }
                },
            ],
            'headline' => ['nullable', 'string', 'max:120'],
            'bio' => ['nullable', 'string', 'max:2000'],
            'specialties' => ['nullable', 'array', 'max:12'],
            'specialties.*' => ['string', 'max:40'],
            'hourly_rate' => ['required', 'numeric', 'min:0', 'max:10000000'],
            'session_minutes' => ['required', 'integer', 'min:15', 'max:480'],
            'avatar' => ['nullable', 'image', 'max:4096'],
        ]);

        $avatarPath = $request->hasFile('avatar')
            ? $request->file('avatar')->store('trainers', 'public')
            : null;

        $profile = TrainerProfile::updateOrCreate(
            ['user_id' => $data['user_id']],
            [
                'headline' => $data['headline'] ?? null,
                'bio' => $data['bio'] ?? null,
                'specialties' => $data['specialties'] ?? [],
                'hourly_rate' => $data['hourly_rate'],
                'session_minutes' => $data['session_minutes'],
                'avatar_path' => $avatarPath ?? TrainerProfile::where('user_id', $data['user_id'])->value('avatar_path'),
                'is_active' => true,
            ]
        );

        AuditLog::record('trainer.created', TrainerProfile::class, $profile->id, null, $profile->only(['user_id', 'headline', 'hourly_rate', 'session_minutes']));

        return back()->with('success', 'Trainer profile created.');
    }

    /** Member rates a trainer (one active review per member per trainer; updates existing). */
    public function rate(Request $request, TrainerProfile $trainer): RedirectResponse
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

        return back()->with('success', 'Thanks for the feedback!');
    }

    private function authorizeManagement(Request $request): void
    {
        abort_unless($request->user()->hasRole('admin', 'owner', 'manager'), 403);
    }
}
