<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Str;

class Member extends Model
{
    protected $fillable = [
        'member_number', 'qr_token', 'first_name', 'last_name', 'phone', 'email',
        'gender', 'date_of_birth', 'joined_on', 'status', 'avatar_path',
        'emergency_name', 'emergency_phone', 'whatsapp_opt_in', 'consent_given',
        'notes', 'assigned_trainer_id',
    ];

    protected function casts(): array
    {
        return [
            'joined_on' => 'date',
            'date_of_birth' => 'date',
            'whatsapp_opt_in' => 'boolean',
            'consent_given' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Member $member) {
            if (! $member->qr_token) {
                $member->qr_token = (string) Str::uuid();
            }
        });
    }

    public function getFullNameAttribute(): string
    {
        return trim($this->first_name.' '.$this->last_name);
    }

    public function trainer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_trainer_id');
    }

    public function memberships(): HasMany
    {
        return $this->hasMany(Membership::class);
    }

    public function currentMembership(): HasOne
    {
        return $this->hasOne(Membership::class)->where('status', 'active')->latestOfMany();
    }

    public function identifiers(): HasMany
    {
        return $this->hasMany(MemberIdentifier::class);
    }

    public function attendanceRecords(): HasMany
    {
        return $this->hasMany(AttendanceRecord::class);
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function accountAdjustments(): HasMany
    {
        return $this->hasMany(AccountAdjustment::class);
    }

    public function progressEntries(): HasMany
    {
        return $this->hasMany(ProgressEntry::class);
    }

    public function progressGoals(): HasMany
    {
        return $this->hasMany(ProgressGoal::class);
    }

    public function progressReports(): HasMany
    {
        return $this->hasMany(ProgressReport::class);
    }

    public function lastAttendance(): HasOne
    {
        return $this->hasOne(AttendanceRecord::class)->latestOfMany('marked_at');
    }

    public function outstandingBalance(): string
    {
        $billed = $this->invoices()->whereIn('status', ['issued', 'part_paid', 'overdue'])->sum('total');
        $paid = $this->payments()->where('status', 'confirmed')->sum('amount');

        return number_format((float) $billed - (float) $paid, 2, '.', '');
    }

    public function scopeSearch(Builder $query, ?string $term): Builder
    {
        if (! $term) {
            return $query;
        }

        return $query->where(function (Builder $inner) use ($term) {
            $inner->where('first_name', 'like', "%{$term}%")
                ->orWhere('last_name', 'like', "%{$term}%")
                ->orWhere('phone', 'like', "%{$term}%")
                ->orWhere('email', 'like', "%{$term}%")
                ->orWhere('member_number', 'like', "%{$term}%");
        });
    }

    public function scopeStatusGroup(Builder $query, ?string $group): Builder
    {
        return match ($group) {
            'active_on_ramp' => $query->whereIn('status', ['active', 'trial']),
            'suspended' => $query->where('status', 'suspended'),
            'inactive' => $query->whereIn('status', ['inactive', 'expired', 'archived']),
            default => $query,
        };
    }
}
