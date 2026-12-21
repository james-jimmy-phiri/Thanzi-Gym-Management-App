<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

class AttendanceSession extends Model
{
    protected $fillable = ['session_date', 'name', 'trainer_id', 'starts_at', 'ends_at'];

    protected function casts(): array
    {
        return [
            'session_date' => 'date',
        ];
    }

    public function trainer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'trainer_id');
    }

    public function records(): HasMany
    {
        return $this->hasMany(AttendanceRecord::class);
    }

    public static function openGymFor(Carbon|string $date, ?int $trainerId = null): self
    {
        return static::query()->firstOrCreate(
            [
                'session_date' => $date,
                'name' => 'Open gym',
                'trainer_id' => $trainerId,
            ]
        );
    }
}
