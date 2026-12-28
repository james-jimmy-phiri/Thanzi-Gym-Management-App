<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class PasswordController extends Controller
{
    /** Display the standalone forced/first-login password change page. */
    public function show(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('Auth/ChangePassword', [
            'email' => $user->email,
            'name' => $user->name,
            'mustChange' => (bool) $user->must_change_password,
        ]);
    }

    /** Update the user's password from the standalone page and redirect to dashboard. */
    public function updateAndRedirect(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'current_password' => ['required', 'current_password'],
            'password' => ['required', Password::defaults(), 'confirmed'],
        ]);

        $user = $request->user();
        $wasForced = (bool) $user->must_change_password;
        $user->update([
            'password' => Hash::make($validated['password']),
            'must_change_password' => false,
        ]);

        \App\Models\AuditLog::record('auth.password_changed', \App\Models\User::class, $user->id, null, [
            'forced' => $wasForced,
        ]);

        $target = $user->isMember() ? 'me.show' : 'dashboard';

        return redirect()->route($target)->with('success', 'Password updated. Welcome to your dashboard!');
    }

    /** Update the user's password (profile settings). */
    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'current_password' => ['required', 'current_password'],
            'password' => ['required', Password::defaults(), 'confirmed'],
        ]);

        $request->user()->update([
            'password' => Hash::make($validated['password']),
            'must_change_password' => false,
        ]);

        \App\Models\AuditLog::record('auth.password_changed', \App\Models\User::class, $request->user()->id);

        return back();
    }
}
