<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'phone',
        'avatar_path',
        'password',
        'role',
        'extra_roles',
        'status',
        'must_change_password',
        'invite_token',
        'member_id',
        'last_login_at',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    /** @var list<string> */
    protected $appends = ['roles', 'avatar_url'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'last_login_at' => 'datetime',
            'password' => 'hashed',
            'extra_roles' => 'array',
            'must_change_password' => 'boolean',
        ];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function trainerProfile(): \Illuminate\Database\Eloquent\Relations\HasOne
    {
        return $this->hasOne(TrainerProfile::class);
    }

    public function attendanceRecords(): HasMany
    {
        return $this->hasMany(AttendanceRecord::class, 'marked_by');
    }

    public function isActive(): bool
    {
        return $this->status === 'active';
    }

    /** @return list<string> */
    public function allRoles(): array
    {
        return array_values(array_unique(array_filter(array_merge(
            [$this->role],
            (array) ($this->extra_roles ?? [])
        ))));
    }

    /** @return list<string> */
    public function getRolesAttribute(): array
    {
        return $this->allRoles();
    }

    public function getAvatarUrlAttribute(): ?string
    {
        return $this->avatar_path ? Storage::disk('public')->url($this->avatar_path) : null;
    }

    public function hasRole(string ...$roles): bool
    {
        return count(array_intersect($this->allRoles(), $roles)) > 0;
    }

    public function isMember(): bool
    {
        return $this->role === 'member';
    }

    public function isTrainer(): bool
    {
        return $this->hasRole('trainer');
    }

    public function hasPermission(string ...$permissions): bool
    {
        return count(array_filter($permissions, fn (string $p) => \App\Support\Permissions::userCan($this, $p))) > 0;
    }

    public function canAccessFinance(): bool
    {
        return $this->hasRole('admin', 'owner', 'manager', 'reception', 'cashier');
    }

    public function canManageSettings(): bool
    {
        return $this->hasRole('admin', 'owner');
    }

    public function canManageStaff(): bool
    {
        return $this->hasRole('admin', 'owner', 'manager');
    }
}
