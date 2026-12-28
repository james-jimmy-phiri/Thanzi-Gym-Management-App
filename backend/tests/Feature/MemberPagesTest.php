<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class MemberPagesTest extends TestCase
{
    use RefreshDatabase;

    private function memberUser(): User
    {
        \App\Models\GymProfile::query()->create(['name' => 'Test Gym']);

        $member = Member::query()->create([
            'member_number' => 'TM-0001',
            'qr_token' => (string) Str::uuid(),
            'first_name' => 'Test',
            'last_name' => 'Member',
            'phone' => '+265990000001',
            'joined_on' => today(),
            'status' => 'active',
        ]);

        return User::factory()->create([
            'role' => 'member',
            'member_id' => $member->id,
            'must_change_password' => false,
        ]);
    }

    public function test_member_can_view_all_member_pages(): void
    {
        $user = $this->memberUser();

        foreach (['/me', '/about', '/bookings', '/classes', '/classes/aerobics', '/trainers', '/profile'] as $url) {
            $response = $this->actingAs($user)->get($url);
            $this->assertSame(200, $response->status(), "GET {$url} failed with {$response->status()}");
        }
    }

    public function test_member_dashboard_redirects_to_me(): void
    {
        $user = $this->memberUser();

        $this->actingAs($user)->get('/dashboard')->assertRedirect('/me');
    }

    public function test_member_api_endpoints_respond(): void
    {
        $user = $this->memberUser();

        \Laravel\Sanctum\Sanctum::actingAs($user);

        foreach ([
            '/api/v1/client/dashboard',
            '/api/v1/client/profile',
            '/api/v1/bookings',
            '/api/v1/classes',
            '/api/v1/trainers',
            '/api/v1/plans',
        ] as $url) {
            $response = $this->getJson($url);
            $this->assertSame(200, $response->status(), "GET {$url} failed with {$response->status()}: ".$response->getContent());
        }
    }

    public function test_member_cannot_access_staff_pages(): void
    {
        $user = $this->memberUser();

        $this->actingAs($user)->get('/members')->assertForbidden();
        $this->actingAs($user)->get('/staff')->assertForbidden();
        $this->actingAs($user)->get('/logs')->assertForbidden();
        $this->actingAs($user)->get('/settings')->assertForbidden();
        $this->actingAs($user)->get('/attendance')->assertForbidden();
    }
}
