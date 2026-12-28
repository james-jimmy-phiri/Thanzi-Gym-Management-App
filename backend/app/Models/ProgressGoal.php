<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProgressGoal extends Model
{
    protected $fillable = [
        'member_id', 'goal', 'baseline', 'target', 'starts_on', 'target_on', 'status', 'notes',
    ];

    protected function casts(): array
    {
        return [
            'starts_on' => 'date',
            'target_on' => 'date',
        ];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }
}
