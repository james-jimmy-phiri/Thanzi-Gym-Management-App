<?php

namespace Database\Seeders;

use App\Models\GymProfile;
use App\Models\Member;
use App\Models\Membership;
use App\Models\NotificationTemplate;
use App\Models\RatePlan;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $gym = GymProfile::query()->firstOrCreate(
            ['name' => 'Aerobics & Fitness Center'],
            [
                'owner_name' => 'Aerobics & Fitness Center',
                'email' => 'info@thanzigym.local',
                'phone' => '+265000000000',
                'whatsapp_number' => '+265000000000',
                'address' => 'Gym address',
                'city' => 'Blantyre',
                'country' => 'Malawi',
                'timezone' => 'Africa/Blantyre',
                'currency' => 'MWK',
            ]
        );

        $this->call(RatePlanSeeder::class);
        $this->call(ExerciseSeeder::class);
        $this->call(MotivationalContentSeeder::class);

        $plan = RatePlan::query()->where('frequency', 'monthly')->first()
            ?? RatePlan::query()->first();

        $templates = [
            [
                'type' => 'invoice',
                'name' => 'Invoice notification',
                'content' => 'Hello {name}, invoice {invoice_number} for {amount} is due on {due_date}. — {gym_name}',
            ],
            [
                'type' => 'receipt',
                'name' => 'Payment receipt',
                'content' => 'Hello {name}, we received {amount} for receipt {receipt_number}. Thank you! — {gym_name}',
            ],
            [
                'type' => 'progress_report',
                'name' => 'Progress report ready',
                'content' => 'Hello {name}, your latest progress report is ready. Open the app or reply to receive it. — {gym_name}',
            ],
            [
                'type' => 'welcome',
                'name' => 'Welcome message',
                'content' => 'Welcome to {gym_name}, {name}! Your membership is active. Contact us on WhatsApp if you need help.',
            ],
            [
                'type' => 'invoice_reminder',
                'name' => 'Unpaid invoice reminder',
                'content' => 'Hello {name}, you have {invoice_count} unpaid invoice(s) totalling {amount} at {gym_name} (oldest due {due_date}). Please settle at reception. — {gym_name} {gym_contact}',
            ],
            [
                'type' => 'motivational',
                'name' => 'Weekly motivation',
                'content' => 'Hi {name}! You trained {week_visits} time(s) this week — keep it going at {gym_name}. — {gym_contact}',
            ],
        ];

        foreach ($templates as $template) {
            NotificationTemplate::query()->firstOrCreate(
                [
                    'type' => $template['type'],
                    'channel' => 'whatsapp',
                    'language' => 'en',
                ],
                [
                    'name' => $template['name'],
                    'content' => $template['content'],
                    'is_active' => true,
                ]
            );
        }

        $accounts = [
            ['name' => 'Gym Admin', 'email' => 'admin@thanzigym.local', 'role' => 'admin'],
            ['name' => 'Gym Manager', 'email' => 'manager@thanzigym.local', 'role' => 'manager'],
            ['name' => 'Front Desk', 'email' => 'reception@thanzigym.local', 'role' => 'reception'],
            ['name' => 'Accounts', 'email' => 'cashier@thanzigym.local', 'role' => 'cashier'],
            ['name' => 'Lead Trainer', 'email' => 'trainer@thanzigym.local', 'role' => 'trainer'],
        ];

        foreach ($accounts as $account) {
            User::query()->updateOrCreate(
                ['email' => $account['email']],
                [
                    'name' => $account['name'],
                    'password' => 'password',
                    'role' => $account['role'],
                    'status' => 'active',
                    'email_verified_at' => now(),
                ]
            );
        }

        $member = Member::query()->firstOrCreate(
            ['phone' => '+265991000001'],
            [
                'member_number' => $gym->nextMemberNumber(),
                'qr_token' => (string) Str::uuid(),
                'first_name' => 'Demo',
                'last_name' => 'Member',
                'email' => 'member@thanzigym.local',
                'gender' => 'other',
                'joined_on' => today()->subDays(14),
                'status' => 'active',
                'assigned_trainer_id' => User::query()->where('email', 'trainer@thanzigym.local')->value('id'),
            ]
        );

        Membership::query()->updateOrCreate(
            ['member_id' => $member->id, 'rate_plan_id' => $plan->id],
            [
                'agreed_rate' => $plan->amount,
                'frequency' => $plan->frequency,
                'starts_on' => today()->subDays(10),
                'ends_on' => today()->addDays(20),
                'status' => 'active',
            ]
        );

        User::query()->updateOrCreate(
            ['email' => 'member@thanzigym.local'],
            [
                'name' => $member->full_name,
                'password' => 'password',
                'role' => 'member',
                'status' => 'active',
                'member_id' => $member->id,
                'email_verified_at' => now(),
            ]
        );
    }
}
