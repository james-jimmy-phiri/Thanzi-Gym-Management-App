<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AttendanceRecord extends Model
{
    protected $fillable = [
        'member_id', 'attendance_session_id', 'status', 'source', 'marked_by',
        'marked_at', 'notes', 'correction_reason', 'previous_status',
    ];

    protected function casts(): array
    {
        return [
            'marked_at' => 'datetime',
            'previous_status' => 'array',
        ];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function session(): BelongsTo
    {
        return $this->belongsTo(AttendanceSession::class, 'attendance_session_id');
    }

    public function marker(): BelongsTo
    {
        return $this->belongsTo(User::class, 'marked_by');
    }

    /**
     * Snapshot of the current mark stored in `previous_status` when the
     * record is corrected, so the original value, editor and timestamp
     * are retained alongside the correction reason.
     */
    public function statusSnapshot(): array
    {
        return [
            'status' => $this->status,
            'source' => $this->source,
            'marked_by' => $this->marked_by,
            'marked_by_name' => $this->marker?->name,
            'marked_at' => $this->marked_at?->toIso8601String(),
            'at' => now()->toIso8601String(),
        ];
    }
}
