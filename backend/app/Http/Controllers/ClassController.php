<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\ClassBooking;
use App\Models\GymClass;
use App\Models\GymProfile;
use App\Models\Member;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class ClassController extends Controller
{
    /** Weekly class schedule, filterable by category/day/search. */
    public function index(Request $request): Response
    {
        return $this->renderSchedule($request, null);
    }

    /** Aerobics schedule — same grid, locked to the aerobics category. */
    public function aerobics(Request $request): Response
    {
        return $this->renderSchedule($request, 'aerobics');
    }

    private function renderSchedule(Request $request, ?string $lockedCategory): Response
    {
        $user = $request->user();
        $category = $lockedCategory ?? $request->input('category');

        $classModels = GymClass::query()
            ->with([
                'trainer:id,name',
                'trainer.trainerProfile:id,user_id',
                'bookings' => fn ($q) => $q->where('status', 'booked')->where('scheduled_at', '>=', now()->startOfDay()),
            ])
            ->when($lockedCategory, fn ($q) => $q->where('category', $lockedCategory))
            ->when(! $lockedCategory && $category, fn ($q) => $q->where('category', $category))
            ->when($request->filled('day'), fn ($q) => $q->where('day_of_week', (int) $request->day))
            ->when($request->filled('q'), fn ($q) => $q->where(fn ($w) => $w
                ->where('name', 'like', '%'.$request->q.'%')
                ->orWhere('description', 'like', '%'.$request->q.'%')))
            ->orderBy('day_of_week')
            ->orderBy('start_time')
            ->get();

        $nextDates = [];
        $classes = $classModels->map(function (GymClass $c) use (&$nextDates) {
            $next = $this->nextOccurrence($c);
            $nextDates[$c->id] = $next->format('Y-m-d\TH:i');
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
                'total_upcoming_bookings' => $c->bookings->count(),
                'price' => $c->price !== null ? (float) $c->price : null,
                'is_active' => $c->is_active,
            ];
        })->values();

        $categories = collect(GymClass::CATEGORIES)
            ->map(fn ($label, $key) => ['key' => $key, 'label' => $label])
            ->values();

        $trainerOptions = User::query()
            ->where('status', 'active')
            ->where(fn ($q) => $q->where('role', 'trainer')->orWhereJsonContains('extra_roles', 'trainer'))
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn ($u) => ['id' => $u->id, 'name' => $u->name])
            ->values();

        $page = $lockedCategory ? 'Classes/Aerobics' : 'Classes/Index';

        return Inertia::render($page, [
            'classes' => $classes,
            'nextDates' => $nextDates,
            'categories' => $categories,
            'trainerOptions' => $trainerOptions,
            'filters' => $request->only(['category', 'day', 'q']),
            'lockedCategory' => $lockedCategory,
            'canManage' => $user->hasRole('admin', 'owner', 'manager'),
            'canBook' => $user->hasRole('admin', 'owner', 'manager', 'reception', 'trainer', 'member'),
            'isMember' => $user->isMember(),
            'myMemberId' => $user->isMember() ? $user->member?->id : null,
            'memberOptions' => ! $user->isMember()
                ? Member::query()->whereIn('status', ['active', 'trial'])->orderBy('first_name')->limit(500)
                    ->get(['id', 'member_number', 'first_name', 'last_name'])
                    ->map(fn ($m) => ['id' => $m->id, 'name' => $m->full_name, 'member_number' => $m->member_number])
                    ->values()
                : [],
            'currency' => GymProfile::first()?->currency ?? 'MWK',
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->authorizeManagement($request);

        $data = $this->validateClass($request);
        $class = GymClass::create($data);
        AuditLog::record('class.created', GymClass::class, $class->id, null, $class->only(['name', 'category', 'day_of_week', 'start_time', 'capacity', 'price', 'trainer_id']));

        return back()->with('success', 'Class added to the schedule.');
    }

    public function update(Request $request, GymClass $class): RedirectResponse
    {
        $this->authorizeManagement($request);
        $before = $class->only(['name', 'category', 'day_of_week', 'start_time', 'duration_minutes', 'capacity', 'price', 'trainer_id', 'is_active']);
        $data = $this->validateClass($request);
        $class->update($data);
        AuditLog::record('class.updated', GymClass::class, $class->id, $before, $class->fresh()->only(array_keys($before)));

        return back()->with('success', 'Class updated.');
    }

    public function destroy(Request $request, GymClass $class): RedirectResponse
    {
        $this->authorizeManagement($request);
        AuditLog::record('class.deleted', GymClass::class, $class->id, $class->only(['name', 'category', 'day_of_week', 'start_time']));
        $class->delete();

        return back()->with('success', 'Class removed.');
    }

    private function validateClass(Request $request): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:1000'],
            'category' => ['required', Rule::in(array_keys(GymClass::CATEGORIES))],
            'trainer_id' => [
                'nullable',
                Rule::exists('users', 'id'),
                function (string $attribute, mixed $value, \Closure $fail) {
                    if ($value && ! User::find($value)?->isTrainer()) {
                        $fail('The selected user does not have the trainer role.');
                    }
                },
            ],
            'day_of_week' => ['required', 'integer', 'min:0', 'max:6'],
            'start_time' => ['required', 'date_format:H:i'],
            'duration_minutes' => ['required', 'integer', 'min:15', 'max:480'],
            'capacity' => ['required', 'integer', 'min:1', 'max:500'],
            'price' => ['nullable', 'numeric', 'min:0', 'max:10000000'],
            'is_active' => ['boolean'],
        ]);
        $data['is_active'] = $request->boolean('is_active', true);

        return $data;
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

    private function authorizeManagement(Request $request): void
    {
        abort_unless($request->user()->hasRole('admin', 'owner', 'manager'), 403);
    }
}
