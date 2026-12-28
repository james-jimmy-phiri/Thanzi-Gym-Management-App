<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TrainerRating extends Model
{
    protected $fillable = [
        'trainer_profile_id', 'member_id', 'booking_id', 'rating', 'comment',
    ];

    public function trainer(): BelongsTo
    {
        return $this->belongsTo(TrainerProfile::class, 'trainer_profile_id');
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(ClassBooking::class, 'booking_id');
    }
}
