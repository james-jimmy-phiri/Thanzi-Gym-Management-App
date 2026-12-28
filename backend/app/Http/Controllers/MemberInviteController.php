<?php

namespace App\Http\Controllers;

use App\Mail\MemberInvitation;
use App\Models\AuditLog;
use App\Models\GymProfile;
use App\Models\Member;
use App\Models\MemberIdentifier;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class MemberInviteController extends Controller
{
    /** Admin page: enter one or more emails to invite. */
    public function create(): Response
    {
        $pending = User::query()
            ->where('role', 'member')
            ->whereNull('member_id')
            ->whereNotNull('invite_token')
            ->latest('updated_at')
            ->get(['id', 'name', 'email', 'invite_token', 'created_at', 'updated_at'])
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'invite_url' => route('invite.show', $u->invite_token),
                'created_at' => $u->created_at?->toIso8601String(),
                'updated_at' => $u->updated_at?->toIso8601String(),
            ])
            ->values();

        return Inertia::render('Members/Invite', [
            'pending' => $pending,
        ]);
    }

    /** Create member accounts and email each invitee a set-password link. */
    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'emails' => ['required', 'string', 'max:10000'],
        ]);

        $tokens = collect(preg_split('/[\s,;]+/', $data['emails']))
            ->map(fn ($e) => strtolower(trim($e)))
            ->filter();

        $emails = $tokens
            ->filter(fn ($e) => filter_var($e, FILTER_VALIDATE_EMAIL))
            ->unique()
            ->values();

        $invalidCount = $tokens->diff($emails)->count();

        if ($emails->isEmpty()) {
            return back()->withErrors(['emails' => 'Enter at least one valid email address.'])->withInput();
        }

        $sent = 0;
        $mailFailed = [];
        $skipped = [];

        foreach ($emails as $email) {
            $existingUser = User::query()->where('email', $email)->first();
            $existingMember = Member::query()->where('email', $email)->first();

            // Security: never demote or hijack an existing staff account.
            if ($existingUser && ! $existingUser->isMember()) {
                $skipped[] = $email.' (staff account)';
                continue;
            }

            if ($existingMember || ($existingUser && $existingUser->member_id)) {
                $skipped[] = $email.' (already registered)';
                continue;
            }

            $user = $existingUser ?? User::query()->create([
                'name' => Str::of($email)->before('@')->replace(['.', '_', '-'], ' ')->title()->toString(),
                'email' => $email,
                'password' => Str::random(48),
                'role' => 'member',
                'status' => 'active',
                'must_change_password' => true,
                'email_verified_at' => now(),
            ]);

            $token = Str::random(64);
            $user->update([
                'status' => 'active',
                'invite_token' => $token,
            ]);

            $url = route('invite.show', $token);
            $delivered = $this->sendInviteMail($url, $email);

            AuditLog::record('member.invite_sent', User::class, $user->id, null, [
                'email' => $email,
                'delivered' => $delivered,
            ]);

            if ($delivered) {
                $sent++;
            } else {
                $mailFailed[] = $email;
            }
        }

        $parts = [];
        if ($sent > 0) {
            $parts[] = $sent.' invitation'.($sent === 1 ? '' : 's').' sent.';
        }
        if ($mailFailed) {
            $parts[] = 'Created pending link(s) but email delivery failed for: '.implode(', ', $mailFailed).'. You can copy the invite link below.';
        }
        if ($skipped) {
            $parts[] = 'Skipped: '.implode(', ', $skipped).'.';
        }
        if ($invalidCount > 0) {
            $parts[] = $invalidCount.' invalid entry'.($invalidCount === 1 ? '' : 'ies').' ignored.';
        }

        $flashKey = ($sent === 0 && $mailFailed) ? 'error' : 'success';

        return redirect()->route('members.invite.create')->with($flashKey, implode(' ', $parts) ?: 'No invitations sent.');
    }

    /** Regenerate token and resend an existing pending invitation. */
    public function resend(User $user): RedirectResponse
    {
        abort_unless($user->isMember() && ! $user->member_id && $user->invite_token, 404);

        $token = Str::random(64);
        $user->update(['invite_token' => $token]);

        $url = route('invite.show', $token);
        $delivered = $this->sendInviteMail($url, $user->email);

        AuditLog::record('member.invite_resent', User::class, $user->id, null, [
            'email' => $user->email,
            'delivered' => $delivered,
        ]);

        return $delivered
            ? back()->with('success', "Invitation resent to {$user->email}.")
            : back()->with('error', "New invite link generated for {$user->email}, but email failed to send. Copy the link from the list.");
    }

    /** Revoke a pending invitation and remove the unused placeholder account. */
    public function destroy(User $user): RedirectResponse
    {
        abort_unless($user->isMember() && ! $user->member_id && $user->invite_token, 404);

        $email = $user->email;
        AuditLog::record('member.invite_revoked', User::class, $user->id, null, ['email' => $email]);
        $user->delete();

        return back()->with('success', "Invitation for {$email} revoked.");
    }

    /** Guest: invite landing page — set password. */
    public function show(string $token): Response|RedirectResponse
    {
        $user = $this->invitee($token);

        if (! $user) {
            return redirect()->route('login')->with('error', 'This invitation link is invalid or has expired.');
        }

        if ($user->member_id) {
            return redirect()->route('login')->with('error', 'This invitation has already been completed. Please log in.');
        }

        return Inertia::render('Auth/Invite', [
            'token' => $token,
            'email' => $user->email,
            'gymName' => GymProfile::current()->name,
        ]);
    }

    /** Guest: save the invitee's password, then send them to onboarding. */
    public function update(Request $request, string $token): RedirectResponse
    {
        $user = $this->invitee($token);
        abort_unless($user && ! $user->member_id, 403, 'This invitation link is invalid or has already been used.');

        $data = $request->validate([
            'password' => ['required', 'confirmed', 'min:8'],
        ]);

        $user->update([
            'password' => $data['password'],
            'must_change_password' => false,
        ]);

        AuditLog::record('member.invite_password_set', User::class, $user->id);

        Auth::login($user);
        $request->session()->regenerate();

        return redirect()->route('invite.complete');
    }

    /** Authed invitee: fill in member profile details. */
    public function complete(Request $request): Response|RedirectResponse
    {
        $user = $request->user();

        if (! $user->isMember() || $user->member_id) {
            return redirect()->route('dashboard');
        }

        return Inertia::render('Auth/Onboarding', [
            'email' => $user->email,
            'name' => $user->name,
            'gymName' => GymProfile::current()->name,
        ]);
    }

    /** Authed invitee: create the member record and finish onboarding. */
    public function storeComplete(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->isMember() && ! $user->member_id, 403);

        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'phone' => ['required', 'string', 'max:32', Rule::unique('members', 'phone')],
            'gender' => ['nullable', 'string', 'max:32'],
            'date_of_birth' => ['nullable', 'date', 'before:today'],
            'emergency_name' => ['nullable', 'string', 'max:120'],
            'emergency_phone' => ['nullable', 'string', 'max:32'],
            'whatsapp_opt_in' => ['boolean'],
        ]);

        // Always lock member email to the invited account email.
        $emailTaken = Member::query()->where('email', $user->email)->exists();
        abort_if($emailTaken, 422, 'A member with this email address already exists.');

        $member = DB::transaction(function () use ($data, $user) {
            $gym = GymProfile::current();

            $member = Member::query()->create([
                ...$data,
                'email' => $user->email,
                'member_number' => $gym->nextMemberNumber(),
                'joined_on' => today(),
                'status' => 'active',
                'whatsapp_opt_in' => $data['whatsapp_opt_in'] ?? true,
                'consent_given' => true,
            ]);

            $member->ensureIdentifiers();

            $user->update([
                'member_id' => $member->id,
                'name' => $member->full_name,
                'invite_token' => null,
                'phone' => $member->phone,
            ]);

            AuditLog::record('member.onboarded', Member::class, $member->id, null, $member->toArray());

            return $member;
        });

        return redirect()->route('me.show')->with('success', 'Welcome! Your profile is ready.');
    }

    private function sendInviteMail(string $url, string $email): bool
    {
        try {
            Mail::to($email)->send(new MemberInvitation($url, $email));

            return true;
        } catch (\Throwable $e) {
            Log::warning('Member invitation email failed', ['email' => $email, 'error' => $e->getMessage()]);

            return false;
        }
    }

    private function invitee(string $token): ?User
    {
        return User::query()->where('invite_token', $token)->first();
    }
}
