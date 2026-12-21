<?php

namespace Database\Seeders;

use App\Models\GymProfile;
use App\Models\RatePlan;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        GymProfile::query()->firstOrCreate(
            ['name' => 'Thanzi Gym'],
            [
                'owner_name' => 'Thanzi Gym Owner',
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

        RatePlan::query()->firstOrCreate(
            ['name' => 'Monthly Unlimited'],
            [
                'amount' => 15000,
                'frequency' => 'monthly',
                'validity_days' => 30,
                'is_active' => true,
            ]
        );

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
    }
}
