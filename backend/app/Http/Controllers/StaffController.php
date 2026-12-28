<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\GymProfile;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class StaffController extends Controller
{
    private const STAFF_ROLES = ['admin', 'owner', 'manager', 'reception', 'cashier', 'trainer', 'auditor'];

    public function index(Request $request): Response
    {
        $query = User::query()->where('role', '!=', 'member');

        if ($request->filled('q')) {
            $term = '%'.$request->q.'%';
            $query->where(fn ($q) => $q
                ->where('name', 'like', $term)
                ->orWhere('email', 'like', $term)
                ->orWhere('phone', 'like', $term));
        }
        if ($request->filled('role')) {
            $role = $request->role;
            $query->where(fn ($q) => $q
                ->where('role', $role)
                ->orWhereJsonContains('extra_roles', $role));
        }
        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        $staff = $query->orderBy('name')->get()->map(fn (User $u) => [
            'id' => $u->id,
            'name' => $u->name,
            'email' => $u->email,
            'phone' => $u->phone,
            'role' => $u->role,
            'roles' => $u->allRoles(),
            'extra_roles' => $u->extra_roles ?? [],
            'avatar_url' => $u->avatar_url,
            'status' => $u->status,
            'must_change_password' => (bool) $u->must_change_password,
            'last_login_at' => $u->last_login_at?->toDateTimeString(),
            'created_at' => $u->created_at?->toDateString(),
        ]);

        $allStaff = User::query()->where('role', '!=', 'member')->get(['id', 'role', 'extra_roles', 'status', 'last_login_at']);
        $byRole = [];
        foreach ($allStaff as $u) {
            foreach ($u->allRoles() as $r) {
                $byRole[$r] = ($byRole[$r] ?? 0) + 1;
            }
        }
        arsort($byRole);

        $stats = [
            'total' => $allStaff->count(),
            'active' => $allStaff->where('status', 'active')->count(),
            'suspended' => $allStaff->where('status', 'suspended')->count(),
            'inactive' => $allStaff->where('status', 'inactive')->count(),
            'logged_in_7d' => $allStaff->filter(fn ($u) => $u->last_login_at && $u->last_login_at->gte(now()->subDays(7)))->count(),
            'by_role' => $byRole,
        ];

        return Inertia::render('Staff/Index', [
            'staff' => $staff,
            'stats' => $stats,
            'filters' => $request->only(['q', 'role', 'status']),
            'roles' => self::STAFF_ROLES,
            'statuses' => ['active', 'suspended', 'inactive'],
            'currentUserId' => $request->user()->id,
            'gym' => GymProfile::first()?->only(['name', 'currency']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);
        $extraRoles = $this->cleanExtraRoles($data['role'], $data['extra_roles'] ?? []);
        $avatarPath = $request->hasFile('avatar')
            ? $request->file('avatar')->store('avatars/users', 'public')
            : null;

        $user = User::query()->create([
            'name' => $data['name'],
            'email' => $data['email'],
            'phone' => $data['phone'] ?? null,
            'avatar_path' => $avatarPath,
            'role' => $data['role'],
            'extra_roles' => $extraRoles ?: null,
            'status' => $data['status'] ?? 'active',
            'must_change_password' => true,
            'email_verified_at' => now(),
            'password' => $data['password'],
        ]);

        AuditLog::record('staff.created', User::class, $user->id, null, $user->only(['name', 'email', 'role', 'extra_roles', 'status']));

        return back()->with('success', 'Staff account created.');
    }

    public function update(Request $request, User $staff): RedirectResponse
    {
        $data = $this->validated($request, $staff->id);
        $extraRoles = $this->cleanExtraRoles($data['role'], $data['extra_roles'] ?? []);

        $wasOwner = $staff->hasRole('owner');
        $willBeOwner = $data['role'] === 'owner' || in_array('owner', $extraRoles, true);
        if ($wasOwner && ($data['status'] !== 'active' || ! $willBeOwner) && ! $this->hasAnotherActiveOwner($staff->id)) {
            return back()->withErrors(['role' => 'Cannot demote or deactivate the last active owner account.']);
        }

        $before = $staff->only(['name', 'email', 'role', 'extra_roles', 'status']);
        $avatarPath = $staff->avatar_path;
        if ($request->boolean('remove_avatar')) {
            if ($avatarPath) {
                Storage::disk('public')->delete($avatarPath);
            }
            $avatarPath = null;
        }
        if ($request->hasFile('avatar')) {
            if ($avatarPath) {
                Storage::disk('public')->delete($avatarPath);
            }
            $avatarPath = $request->file('avatar')->store('avatars/users', 'public');
        }

        $staff->update([
            'name' => $data['name'],
            'email' => $data['email'],
            'phone' => $data['phone'] ?? null,
            'avatar_path' => $avatarPath,
            'role' => $data['role'],
            'extra_roles' => $extraRoles ?: null,
            'status' => $data['status'],
        ]);
        if (! empty($data['password'])) {
            $staff->update(['password' => $data['password']]);
        }
        if ($data['status'] !== 'active') {
            $staff->tokens()->delete();
        }

        AuditLog::record('staff.updated', User::class, $staff->id, $before, $staff->fresh()->only(['name', 'email', 'role', 'extra_roles', 'status']));

        return back()->with('success', 'Staff account updated.');
    }

    public function destroy(Request $request, User $staff): RedirectResponse
    {
        if ($staff->id === $request->user()->id) {
            return back()->withErrors(['staff' => 'You cannot delete your own account.']);
        }

        if ($staff->hasRole('owner') && ! $this->hasAnotherActiveOwner($staff->id)) {
            return back()->withErrors(['staff' => 'Cannot delete the last active owner account.']);
        }

        AuditLog::record('staff.deleted', User::class, $staff->id, $staff->only(['name', 'email', 'role', 'extra_roles', 'status']));
        if ($staff->avatar_path) {
            Storage::disk('public')->delete($staff->avatar_path);
        }
        $staff->tokens()->delete();
        $staff->delete();

        return back()->with('success', 'Staff account deleted.');
    }

    private function hasAnotherActiveOwner(int $excludeId): bool
    {
        return User::query()
            ->where('status', 'active')
            ->where('id', '!=', $excludeId)
            ->where(fn ($q) => $q->where('role', 'owner')->orWhereJsonContains('extra_roles', 'owner'))
            ->exists();
    }

    private function cleanExtraRoles(string $primary, array $extras): array
    {
        return array_values(array_unique(array_filter($extras, fn ($r) => $r && $r !== $primary)));
    }

    private function validated(Request $request, ?int $userId = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', Rule::unique('users', 'email')->ignore($userId)],
            'phone' => ['nullable', 'string', 'max:32'],
            'role' => ['required', Rule::in(self::STAFF_ROLES)],
            'extra_roles' => ['nullable', 'array'],
            'extra_roles.*' => ['string', Rule::in(self::STAFF_ROLES), 'distinct'],
            'status' => ['required', Rule::in(['active', 'suspended', 'inactive'])],
            'password' => [$userId ? 'nullable' : 'required', 'string', 'min:8'],
            'avatar' => ['nullable', 'image', 'max:4096'],
            'remove_avatar' => ['nullable', 'boolean'],
        ]);
    }
}
