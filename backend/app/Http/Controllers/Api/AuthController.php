<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rules;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
            'device_name' => ['nullable', 'string', 'max:80'],
        ]);

        $user = User::query()->where('email', $data['email'])->first();

        if (! $user || ! Hash::check($data['password'], $user->password) || ! $user->isActive()) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        $user->forceFill(['last_login_at' => now()])->save();
        $token = $user->createToken($data['device_name'] ?? 'mobile')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $this->payload($user),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'user' => $this->payload($request->user()),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'Logged out']);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'current_password'],
            'password' => ['required', 'confirmed', Rules\Password::defaults()],
        ]);

        $request->user()->update([
            'password' => $data['password'],
            'must_change_password' => false,
        ]);

        return response()->json(['message' => 'Password updated.']);
    }

    public function accountProfile(Request $request): JsonResponse
    {
        return response()->json([
            'user' => $this->payload($request->user()),
        ]);
    }

    public function updateAccountProfile(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'phone' => ['nullable', 'string', 'max:40'],
        ]);

        $user = $request->user();
        $before = $user->only(['name', 'phone']);
        $user->update([
            'name' => $data['name'],
            'phone' => $data['phone'] ?? null,
        ]);

        if ($user->member && ! empty($data['phone'])) {
            $user->member->update(['phone' => $data['phone']]);
        }

        AuditLog::record(
            'account.profile_updated',
            User::class,
            $user->id,
            $before,
            $user->fresh()->only(['name', 'phone'])
        );

        return response()->json([
            'message' => 'Profile updated.',
            'user' => $this->payload($user->fresh()),
        ]);
    }

    public function updateAvatar(Request $request): JsonResponse
    {
        $data = $request->validate([
            'avatar' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
        ]);

        $user = $request->user();
        if ($user->avatar_path) {
            Storage::disk('public')->delete($user->avatar_path);
        }

        $path = $data['avatar']->store('avatars/users', 'public');
        $user->update(['avatar_path' => $path]);

        if ($user->member) {
            $user->member->update(['avatar_path' => $path]);
        }

        AuditLog::record('account.avatar_updated', User::class, $user->id, null, ['avatar_path' => $path]);

        return response()->json([
            'message' => 'Avatar updated.',
            'user' => $this->payload($user->fresh()),
        ]);
    }

    private function payload(User $user): array
    {
        $user->load('member');

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'avatar_url' => $user->avatar_url,
            'role' => $user->role,
            'roles' => $user->allRoles(),
            'must_change_password' => (bool) $user->must_change_password,
            'member' => $user->member ? [
                'id' => $user->member->id,
                'member_number' => $user->member->member_number,
                'qr_token' => $user->member->qr_token,
                'status' => $user->member->status,
            ] : null,
        ];
    }
}
