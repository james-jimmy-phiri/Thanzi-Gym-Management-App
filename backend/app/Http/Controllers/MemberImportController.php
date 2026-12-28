<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\GymProfile;
use App\Models\Member;
use App\Models\RatePlan;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MemberImportController extends Controller
{
    private const COLUMNS = [
        'first_name', 'last_name', 'phone', 'email', 'gender', 'date_of_birth',
        'joined_on', 'status', 'membership_category', 'emergency_name', 'emergency_phone', 'notes',
        'plan_name', 'membership_starts_on', 'membership_ends_on',
        'auto_bill', 'auto_bill_days',
    ];

    private const STATUSES = ['active', 'trial', 'inactive', 'suspended', 'expired', 'archived'];

    public function create(): Response
    {
        return Inertia::render('Members/Import', [
            'plans' => RatePlan::query()->where('is_active', true)->get(['id', 'name', 'frequency']),
            'columns' => self::COLUMNS,
            'statuses' => self::STATUSES,
        ]);
    }

    public function template(): StreamedResponse
    {
        return response()->streamDownload(function () {
            $out = fopen('php://output', 'w');
            fputcsv($out, self::COLUMNS);
            fputcsv($out, [
                'Jane', 'Banda', '+265991234567', 'jane@example.com', 'female',
                '1995-04-12', today()->toDateString(), 'active', 'Standard',
                'Mrs Banda', '+265888000111', 'Prefers morning sessions',
                'Monthly Unlimited', today()->toDateString(), today()->addMonth()->subDay()->toDateString(),
                'yes', '3',
            ]);
            fputcsv($out, [
                'John', 'Phiri', '+265990123456', '', 'male', '',
                today()->toDateString(), 'trial', '', '', '', '', '',
                '', '', '', '', '',
            ]);
            fclose($out);
        }, 'member-import-template.csv', ['Content-Type' => 'text/csv']);
    }

    public function store(Request $request): Response|RedirectResponse
    {
        $data = $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt', 'max:2048'],
        ]);

        $path = $request->file('file')->getRealPath();
        $handle = fopen($path, 'r');
        abort_unless($handle, 422, 'Could not read the uploaded file.');

        $header = fgetcsv($handle);
        if (! $header) {
            fclose($handle);

            return back()->with('error', 'The file is empty.');
        }

        $columns = array_map(fn ($h) => strtolower(trim((string) $h)), $header);
        $missing = array_diff(['first_name', 'last_name', 'phone'], $columns);
        if ($missing) {
            fclose($handle);

            return back()->withErrors(['file' => 'Missing required columns: '.implode(', ', $missing).'. Download the template for the expected format.']);
        }

        $plans = RatePlan::query()->where('is_active', true)->get()->keyBy(fn ($p) => strtolower($p->name));
        $existingPhones = Member::query()->pluck('phone')->flip();
        $existingEmails = Member::query()->whereNotNull('email')->pluck('email')->map(fn ($e) => strtolower($e))->flip();
        $seenPhones = [];
        $seenEmails = [];

        $created = 0;
        $errors = [];
        $rowNumber = 1; // header is row 1

        while (($row = fgetcsv($handle)) !== false) {
            $rowNumber++;
            if (count(array_filter($row, fn ($v) => trim((string) $v) !== '')) === 0) {
                continue; // blank line
            }

            $record = [];
            foreach ($columns as $i => $col) {
                $record[$col] = isset($row[$i]) ? trim((string) $row[$i]) : '';
            }

            $rowErrors = $this->validateRow($record, $existingPhones, $existingEmails, $seenPhones, $seenEmails);
            if ($rowErrors) {
                $errors[] = ['row' => $rowNumber, 'errors' => $rowErrors];
                continue;
            }

            try {
                DB::transaction(function () use ($record, $plans, &$created) {
                    $gym = GymProfile::current();
                    $member = Member::query()->create([
                        'member_number' => $gym->nextMemberNumber(),
                        'first_name' => $record['first_name'],
                        'last_name' => $record['last_name'],
                        'phone' => $record['phone'],
                        'email' => $record['email'] !== '' ? $record['email'] : null,
                        'gender' => $record['gender'] !== '' ? $record['gender'] : null,
                        'date_of_birth' => $record['date_of_birth'] !== '' ? $record['date_of_birth'] : null,
                        'joined_on' => $record['joined_on'] !== '' ? $record['joined_on'] : today(),
                        'status' => in_array($record['status'], self::STATUSES, true) ? $record['status'] : 'active',
                        'membership_category' => $record['membership_category'] !== '' ? $record['membership_category'] : null,
                        'emergency_name' => $record['emergency_name'] !== '' ? $record['emergency_name'] : null,
                        'emergency_phone' => $record['emergency_phone'] !== '' ? $record['emergency_phone'] : null,
                        'notes' => $record['notes'] !== '' ? $record['notes'] : null,
                        'whatsapp_opt_in' => true,
                        'consent_given' => true,
                    ]);

                    $member->ensureIdentifiers();
                    $this->syncImportedMembership($member, $record, $plans);
                    $this->ensureImportedUser($member);

                    AuditLog::record('member.imported', Member::class, $member->id, null, $member->only([
                        'member_number', 'first_name', 'last_name', 'phone', 'email', 'status',
                    ]));

                    $created++;
                });
            } catch (\Throwable $e) {
                $errors[] = ['row' => $rowNumber, 'errors' => ['Import failed: '.$e->getMessage()]];
            }
        }

        fclose($handle);

        return Inertia::render('Members/Import', [
            'plans' => RatePlan::query()->where('is_active', true)->get(['id', 'name', 'frequency']),
            'columns' => self::COLUMNS,
            'statuses' => self::STATUSES,
            'result' => [
                'created' => $created,
                'failed' => count($errors),
                'errors' => array_slice($errors, 0, 200),
            ],
        ]);
    }

    /** @return list<string> */
    private function validateRow(array $record, $existingPhones, $existingEmails, array &$seenPhones, array &$seenEmails): array
    {
        $errors = [];

        foreach (['first_name', 'last_name', 'phone'] as $field) {
            if (($record[$field] ?? '') === '') {
                $errors[] = ucfirst(str_replace('_', ' ', $field)).' is required.';
            }
        }

        $phone = $record['phone'] ?? '';
        if ($phone !== '') {
            if (isset($existingPhones[$phone]) || isset($seenPhones[$phone])) {
                $errors[] = "Phone {$phone} already exists.";
            }
            $seenPhones[$phone] = true;
        }

        $email = strtolower($record['email'] ?? '');
        if ($email !== '') {
            if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $errors[] = "Email {$email} is invalid.";
            } elseif (isset($existingEmails[$email]) || isset($seenEmails[$email])) {
                $errors[] = "Email {$email} already exists.";
            }
            $seenEmails[$email] = true;
        }

        foreach (['date_of_birth', 'joined_on', 'membership_starts_on', 'membership_ends_on'] as $field) {
            $value = $record[$field] ?? '';
            if ($value !== '' && strtotime($value) === false) {
                $errors[] = ucfirst(str_replace('_', ' ', $field))." ({$value}) is not a valid date.";
            }
        }

        $status = $record['status'] ?? '';
        if ($status !== '' && ! in_array($status, self::STATUSES, true)) {
            $errors[] = "Status {$status} is invalid (use: ".implode(', ', self::STATUSES).').';
        }

        $days = $record['auto_bill_days'] ?? '';
        if ($days !== '' && (! ctype_digit($days) || (int) $days < 1 || (int) $days > 30)) {
            $errors[] = 'Auto-bill days must be between 1 and 30.';
        }

        return $errors;
    }

    private function syncImportedMembership(Member $member, array $record, $plans): void
    {
        $planName = strtolower(trim($record['plan_name'] ?? ''));
        if ($planName === '') {
            return;
        }

        $plan = $plans->get($planName);
        if (! $plan) {
            return; // Unknown plan names are skipped (row still imports).
        }

        $member->memberships()->create([
            'rate_plan_id' => $plan->id,
            'agreed_rate' => $plan->amount,
            'frequency' => $plan->frequency,
            'starts_on' => $record['membership_starts_on'] !== '' ? $record['membership_starts_on'] : today(),
            'ends_on' => $record['membership_ends_on'] !== '' ? $record['membership_ends_on'] : null,
            'auto_bill' => in_array(strtolower($record['auto_bill'] ?? ''), ['yes', 'true', '1', 'y'], true),
            'auto_bill_days' => (int) ($record['auto_bill_days'] ?? 0) ?: 3,
            'status' => 'active',
        ]);
    }

    private function ensureImportedUser(Member $member): void
    {
        $loginEmail = $member->email ?: strtolower($member->member_number).'@member.local';

        $user = User::query()->where('email', $loginEmail)->first();
        if ($user) {
            if ($user->role === 'member' && ! $user->member_id) {
                $user->update(['member_id' => $member->id, 'name' => $member->full_name]);
            }

            return;
        }

        User::query()->create([
            'name' => $member->full_name,
            'email' => $loginEmail,
            'phone' => $member->phone,
            'password' => \Illuminate\Support\Str::random(10),
            'role' => 'member',
            'status' => 'active',
            'member_id' => $member->id,
            'must_change_password' => true,
            'email_verified_at' => now(),
        ]);
    }
}
