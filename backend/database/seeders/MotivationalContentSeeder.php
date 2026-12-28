<?php

namespace Database\Seeders;

use App\Models\MotivationalContent;
use Illuminate\Database\Seeder;

class MotivationalContentSeeder extends Seeder
{
    /**
     * Seed the motivational image/text pool shown to members on app open.
     */
    public function run(): void
    {
        $items = [
            ['title' => 'Every rep counts', 'body' => 'The work you put in today is the body you will thank yourself for tomorrow. Keep going.'],
            ['title' => 'One more set', 'body' => 'You are already stronger than you were yesterday. Do not stop before the magic happens.'],
            ['title' => 'Progress over perfection', 'body' => 'Small improvements every day add up to extraordinary results. Trust the process.'],
            ['title' => 'Discipline beats motivation', 'body' => 'Motivation gets you started; discipline keeps you going. Your future self is watching.'],
            ['title' => 'Stronger every visit', 'body' => 'Every workout is a deposit in your health account. Make today count.'],
            ['title' => 'Consistency is key', 'body' => 'You do not have to be extreme, just consistent. Keep showing up.'],
            ['title' => 'Your only rival', 'body' => 'The only person you need to beat is who you were yesterday. You are winning.'],
            ['title' => 'Health is wealth', 'body' => 'A strong body builds a strong mind. Invest in yourself every single day.'],
            ['title' => 'No days off mindset', 'body' => 'Rest is part of training. Recovery today means more gains tomorrow.'],
            ['title' => 'Push your limits', 'body' => 'Pain is temporary, pride is forever. Step outside your comfort zone today.'],
        ];

        $order = 0;
        foreach ($items as $item) {
            MotivationalContent::firstOrCreate(
                ['title' => $item['title']],
                [
                    'body' => $item['body'],
                    'category' => 'general',
                    'is_active' => true,
                    'sort_order' => $order++,
                ]
            );
        }
    }
}
