<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Membership extends Model
{
    protected $fillable = [
        'member_id', 'rate_plan_id', 'agreed_rate', 'frequency', 'starts_on',
        'ends_on', 'frozen_from', 'frozen_to', 'status',
    ];

    protected function casts(): array
    {
        return [
            'agreed_rate' => 'decimal:2',
            'starts_on' => 'date',
            'ends_on' => 'date',
            'frozen_from' => 'date',
            'frozen_to' => 'date',
        ];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function ratePlan(): BelongsTo
    {
        return $this->belongsTo(RatePlan::class);
    }
}
