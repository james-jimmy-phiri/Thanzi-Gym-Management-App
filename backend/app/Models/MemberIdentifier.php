<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MemberIdentifier extends Model
{
    protected $fillable = ['member_id', 'type', 'value', 'is_active', 'blocked_at'];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'blocked_at' => 'datetime',
        ];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }
}
