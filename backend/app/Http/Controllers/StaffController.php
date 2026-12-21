<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class StaffController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Staff/Index', [
            'staff' => User::query()->where('role', '!=', 'member')->orderBy('name')->get(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:32'],
            'role' => ['required', Rule::in(['admin', 'owner', 'manager', 'reception', 'cashier', 'trainer', 'auditor'])],
            'password' => ['required', 'string', 'min:8'],
        ]);

        $user = User::query()->create([
            ...$data,
            'status' => 'active',
            'email_verified_at' => now(),
        ]);

        AuditLog::record('staff.created', User::class, $user->id, null, $user->only(['name', 'email', 'role']));

        return back()->with('success', 'Staff account created.');
    }

    public function update(Request $request, User $staff): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', Rule::unique('users', 'email')->ignore($staff->id)],
            'phone' => ['nullable', 'string', 'max:32'],
            'role' => ['required', Rule::in(['admin', 'owner', 'manager', 'reception', 'cashier', 'trainer', 'auditor'])],
            'status' => ['required', Rule::in(['active', 'suspended', 'inactive'])],
            'password' => ['nullable', 'string', 'min:8'],
        ]);

        if (empty($data['password'])) {
            unset($data['password']);
        }

        $before = $staff->only(['name', 'email', 'role', 'status']);
        $staff->update($data);
        AuditLog::record('staff.updated', User::class, $staff->id, $before, $staff->only(['name', 'email', 'role', 'status']));

        return back()->with('success', 'Staff account updated.');
    }
}
