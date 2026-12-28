<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class TrainerProfile extends Model
{
    protected $fillable = [
        'user_id', 'headline', 'bio', 'specialties', 'hourly_rate',
        'session_minutes', 'avatar_path', 'rating_avg', 'rating_count', 'is_active',
    ];

    protected function casts(): array
    {
        return [
            'specialties' => 'array',
            'hourly_rate' => 'decimal:2',
            'rating_avg' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function ratings(): HasMany
    {
        return $this->hasMany(TrainerRating::class);
    }

    public function classes(): HasMany
    {
        return $this->hasMany(GymClass::class, 'trainer_id', 'user_id');
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(ClassBooking::class);
    }

    public function upcomingBookingsCount(): int
    {
        return $this->bookings()->where('scheduled_at', '>=', now())->where('status', 'booked')->count();
    }

    /** Recalculate rating aggregates from member ratings. */
    public function recalculateRating(): void
    {
        $stats = $this->ratings()->selectRaw('AVG(rating) as avg, COUNT(*) as count')->first();
        $this->update([
            'rating_avg' => round((float) ($stats->avg ?? 0), 2),
            'rating_count' => (int) ($stats->count ?? 0),
        ]);
    }
}
