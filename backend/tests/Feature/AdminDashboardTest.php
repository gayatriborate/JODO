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

    public function test_every_administrator_login_me_dashboard_and_management_list_returns_exact_dynamic_scope(): void
    {
        $gujarat = State::create(['name' => 'Gujarat']);
        $maharashtra = State::create(['name' => 'Maharashtra']);
        $pune = District::create(['state_id' => $maharashtra->id, 'name' => 'Pune']);
        $nashik = District::create(['state_id' => $maharashtra->id, 'name' => 'Nashik']);
        $puneCommunity = Community::create([
            'name' => 'Shivajinagar Circle',
            'slug' => 'shivajinagar-circle',
            'status' => 'active',
            'state_id' => $maharashtra->id,
            'district_id' => $pune->id,
        ]);

        $accounts = [
            [
                'role' => 'super-admin',
                'email' => 'super-scope@example.test',
                'expected' => 'Platform-wide Access',
                'assigned' => true,
            ],
            [
                'role' => 'national-administrator',
                'email' => 'national-scope@example.test',
                'expected' => 'National Scope: India',
                'assigned' => true,
            ],
            [
                'role' => 'state-administrator',
                'email' => 'gujarat-state@example.test',
                'state_id' => $gujarat->id,
                'expected' => 'State Scope: Gujarat, India',
                'assigned' => true,
            ],
            [
                'role' => 'state-administrator',
                'email' => 'maharashtra-state@example.test',
                'state_id' => $maharashtra->id,
                'expected' => 'State Scope: Maharashtra, India',
                'assigned' => true,
            ],
            [
                'role' => 'district-administrator',
                'email' => 'pune-district@example.test',
                'state_id' => $maharashtra->id,
                'district_id' => $pune->id,
                'expected' => 'District Scope: Pune, Maharashtra, India',
                'assigned' => true,
            ],
            [
                'role' => 'district-administrator',
                'email' => 'nashik-district@example.test',
                'state_id' => $maharashtra->id,
                'district_id' => $nashik->id,
                'expected' => 'District Scope: Nashik, Maharashtra, India',
                'assigned' => true,
            ],
            [
                'role' => 'community-coordinator',
                'email' => 'pune-coord@example.test',
                'state_id' => $maharashtra->id,
                'district_id' => $pune->id,
                'community_id' => $puneCommunity->id,
                'expected' => 'Community Scope: Shivajinagar Circle, Pune, Maharashtra, India',
                'assigned' => true,
            ],
            [
                'role' => 'state-administrator',
                'email' => 'unassigned-state@example.test',
                'expected' => 'Scope not assigned',
                'assigned' => false,
            ],
            [
                'role' => 'district-administrator',
                'email' => 'unassigned-district@example.test',
                'expected' => 'Scope not assigned',
                'assigned' => false,
            ],
        ];

        $createdAdmins = [];
        foreach ($accounts as $idx => $spec) {
            $admin = Admin::create([
                'name' => 'Admin ' . ($idx + 1),
                'email' => $spec['email'],
                'username' => 'scope_admin_' . ($idx + 1),
                'password' => 'StrongPass123!',
                'role_id' => Role::where('slug', $spec['role'])->value('id'),
                'state_id' => $spec['state_id'] ?? null,
                'district_id' => $spec['district_id'] ?? null,
                'community_id' => $spec['community_id'] ?? null,
                'status' => 'active',
                'must_change_password' => false,
                'password_changed_at' => now(),
            ]);
            $createdAdmins[$spec['email']] = $admin;

            // Verify immediate login payload
            $loginRes = $this->postJson('/api/admin/login', [
                'identifier' => $spec['email'],
                'password' => 'StrongPass123!',
            ])->assertOk()
                ->assertJsonPath('admin.assigned_scope.label', $spec['expected'])
                ->assertJsonPath('admin.assigned_scope.assigned', $spec['assigned']);

            $token = $loginRes->json('token');
            $this->app['auth']->forgetGuards();

            // Verify /api/admin/me on refresh
            $this->withToken($token)
                ->getJson('/api/admin/me')
                ->assertOk()
                ->assertJsonPath('admin.assigned_scope.label', $spec['expected'])
                ->assertJsonPath('admin.assigned_scope.assigned', $spec['assigned']);

            // Verify /api/admin/dashboard displays only own scope
            $this->withToken($token)
                ->getJson('/api/admin/dashboard')
                ->assertOk()
                ->assertJsonPath('data.assigned_scope.label', $spec['expected'])
                ->assertJsonPath('data.assigned_scope.assigned', $spec['assigned']);

            $this->app['auth']->forgetGuards();
        }

        // Verify Administrator Management table (/api/admin/admins) excludes logged-in superAdmin and carries assigned_scope for others
        $this->app['auth']->forgetGuards();
        $superAdmin = $createdAdmins['super-scope@example.test'];
        $listRes = $this->actingAs($superAdmin, 'sanctum')
            ->getJson('/api/admin/admins')
            ->assertOk();

        $byEmail = collect($listRes->json('data'))->keyBy('email');
        $this->assertFalse($byEmail->has('super-scope@example.test'));
        foreach ($accounts as $spec) {
            if ($spec['email'] === 'super-scope@example.test') {
                continue;
            }
            $this->assertSame(
                $spec['expected'],
                $byEmail[$spec['email']]['assigned_scope']['label'] ?? null
            );
            $this->assertSame(
                $spec['assigned'],
                $byEmail[$spec['email']]['assigned_scope']['assigned'] ?? null
            );
        }

        // Verify Gujarat State Admin excludes self and sees only Gujarat child admins, not Maharashtra/Pune/Nashik
        $ahmedabad = District::create(['state_id' => $gujarat->id, 'name' => 'Ahmedabad']);
        Admin::create([
            'name' => 'Ahmedabad District Admin',
            'email' => 'ahmedabad-district@example.test',
            'username' => 'ahmedabad_district_admin',
            'password' => 'StrongPass123!',
            'role_id' => Role::where('slug', 'district-administrator')->value('id'),
            'state_id' => $gujarat->id,
            'district_id' => $ahmedabad->id,
            'status' => 'active',
            'must_change_password' => false,
            'password_changed_at' => now(),
        ]);

        $this->app['auth']->forgetGuards();
        $gujaratList = $this->actingAs($createdAdmins['gujarat-state@example.test'], 'sanctum')
            ->getJson('/api/admin/admins')
            ->assertOk();
        $gujaratEmails = collect($gujaratList->json('data'))->pluck('email')->all();
        $this->assertNotContains('gujarat-state@example.test', $gujaratEmails);
        $this->assertContains('ahmedabad-district@example.test', $gujaratEmails);
        $this->assertNotContains('maharashtra-state@example.test', $gujaratEmails);
        $this->assertNotContains('pune-district@example.test', $gujaratEmails);
        $this->assertNotContains('nashik-district@example.test', $gujaratEmails);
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

    public function test_super_admin_dashboard_formats_recent_activities_and_excludes_technical_events(): void
    {
        $superAdmin = Admin::create([
            'name' => 'Asha Patel',
            'email' => 'asha-super@example.test',
            'username' => 'asha_super',
            'password' => 'StrongPass123!',
            'role_id' => Role::where('slug', 'super-admin')->value('id'),
            'status' => 'active',
            'must_change_password' => false,
            'password_changed_at' => now(),
        ]);

        DB::table('audit_logs')->insert([
            [
                'admin_id' => $superAdmin->id,
                'user_id' => null,
                'action' => 'POST api/admin/logout',
                'entity_type' => 'admin_action',
                'entity_id' => null,
                'created_at' => now()->subMinutes(1),
                'updated_at' => now()->subMinutes(1),
            ],
            [
                'admin_id' => $superAdmin->id,
                'user_id' => null,
                'action' => 'PATCH api/admin/notifications/{notification}/read',
                'entity_type' => 'admin_action',
                'entity_id' => null,
                'created_at' => now()->subMinutes(2),
                'updated_at' => now()->subMinutes(2),
            ],
            [
                'admin_id' => $superAdmin->id,
                'user_id' => null,
                'action' => 'PATCH api/admin/users/{user}/status',
                'entity_type' => 'admin_action',
                'entity_id' => null,
                'created_at' => now()->subMinutes(3),
                'updated_at' => now()->subMinutes(3),
            ],
            [
                'admin_id' => $superAdmin->id,
                'user_id' => null,
                'action' => 'DELETE api/admin/admins/{admin}',
                'entity_type' => 'admin_action',
                'entity_id' => null,
                'created_at' => now()->subMinutes(4),
                'updated_at' => now()->subMinutes(4),
            ],
            [
                'admin_id' => $superAdmin->id,
                'user_id' => null,
                'action' => 'PUT api/admin/settings',
                'entity_type' => 'admin_action',
                'entity_id' => null,
                'created_at' => now()->subMinutes(5),
                'updated_at' => now()->subMinutes(5),
            ],
        ]);

        $response = $this->actingAs($superAdmin, 'sanctum')
            ->getJson('/api/admin/dashboard')
            ->assertOk()
            ->assertJsonCount(3, 'data.recent_activities')
            ->assertJsonPath('data.recent_activities.0.action', 'Updated citizen account status')
            ->assertJsonPath('data.recent_activities.0.actor_name', 'Asha Patel')
            ->assertJsonPath('data.recent_activities.1.action', 'Deleted administrator account')
            ->assertJsonPath('data.recent_activities.2.action', 'Updated platform settings');

        $actions = collect($response->json('data.recent_activities'))->pluck('action')->all();
        $this->assertNotContains('POST api/admin/logout', $actions);
        $this->assertNotContains('PATCH api/admin/notifications/{notification}/read', $actions);
        $this->assertNotEmpty($response->json('data.recent_activities.0.created_at'));

        // Technical audit logs remain preserved in the database
        $this->assertDatabaseHas('audit_logs', ['action' => 'POST api/admin/logout']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'PATCH api/admin/notifications/{notification}/read']);
    }
}
