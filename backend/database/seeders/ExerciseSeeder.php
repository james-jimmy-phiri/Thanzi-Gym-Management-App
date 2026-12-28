<?php

namespace Database\Seeders;

use App\Models\Exercise;
use Illuminate\Database\Seeder;

class ExerciseSeeder extends Seeder
{
    /**
     * Exercise library grouped by body-part category.
     */
    public function run(): void
    {
        $library = [
            'Chest' => [
                ['Barbell Bench Press', 'Pectoralis major', 'Lie on a flat bench, grip bar slightly wider than shoulders, lower to chest and press up.'],
                ['Incline Dumbbell Press', 'Upper chest', 'Set bench to 30-45 degrees, press dumbbells from chest height upward.'],
                ['Dumbbell Fly', 'Pectoralis major', 'Lie flat holding dumbbells above chest, lower in an arc and bring together.'],
                ['Push-Up', 'Chest, triceps, shoulders', 'Hands shoulder-width, lower chest to floor and push up keeping a straight body line.'],
                ['Cable Crossover', 'Pectoralis major', 'Set pulleys high, step forward and cross arms in front of the chest.'],
                ['Machine Chest Press', 'Pectoralis major', 'Adjust seat so handles align with mid-chest, press forward and control the return.'],
            ],
            'Back' => [
                ['Barbell Row', 'Latissimus dorsi, rhomboids', 'Hinge forward with flat back, pull bar to lower ribs keeping elbows close.'],
                ['Lat Pulldown', 'Latissimus dorsi', 'Grip bar wide, pull to upper chest while leaning back slightly.'],
                ['Seated Cable Row', 'Middle back', 'Sit tall, pull handle to abdomen squeezing shoulder blades together.'],
                ['Deadlift', 'Erector spinae, glutes, hamstrings', 'Bar over mid-foot, hinge and extend hips while keeping the back flat.'],
                ['Pull-Up', 'Latissimus dorsi, biceps', 'Hang from a bar, pull chest toward the bar and lower with control.'],
                ['Single-Arm Dumbbell Row', 'Latissimus dorsi', 'Brace one hand on a bench, row the dumbbell to your hip.'],
            ],
            'Shoulders' => [
                ['Overhead Press', 'Deltoids', 'Press a barbell or dumbbells from shoulder height to overhead.'],
                ['Lateral Raise', 'Lateral deltoid', 'Raise dumbbells out to the sides to shoulder height.'],
                ['Rear Delt Fly', 'Rear deltoid', 'Hinge forward and fly dumbbells out to the sides.'],
                ['Arnold Press', 'Deltoids', 'Rotate dumbbells while pressing overhead from a palms-facing position.'],
            ],
            'Biceps' => [
                ['Barbell Curl', 'Biceps brachii', 'Curl the bar to shoulder height without swinging the body.'],
                ['Dumbbell Curl', 'Biceps brachii', 'Curl dumbbells alternately or together, palms up.'],
                ['Hammer Curl', 'Biceps, brachialis', 'Curl dumbbells with palms facing each other.'],
                ['Preacher Curl', 'Biceps brachii', 'Rest upper arms on the pad and curl the weight up.'],
                ['Incline Dumbbell Curl', 'Biceps brachii', 'Curl on an incline bench to lengthen the muscle.'],
            ],
            'Triceps' => [
                ['Tricep Pushdown', 'Triceps', 'Push a rope or bar down from the pulley, elbows pinned to your sides.'],
                ['Overhead Tricep Extension', 'Triceps', 'Extend a dumbbell or cable overhead behind your head.'],
                ['Close-Grip Bench Press', 'Triceps, chest', 'Bench press with hands shoulder-width apart.'],
                ['Diamond Push-Up', 'Triceps', 'Place hands together in a diamond shape and lower to the floor.'],
            ],
            'Legs' => [
                ['Barbell Squat', 'Quadriceps, glutes', 'Bar on upper back, squat below parallel and drive up through the heels.'],
                ['Leg Press', 'Quadriceps, glutes', 'Push the platform away until legs are extended, control the return.'],
                ['Romanian Deadlift', 'Hamstrings, glutes', 'Hinge at the hips with soft knees, lowering the bar down the thighs.'],
                ['Lunges', 'Quadriceps, glutes', 'Step forward and lower until both knees bend at 90 degrees.'],
                ['Leg Curl', 'Hamstrings', 'Lie face down and curl the pad toward your glutes.'],
                ['Calf Raise', 'Gastrocnemius', 'Rise onto the balls of your feet and lower with control.'],
            ],
            'Core' => [
                ['Plank', 'Abdominals, stabilisers', 'Hold a straight body line on forearms and toes for time.'],
                ['Crunch', 'Rectus abdominis', 'Lie on your back, knees bent, and curl shoulders off the floor.'],
                ['Russian Twist', 'Obliques', 'Sit leaning back, twist torso side to side with or without weight.'],
                ['Hanging Leg Raise', 'Lower abdominals', 'Hang from a bar and raise knees or legs to hip height.'],
                ['Mountain Climber', 'Core, cardio', 'In a push-up position, drive knees toward chest alternately.'],
            ],
            'Cardio' => [
                ['Treadmill Run', 'Full body endurance', 'Set a comfortable pace and sustain it for the target duration.'],
                ['Rowing Machine', 'Full body endurance', 'Drive with legs, lean back, pull handle to chest.'],
                ['Jump Rope', 'Cardiovascular, calves', 'Skip with a steady rhythm, alternating feet.'],
                ['Cycling', 'Quads, cardiovascular', 'Maintain cadence and resistance for the target duration.'],
                ['Burpee', 'Full body, conditioning', 'Squat down, kick back to a plank, return and jump up.'],
            ],
        ];

        $order = 0;
        foreach ($library as $category => $exercises) {
            foreach ($exercises as [$name, $muscle, $description]) {
                Exercise::firstOrCreate(
                    ['name' => $name],
                    [
                        'category' => $category,
                        'muscle_group' => $muscle,
                        'description' => $description,
                        'is_active' => true,
                        'sort_order' => $order++,
                    ]
                );
            }
        }
    }
}
