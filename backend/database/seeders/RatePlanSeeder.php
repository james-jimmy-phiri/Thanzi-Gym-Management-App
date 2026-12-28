<?php

namespace Database\Seeders;

use App\Models\RatePlan;
use Illuminate\Database\Seeder;

class RatePlanSeeder extends Seeder
{
    /**
     * Default gym rate plans (FR-M4-01/02). Existing plans are never
     * overwritten — amounts and conditions remain editable by managers.
     */
    public function run(): void
    {
        $plans = [
            [
                'name' => 'Daily Pass',
                'amount' => 3000,
                'frequency' => 'daily',
                'validity_days' => 1,
                'conditions' => 'Single-day access. Valid from check-in time until one minute before the same time the next day.',
            ],
            [
                'name' => 'Weekly Plan',
                'amount' => 15000,
                'frequency' => 'weekly',
                'validity_days' => 7,
                'conditions' => 'Seven days of access from the subscription date/time.',
            ],
            [
                'name' => 'Monthly Unlimited',
                'amount' => 45000,
                'frequency' => 'monthly',
                'validity_days' => 30,
                'conditions' => 'One month of access, ending the day before the same date next month.',
            ],
        ];

        foreach ($plans as $plan) {
            RatePlan::query()->firstOrCreate(
                ['name' => $plan['name']],
                [...$plan, 'is_active' => true]
            );
        }
    }
}
