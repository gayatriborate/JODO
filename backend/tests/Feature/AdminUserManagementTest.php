<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Profile;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminUserManagementTest extends TestCase
{
    use RefreshDatabase;

    private int $mobileSequence = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RoleSeeder::class);
    }

    public function test_active_super_admin_can_list_and_view_users_without_sensitive_fields(): void
    {
        $admin = $this->createAdmin();
        $user = $this->createUser('citizen@example.test');
        Profile::create([
            'user_id' => $user->id,
            'city' => 'Jaipur',
            'profession' => 'Teacher',
        ]);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/users')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.role.slug', 'registered-citizen')
            ->assertJsonPath('data.0.profile.city', 'Jaipur')
            ->assertJsonMissingPath('data.0.password')
            ->assertJsonMissingPath('data.0.remember_token')
            ->assertJsonMissingPath('data.0.tokens');

        $this->actingAs($admin, 'sanctum')
            ->getJson("/api/admin/users/{$user->id}")
            ->assertOk()
            ->assertJsonPath('data.email', 'citizen@example.test')
            ->assertJsonMissingPath('data.password');
    }

    public function test_user_apis_reject_guests_users_inactive_admins_and_unprivileged_roles(): void
    {
        $user = $this->createUser('citizen@example.test');
        $this->getJson('/api/admin/users')->assertUnauthorized();

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/admin/users')
            ->assertForbidden();

        $inactiveAdmin = $this->createAdmin(status: 'inactive');
        $this->actingAs($inactiveAdmin, 'sanctum')
            ->getJson('/api/admin/users')
            ->assertForbidden();

        $coordinator = $this->createAdmin(
            email: 'coordinator@example.test',
            roleSlug: 'community-coordinator'
        );
        $this->actingAs($coordinator, 'sanctum')
            ->getJson('/api/admin/users')
            ->assertOk();
    }

    public function test_search_filters_and_pagination_use_database_records(): void
    {
        $admin = $this->createAdmin();
        $users = [];
        for ($index = 1; $index <= 5; $index++) {
            $users[] = $this->createUser("citizen{$index}@example.test");
        }

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/users?per_page=2&page=2')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonPath('meta.last_page', 3)
            ->assertJsonPath('meta.total', 5);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/users?search=citizen4%40example.test')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.email', 'citizen4@example.test');

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/users?search=Test%20Citizen')
            ->assertOk()
            ->assertJsonPath('meta.total', 5);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/users?search=0000000004')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.email', 'citizen4@example.test');

        $inactiveUser = $this->createUser('inactive@example.test');
        $inactiveUser->update(['account_status' => 'inactive']);
        $inactiveUser->forceFill(['admin_verified_at' => now()])->save();

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/users?status=inactive&role=registered-citizen&verified=1')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.email', 'inactive@example.test');

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/users?status=inactive&role=registered-citizen&verified=0')
            ->assertOk()
            ->assertJsonPath('meta.total', 0);

        $this->assertNotEmpty($users);
    }

    public function test_status_updates_validate_values_and_prevent_self_deactivation(): void
    {
        $admin = $this->createAdmin();
        $user = $this->createUser('citizen@example.test');

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/users/{$user->id}/status", ['status' => 'inactive'])
            ->assertOk()
            ->assertJsonPath('data.account_status', 'inactive');
        $this->assertDatabaseHas('users', ['id' => $user->id, 'account_status' => 'inactive']);

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/users/{$user->id}/status", ['status' => 'suspended'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');

        $sameEmailUser = $this->createUser($admin->email);
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/users/{$sameEmailUser->id}/status", ['status' => 'inactive'])
            ->assertForbidden();
        $this->assertDatabaseHas('users', [
            'id' => $sameEmailUser->id,
            'account_status' => 'active',
        ]);
    }

    public function test_admin_verification_does_not_change_otp_verification_timestamps(): void
    {
        $admin = $this->createAdmin();
        $user = $this->createUser('citizen@example.test');
        $emailVerifiedAt = now()->subDays(3)->startOfSecond();
        $mobileVerifiedAt = now()->subDays(2)->startOfSecond();
        $user->forceFill([
            'email_verified_at' => $emailVerifiedAt,
            'mobile_verified_at' => $mobileVerifiedAt,
        ])->save();

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/users/{$user->id}/verification", ['verified' => true])
            ->assertOk()
            ->assertJsonPath('data.email_verified_at', $emailVerifiedAt->toISOString())
            ->assertJsonPath('data.mobile_verified_at', $mobileVerifiedAt->toISOString())
            ->assertJsonPath('data.admin_verified_at', fn ($value) => is_string($value));

        $user->refresh();
        $this->assertSame($emailVerifiedAt->toISOString(), $user->email_verified_at->toISOString());
        $this->assertSame($mobileVerifiedAt->toISOString(), $user->mobile_verified_at->toISOString());
        $this->assertNotNull($user->admin_verified_at);

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/users/{$user->id}/verification", ['verified' => false])
            ->assertOk();
        $this->assertNull($user->fresh()->admin_verified_at);

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/users/{$user->id}/verification", ['verified' => 'invalid'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('verified');
    }

    public function test_profile_edit_is_limited_and_email_change_clears_old_otp_verification(): void
    {
        $admin = $this->createAdmin();
        $user = $this->createUser('citizen@example.test');
        $user->forceFill(['email_verified_at' => now()->subDay()])->save();
        Profile::create(['user_id' => $user->id, 'city' => 'Jaipur']);
        $originalPassword = $user->password;
        $registeredCitizenRole = Role::where('slug', 'registered-citizen')->value('id');

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/users/{$user->id}", [
                'name' => 'Updated Citizen',
                'email' => 'updated@example.test',
                'city' => 'Udaipur',
                'profession' => 'Engineer',
                'role_id' => Role::where('slug', 'super-admin')->value('id'),
                'password' => 'attempted-password-change',
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Updated Citizen')
            ->assertJsonPath('data.email', 'updated@example.test')
            ->assertJsonPath('data.profile.city', 'Udaipur');

        $user->refresh();
        $this->assertSame((int) $registeredCitizenRole, $user->role_id);
        $this->assertSame($originalPassword, $user->password);
        $this->assertNull($user->email_verified_at);
        $this->assertDatabaseHas('profiles', [
            'user_id' => $user->id,
            'city' => 'Udaipur',
            'profession' => 'Engineer',
        ]);

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/users/{$user->id}", ['mobile' => 'not-a-number'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('mobile');
    }

    private function createAdmin(
        string $email = 'admin@example.test',
        string $roleSlug = 'super-admin',
        string $status = 'active'
    ): Admin {
        return Admin::create([
            'name' => 'Test Admin',
            'email' => $email,
            'password' => 'admin-password',
            'role_id' => Role::where('slug', $roleSlug)->value('id'),
            'status' => $status,
        ]);
    }

    private function createUser(string $email): User
    {
        $this->mobileSequence++;

        return User::create([
            'name' => 'Test Citizen',
            'email' => $email,
            'mobile' => str_pad((string) $this->mobileSequence, 10, '0', STR_PAD_LEFT),
            'password' => 'citizen-password',
            'role_id' => Role::where('slug', 'registered-citizen')->value('id'),
            'account_status' => 'active',
        ]);
    }
}
