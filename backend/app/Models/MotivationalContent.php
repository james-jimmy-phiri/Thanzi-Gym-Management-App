<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MotivationalContent extends Model
{
    protected $fillable = [
        'title', 'body', 'image_path', 'category', 'is_active', 'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    public function getImageUrlAttribute(): ?string
    {
        return $this->image_path ? asset('storage/'.$this->image_path) : null;
    }
}
