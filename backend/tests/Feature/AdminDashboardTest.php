<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Community;
use App\Models\CommunityMember;
use App\Models\District;
use App\Models\Role;
use App\Models\State;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class AdminDashboardTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RoleSeeder::class);
    }

    public function test_dashboard_and_admin_identity_require_an_active_admin_token(): void
    {
        $this->getJson('/api/admin/dashboard')->assertUnauthorized();

        $roleId = Role::where('slug', 'registered-citizen')->value('id');
        $adminRoleId = Role::where('slug', 'super-admin')->value('id');

        $admin = Admin::create([
            'name' => 'Dashboard Admin',
            'email' => 'admin@example.test',
            'password' => 'admin-password',
            'role_id' => $adminRoleId,
            'status' => 'active',
        ]);
        $citizen = $this->createUser($roleId, 'citizen@example.test', 'active');

        $this->actingAs($citizen, 'sanctum')
            ->getJson('/api/admin/me')
            ->assertForbidden();

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/me')
            ->assertOk()
            ->assertJsonPath('admin.email', 'admin@example.test');

        $admin->update(['status' => 'inactive']);
        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/dashboard')
            ->assertForbidden();
    }

    public function test_admin_logout_revokes_the_current_admin_token(): void
    {
        $adminRoleId = Role::where('slug', 'super-admin')->value('id');
        $admin = Admin::create([
            'name' => 'Dashboard Admin',
            'email' => 'admin@example.test',
            'password' => 'admin-password',
            'role_id' => $adminRoleId,
            'status' => 'active',
        ]);
        $token = $admin->createToken('dashboard-test')->plainTextToken;

        $this->withToken($token)
            ->postJson('/api/admin/logout')
            ->assertOk();

        $this->assertDatabaseMissing('personal_access_tokens', [
            'token' => hash('sha256', $token),
        ]);
    }

    public function test_temporary_admin_can_read_identity_and_change_password_before_dashboard_access(): void
    {
        $roleId = Role::where('slug', 'super-admin')->value('id');
        $admin = Admin::create([
            'name' => 'Temporary Admin',
            'email' => 'temporary@example.test',
            'password' => 'temporary-password',
            'role_id' => $roleId,
            'status' => 'active',
            'must_change_password' => true,
        ]);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/me')
            ->assertOk()
            ->assertJsonPath('admin.must_change_password', true);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/dashboard')
            ->assertStatus(428)
            ->assertJsonPath('must_change_password', true);

        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/admin/change-password', [
                'current_password' => 'temporary-password',
                'password' => 'new-secure-password',
                'password_confirmation' => 'new-secure-password',
            ])
            ->assertOk()
            ->assertJsonPath('must_change_password', false);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/dashboard')
            ->assertOk();
    }

    public function test_dashboard_returns_database_statistics_registrations_and_activities(): void
    {
        $adminRoleId = Role::where('slug', 'super-admin')->value('id');
        $citizenRoleId = Role::where('slug', 'registered-citizen')->value('id');
        $admin = Admin::create([
            'name' => 'Dashboard Admin',
            'email' => 'admin@example.test',
            'password' => 'admin-password',
            'role_id' => $adminRoleId,
            'status' => 'active',
        ]);

        $verifiedUser = $this->createUser(
            $citizenRoleId,
            'verified@example.test',
            'active',
            now()
        );
        $this->createUser($citizenRoleId, 'inactive@example.test', 'inactive');

        $community = Community::create([
            'name' => 'Test Community',
            'slug' => 'test-community',
            'description' => 'Dashboard test community',
            'status' => 'active',
        ]);

        DB::table('events')->insert([
            'community_id' => $community->id,
            'title' => 'Test Event',
            'starts_at' => now(),
            'status' => 'published',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        DB::table('events')->insert([
            'title' => 'Deleted Event',
            'starts_at' => now(),
            'status' => 'draft',
            'created_at' => now(),
            'updated_at' => now(),
            'deleted_at' => now(),
        ]);

        DB::table('civic_issues')->insert([
            'tracking_id' => 'ISSUE-TEST-1',
            'user_id' => $verifiedUser->id,
            'title' => 'Test Issue',
            'category' => 'Roads',
            'description' => 'Dashboard test issue',
            'status' => 'resolved',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        DB::table('audit_logs')->insert([
            'user_id' => $verifiedUser->id,
            'action' => 'Registered',
            'entity_type' => 'user',
            'entity_id' => $verifiedUser->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/dashboard')
            ->assertOk()
            ->assertJsonPath('data.statistics.total_users', 2)
            ->assertJsonPath('data.statistics.active_users', 1)
            ->assertJsonPath('data.statistics.inactive_users', 1)
            ->assertJsonPath('data.statistics.verified_users', 1)
            ->assertJsonPath('data.statistics.total_communities', 1)
            ->assertJsonPath('data.statistics.total_events', 1)
            ->assertJsonPath('data.statistics.total_issues', 1)
            ->assertJsonPath('data.statistics.resolved_issues', 1)
            ->assertJsonCount(2, 'data.recent_registrations')
            ->assertJsonPath('data.recent_activities.0.action', 'Registered')
            ->assertJsonMissingPath('data.recent_registrations.0.password');
    }

    public function test_state_dashboard_scopes_communities_events_members_and_activity(): void
    {
        $stateRoleId = Role::where('slug', 'state-administrator')->value('id');
        $citizenRoleId = Role::where('slug', 'registered-citizen')->value('id');
        $assignedState = State::create(['name' => 'Assigned State', 'code' => 'AS']);
        $otherState = State::create(['name' => 'Other State', 'code' => 'OS']);
        $district = District::create([
            'name' => 'Assigned District',
            'state_id' => $assignedState->id,
        ]);
        $admin = Admin::create([
            'name' => 'State Admin',
            'email' => 'state-admin@example.test',
            'password' => 'admin-password',
            'role_id' => $stateRoleId,
            'status' => 'active',
            'state_id' => $assignedState->id,
        ]);

        $assignedUser = $this->createUser($citizenRoleId, 'in-state@example.test', 'active');
        $otherUser = $this->createUser($citizenRoleId, 'out-state@example.test', 'active');
        DB::table('profiles')->insert([
            [
                'user_id' => $assignedUser->id,
                'state_id' => $assignedState->id,
                'district_id' => $district->id,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'user_id' => $otherUser->id,
                'state_id' => $otherState->id,
                'district_id' => null,
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);

        $assignedCommunity = Community::create([
            'name' => 'Assigned Community',
            'slug' => 'assigned-community',
            'status' => 'active',
            'state_id' => $assignedState->id,
            'district_id' => $district->id,
        ]);
        $otherCommunity = Community::create([
            'name' => 'Other Community',
            'slug' => 'other-community',
            'status' => 'active',
            'state_id' => $otherState->id,
        ]);
        CommunityMember::create([
            'user_id' => $assignedUser->id,
            'community_id' => $assignedCommunity->id,
        ]);
        CommunityMember::create([
            'user_id' => $otherUser->id,
            'community_id' => $otherCommunity->id,
        ]);
        foreach ([$assignedCommunity, $otherCommunity] as $community) {
            DB::table('events')->insert([
                'community_id' => $community->id,
                'title' => 'Scoped Event',
                'starts_at' => now(),
                'status' => 'published',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
        foreach ([
            [$assignedCommunity, 'Assigned announcement'],
            [$otherCommunity, 'Out-of-state announcement'],
        ] as [$community, $title]) {
            DB::table('announcements')->insert([
                'community_id' => $community->id,
                'title' => $title,
                'description' => $title,
                'status' => 'published',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
        DB::table('civic_issues')->insert([
            [
                'tracking_id' => 'ISSUE-AS-1',
                'user_id' => $assignedUser->id,
                'state_id' => $assignedState->id,
                'district_id' => $district->id,
                'title' => 'Assigned issue',
                'category' => 'Roads',
                'description' => 'Assigned issue',
                'status' => 'submitted',
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'tracking_id' => 'ISSUE-OS-1',
                'user_id' => $otherUser->id,
                'state_id' => $otherState->id,
                'district_id' => null,
                'title' => 'Out-of-state issue',
                'category' => 'Roads',
                'description' => 'Out-of-state issue',
                'status' => 'submitted',
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);
        DB::table('audit_logs')->insert([
            'user_id' => $otherUser->id,
            'action' => 'Out-of-state activity',
            'entity_type' => 'user',
            'entity_id' => $otherUser->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/dashboard')
            ->assertOk()
            ->assertJsonPath('data.statistics.total_users', 1)
            ->assertJsonPath('data.statistics.total_districts', 1)
            ->assertJsonPath('data.statistics.total_communities', 1)
            ->assertJsonPath('data.statistics.total_community_members', 1)
            ->assertJsonPath('data.statistics.total_events', 1)
            ->assertJsonCount(1, 'data.recent_registrations')
            ->assertJsonCount(0, 'data.recent_activities')
            ->assertJsonMissingPath('data.statistics.total_administrators')
            ->assertJsonMissingPath('data.statistics.pending_payments');

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/communities')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('summary.total', 1)
            ->assertJsonPath('data.0.slug', 'assigned-community');

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/events')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('summary.total', 1)
            ->assertJsonPath('communities.0.id', $assignedCommunity->id);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/issues')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('summary.total', 1)
            ->assertJsonPath('data.0.tracking_id', 'ISSUE-AS-1');

        $this->actingAs($admin, 'sanctum')
            ->getJson("/api/admin/communities/{$assignedCommunity->id}/announcements")
            ->assertOk();

        $this->actingAs($admin, 'sanctum')
            ->getJson("/api/admin/communities/{$otherCommunity->id}/announcements")
            ->assertForbidden();
    }

    public function test_community_coordinator_dashboard_and_announcements_are_limited_to_assigned_community(): void
    {
        $coordinatorRoleId = Role::where('slug', 'community-coordinator')->value('id');
        $assignedCommunity = Community::create([
            'name' => 'Coordinator Community',
            'slug' => 'coordinator-community',
            'status' => 'active',
        ]);
        $otherCommunity = Community::create([
            'name' => 'Other Coordinator Community',
            'slug' => 'other-coordinator-community',
            'status' => 'active',
        ]);
        $admin = Admin::create([
            'name' => 'Community Coordinator',
            'email' => 'community-coordinator@example.test',
            'password' => 'admin-password',
            'role_id' => $coordinatorRoleId,
            'status' => 'active',
            'community_id' => $assignedCommunity->id,
        ]);
        DB::table('announcements')->insert([
            [
                'community_id' => $assignedCommunity->id,
                'title' => 'Assigned announcement',
                'description' => 'Assigned announcement',
                'status' => 'published',
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'community_id' => $otherCommunity->id,
                'title' => 'Other announcement',
                'description' => 'Other announcement',
                'status' => 'published',
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/dashboard')
            ->assertOk()
            ->assertJsonPath('data.statistics.total_communities', 1)
            ->assertJsonPath('data.statistics.total_announcements', 1)
            ->assertJsonPath('data.statistics.total_events', 0)
            ->assertJsonMissingPath('data.recent_registrations.0.email');

        $this->actingAs($admin, 'sanctum')
            ->getJson("/api/admin/communities/{$assignedCommunity->id}/announcements")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Assigned announcement');

        $this->actingAs($admin, 'sanctum')
            ->getJson("/api/admin/communities/{$otherCommunity->id}/announcements")
            ->assertForbidden();
    }

    public function test_district_dashboard_and_user_community_lists_exclude_other_district_data(): void
    {
        $districtRoleId = Role::where('slug', 'district-administrator')->value('id');
        $citizenRoleId = Role::where('slug', 'registered-citizen')->value('id');
        $state = State::create(['name' => 'District Scope State', 'code' => 'DSS']);
        $assignedDistrict = District::create([
            'name' => 'Assigned District',
            'state_id' => $state->id,
        ]);
        $otherDistrict = District::create([
            'name' => 'Other District',
            'state_id' => $state->id,
        ]);
        $admin = Admin::create([
            'name' => 'District Admin',
            'email' => 'district-admin@example.test',
            'password' => 'admin-password',
            'role_id' => $districtRoleId,
            'status' => 'active',
            'state_id' => $state->id,
            'district_id' => $assignedDistrict->id,
        ]);
        $assignedUser = $this->createUser($citizenRoleId, 'in-district@example.test', 'active');
        $otherUser = $this->createUser($citizenRoleId, 'out-district@example.test', 'active');
        DB::table('profiles')->insert([
            [
                'user_id' => $assignedUser->id,
                'state_id' => $state->id,
                'district_id' => $assignedDistrict->id,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'user_id' => $otherUser->id,
                'state_id' => $state->id,
                'district_id' => $otherDistrict->id,
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);
        $assignedCommunity = Community::create([
            'name' => 'Assigned District Community',
            'slug' => 'assigned-district-community',
            'status' => 'active',
            'state_id' => $state->id,
            'district_id' => $assignedDistrict->id,
        ]);
        $otherCommunity = Community::create([
            'name' => 'Other District Community',
            'slug' => 'other-district-community',
            'status' => 'active',
            'state_id' => $state->id,
            'district_id' => $otherDistrict->id,
        ]);
        CommunityMember::create([
            'user_id' => $assignedUser->id,
            'community_id' => $assignedCommunity->id,
        ]);
        CommunityMember::create([
            'user_id' => $otherUser->id,
            'community_id' => $otherCommunity->id,
        ]);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/dashboard')
            ->assertOk()
            ->assertJsonPath('data.statistics.total_users', 1)
            ->assertJsonPath('data.statistics.total_communities', 1)
            ->assertJsonPath('data.statistics.total_community_members', 1);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/users')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.email', 'in-district@example.test');

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/communities')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('summary.total', 1);

        $this->actingAs($admin, 'sanctum')
            ->getJson("/api/admin/communities/{$otherCommunity->id}")
            ->assertForbidden();
    }

    private function createUser(
        int $roleId,
        string $email,
        string $status,
        mixed $emailVerifiedAt = null
    ): User {
        $user = User::create([
            'name' => 'Test User',
            'email' => $email,
            'mobile' => substr(md5($email), 0, 10),
            'password' => 'user-password',
            'role_id' => $roleId,
            'account_status' => $status,
        ]);

        if ($emailVerifiedAt !== null) {
            $user->forceFill(['email_verified_at' => $emailVerifiedAt])->save();
        }

        return $user;
    }
}
