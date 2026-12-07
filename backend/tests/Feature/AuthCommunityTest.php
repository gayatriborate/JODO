<?php

namespace Tests\Feature;

use App\Models\Community;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthCommunityTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RoleSeeder::class);
        $this->seed(\Database\Seeders\CommunitySeeder::class);
    }

    public function test_user_can_register_login_and_logout(): void
    {
        $registration = $this->postJson('/api/register', [
            'fullName' => 'Test Citizen',
            'email' => 'citizen@example.com',
            'mobile' => '9876543210',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'state' => 'Rajasthan',
            'district' => 'Jaipur',
            'city' => 'Jaipur',
            'profession' => 'Teacher',
            'language' => 'Hindi',
            'terms' => true,
            'privacy' => true,
        ]);

        $registration->assertCreated()->assertJsonPath('user.email', 'citizen@example.com');

        $this->postJson('/api/logout')->assertOk();

        $login = $this->postJson('/api/login', [
            'identifier' => '9876543210',
            'password' => 'password123',
        ]);

        $login->assertOk()->assertJsonPath('user.mobile', '9876543210');
        $this->getJson('/api/user')->assertOk()->assertJsonPath('user.name', 'Test Citizen');
        $this->postJson('/api/logout')->assertOk();
    }

    public function test_duplicate_email_and_mobile_are_rejected(): void
    {
        $role = Role::where('slug', 'registered-citizen')->first();
        User::factory()->create([
            'email' => 'duplicate@example.com',
            'mobile' => '9876543211',
            'role_id' => $role->id,
        ]);

        $this->postJson('/api/register', [
            'fullName' => 'Duplicate Citizen',
            'email' => 'duplicate@example.com',
            'mobile' => '9876543211',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'state' => 'Rajasthan',
            'district' => 'Jaipur',
            'city' => 'Jaipur',
            'terms' => true,
            'privacy' => true,
        ])->assertStatus(422)->assertJsonValidationErrors(['email', 'mobile']);
    }

   public function test_guest_cannot_join_and_join_rule_is_enforced(): void
{
    $kisan = Community::where('slug', 'kisan-jodo')->firstOrFail();
    $yuva = Community::where('slug', 'yuva-jodo')->firstOrFail();

    // Guest cannot join a community.
    $this->postJson("/api/communities/{$kisan->id}/join")
        ->assertUnauthorized();

    $role = Role::where('slug', 'registered-citizen')->first();

    $user = User::factory()->create([
        'role_id' => $role->id,
    ]);

    $this->actingAs($user, 'sanctum');

    // First community join is free.
    $this->postJson("/api/communities/{$kisan->id}/join")
        ->assertOk();

    // Second community requires payment approval.
    $this->postJson("/api/communities/{$yuva->id}/join")
        ->assertStatus(403)
        ->assertJsonFragment([
            'payment_required' => true,
        ]);

    // Leaving the first community does not reset free-join history.
    $this->deleteJson('/api/communities/leave')
        ->assertOk();

    // Second community still requires payment.
    $this->postJson("/api/communities/{$yuva->id}/join")
        ->assertStatus(403)
        ->assertJsonFragment([
            'payment_required' => true,
        ]);
}

    public function test_inactive_community_cannot_be_joined(): void
    {
        $community = Community::where('slug', 'kisan-jodo')->firstOrFail();
        $community->update(['status' => 'inactive']);

        $role = Role::where('slug', 'registered-citizen')->first();
        $user = User::factory()->create(['role_id' => $role->id]);

        $this->actingAs($user, 'sanctum')
            ->postJson("/api/communities/{$community->id}/join")
            ->assertStatus(422)
            ->assertJsonFragment(['message' => 'This community is inactive.']);
    }

    public function test_capacitor_and_website_origins_receive_cors_headers(): void
    {
        foreach (['http://localhost', 'https://localhost', 'capacitor://localhost', 'http://localhost:5173'] as $origin) {
            $this->withHeaders(['Origin' => $origin])
                ->getJson('/api/communities')
                ->assertOk()
                ->assertHeader('Access-Control-Allow-Origin', $origin)
                ->assertHeader('Access-Control-Allow-Credentials', 'true');

            $this->call('OPTIONS', '/api/login/send-otp', [], [], [], [
                'HTTP_ORIGIN' => $origin,
                'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'POST',
                'HTTP_ACCESS_CONTROL_REQUEST_HEADERS' => 'content-type',
            ])
                ->assertNoContent()
                ->assertHeader('Access-Control-Allow-Origin', $origin)
                ->assertHeader('Access-Control-Allow-Credentials', 'true');
        }
    }
}
