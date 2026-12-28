<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    #[DataProvider('staffRoles')]
    public function test_staff_roles_can_view_the_dashboard(string $role, string $expectedProfile): void
    {
        $user = User::factory()->create(['role' => $role]);

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('roleProfile', $expectedProfile)
                ->has('stats'));
    }

    public static function staffRoles(): array
    {
        return [
            'admin' => ['admin', 'owner'],
            'owner' => ['owner', 'owner'],
            'manager' => ['manager', 'manager'],
            'reception' => ['reception', 'reception'],
            'trainer' => ['trainer', 'trainer'],
            'cashier' => ['cashier', 'cashier'],
            'auditor' => ['auditor', 'auditor'],
        ];
    }

    public function test_combined_trainer_and_reception_gets_desk_view(): void
    {
        $user = User::factory()->create([
            'role' => 'trainer',
            'extra_roles' => ['reception'],
        ]);

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('roleProfile', 'reception')
                ->where('trainerScoped', false)
                ->where('canCheckIn', true));
    }

    public function test_pure_trainer_gets_trainer_scoped_dashboard(): void
    {
        $user = User::factory()->create(['role' => 'trainer']);

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('roleProfile', 'trainer')
                ->where('trainerScoped', true)
                ->where('canCheckIn', true)
                ->where('canViewSubscriptions', false));
    }

    public function test_cashier_cannot_use_check_in_endpoint(): void
    {
        $user = User::factory()->create(['role' => 'cashier']);

        $this->actingAs($user)
            ->postJson('/dashboard/check-in', ['identifier' => 'TEST-1'])
            ->assertForbidden();
    }

    public function test_reception_can_use_check_in_endpoint(): void
    {
        $user = User::factory()->create(['role' => 'reception']);

        $this->actingAs($user)
            ->postJson('/dashboard/check-in', ['identifier' => 'UNKNOWN-999'])
            ->assertUnprocessable();
    }
}
