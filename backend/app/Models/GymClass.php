<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class GymClass extends Model
{
    public const CATEGORIES = [
        'aerobics' => 'Aerobics',
        'strength' => 'Strength',
        'yoga' => 'Yoga',
        'boxing' => 'Boxing',
        'spin' => 'Spin',
        'hiit' => 'HIIT',
        'mobility' => 'Mobility',
        'other' => 'Other',
    ];

    protected $fillable = [
        'name', 'description', 'category', 'trainer_id', 'day_of_week',
        'start_time', 'duration_minutes', 'capacity', 'price', 'is_active',
    ];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    public function trainer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'trainer_id');
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(ClassBooking::class);
    }

    public function bookedCount(): int
    {
        return $this->bookings()
            ->where('status', 'booked')
            ->where('scheduled_at', '>=', now()->subDay())
            ->count();
    }

    public function spotsLeft(): int
    {
        return max(0, $this->capacity - $this->bookedCount());
    }

    public function dayName(): string
    {
        return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][$this->day_of_week] ?? '';
    }
}
