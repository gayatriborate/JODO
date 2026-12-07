<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Community;
use App\Models\CommunityMember;
use App\Models\District;
use App\Models\Role;
use App\Models\State;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminManagementSettingsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RoleSeeder::class);
    }

    public function test_super_admin_can_create_edit_filter_and_deactivate_an_admin_without_creating_super_admin(): void
    {
        $creator = $this->createAdmin('super-admin', 'super@example.test');
        $state = State::create(['name' => 'Admin State', 'code' => 'ADS']);
        $district = District::create([
            'name' => 'Admin District',
            'state_id' => $state->id,
        ]);
        $community = Community::create([
            'name' => 'Admin Community',
            'slug' => 'admin-community',
            'status' => 'active',
        ]);
        $districtRoleId = Role::where('slug', 'district-administrator')->value('id');
        $superRoleId = Role::where('slug', 'super-admin')->value('id');

        $created = $this->actingAs($creator, 'sanctum')
            ->postJson('/api/admin/admins', [
                'name' => 'New District Admin',
                'email' => 'new-district@example.test',
                'username' => 'new-district',
                'role_id' => $districtRoleId,
                'state_id' => $state->id,
                'district_id' => $district->id,
                'community_id' => $community->id,
            ])
            ->assertCreated()
            ->assertJsonPath('admin.must_change_password', true)
            ->assertJsonPath('admin.role.slug', 'district-administrator')
            ->assertJsonStructure(['temporary_password']);

        $createdAdminId = $created->json('admin.id');
        $this->assertNotEmpty($created->json('temporary_password'));

        $this->actingAs($creator, 'sanctum')
            ->getJson('/api/admin/admins?search=new-district&role_id='.$districtRoleId)
            ->assertOk()
            ->assertJsonPath('data.0.id', $createdAdminId);

        $this->actingAs($creator, 'sanctum')
            ->getJson("/api/admin/admins/{$createdAdminId}")
            ->assertOk()
            ->assertJsonPath('admin.district_id', $district->id);

        $this->actingAs($creator, 'sanctum')
            ->patchJson("/api/admin/admins/{$createdAdminId}", [
                'name' => 'Updated District Admin',
                'community_id' => null,
            ])
            ->assertOk()
            ->assertJsonPath('admin.name', 'Updated District Admin')
            ->assertJsonPath('admin.community_id', null);

        $this->actingAs($creator, 'sanctum')
            ->patchJson("/api/admin/admins/{$createdAdminId}/status", ['status' => 'inactive'])
            ->assertOk()
            ->assertJsonPath('admin.status', 'inactive');

        $this->actingAs($creator, 'sanctum')
            ->postJson('/api/admin/admins', [
                'name' => 'Second Super Admin',
                'email' => 'second-super@example.test',
                'username' => 'second-super',
                'role_id' => $superRoleId,
            ])
            ->assertUnprocessable();
    }

    public function test_system_settings_save_reload_and_reject_roles_without_settings_permission(): void
    {
        $superAdmin = $this->createAdmin('super-admin', 'settings-super@example.test');
        $stateAdmin = $this->createAdmin('state-administrator', 'settings-state@example.test');
        $settings = [
            'platform_name' => 'JODO Verification',
            'administrator_email' => 'admin@example.test',
            'email_notifications' => false,
            'user_notifications' => true,
            'maintenance_mode' => false,
        ];

        $this->actingAs($superAdmin, 'sanctum')
            ->putJson('/api/admin/settings', $settings)
            ->assertOk()
            ->assertJsonPath('settings.platform_name', 'JODO Verification')
            ->assertJsonPath('settings.email_notifications', false);

        $this->actingAs($superAdmin, 'sanctum')
            ->getJson('/api/admin/settings')
            ->assertOk()
            ->assertJsonPath('settings.platform_name', 'JODO Verification')
            ->assertJsonPath('settings.email_notifications', false);

        $this->actingAs($stateAdmin, 'sanctum')
            ->getJson('/api/admin/settings')
            ->assertForbidden();

        $this->actingAs($stateAdmin, 'sanctum')
            ->putJson('/api/admin/settings', $settings)
            ->assertForbidden();
    }

    public function test_state_admin_cannot_reassign_child_admins_or_coordinators_outside_scope(): void
    {
        $state = State::create(['name' => 'Assigned State', 'code' => 'ASS']);
        $otherState = State::create(['name' => 'Other State', 'code' => 'OTS']);
        $assignedDistrict = District::create([
            'name' => 'Assigned District',
            'state_id' => $state->id,
        ]);
        $otherDistrict = District::create([
            'name' => 'Other District',
            'state_id' => $otherState->id,
        ]);
        $otherCommunity = Community::create([
            'name' => 'Other State Community',
            'slug' => 'other-state-community',
            'status' => 'active',
        ]);
        $stateAdmin = Admin::create([
            'name' => 'State Admin',
            'email' => 'scoped-state-admin@example.test',
            'password' => 'admin-password',
            'role_id' => Role::where('slug', 'state-administrator')->value('id'),
            'status' => 'active',
            'state_id' => $state->id,
        ]);
        $districtAdmin = Admin::create([
            'name' => 'District Admin',
            'email' => 'scoped-district-admin@example.test',
            'password' => 'admin-password',
            'role_id' => Role::where('slug', 'district-administrator')->value('id'),
            'status' => 'active',
            'state_id' => $state->id,
            'district_id' => $assignedDistrict->id,
        ]);
        $otherUser = User::create([
            'name' => 'Other State Citizen',
            'email' => 'other-state-citizen@example.test',
            'mobile' => '0000000123',
            'password' => 'citizen-password',
            'role_id' => Role::where('slug', 'registered-citizen')->value('id'),
            'account_status' => 'active',
        ]);
        DB::table('profiles')->insert([
            'user_id' => $otherUser->id,
            'state_id' => $otherState->id,
            'district_id' => $otherDistrict->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        CommunityMember::create([
            'user_id' => $otherUser->id,
            'community_id' => $otherCommunity->id,
        ]);

        $this->actingAs($stateAdmin, 'sanctum')
            ->patchJson("/api/admin/admins/{$districtAdmin->id}", [
                'state_id' => $otherState->id,
                'district_id' => $otherDistrict->id,
            ])
            ->assertForbidden();

        $this->actingAs($stateAdmin, 'sanctum')
            ->postJson('/api/admin/admins', [
                'name' => 'Out-of-scope Coordinator',
                'email' => 'out-of-scope-coordinator@example.test',
                'username' => 'out-of-scope-coordinator',
                'role_id' => Role::where('slug', 'community-coordinator')->value('id'),
                'state_id' => $state->id,
                'community_id' => $otherCommunity->id,
            ])
            ->assertForbidden();

        $this->assertDatabaseHas('admins', [
            'id' => $districtAdmin->id,
            'state_id' => $state->id,
            'district_id' => $assignedDistrict->id,
        ]);
    }

    public function test_state_and_district_admins_cannot_view_other_geographic_communities(): void
    {
        $maharashtra = State::create(['name' => 'Maharashtra', 'code' => 'MH']);
        $karnataka = State::create(['name' => 'Karnataka', 'code' => 'KA']);
        $pune = District::create(['name' => 'Pune', 'state_id' => $maharashtra->id]);
        $nashik = District::create(['name' => 'Nashik', 'state_id' => $maharashtra->id]);
        $maharashtraCommunity = Community::create([
            'name' => 'Maharashtra Community',
            'slug' => 'maharashtra-community',
            'status' => 'active',
            'state_id' => $maharashtra->id,
            'district_id' => $pune->id,
        ]);
        $karnatakaCommunity = Community::create([
            'name' => 'Karnataka Community',
            'slug' => 'karnataka-community',
            'status' => 'active',
            'state_id' => $karnataka->id,
        ]);
        $nashikCommunity = Community::create([
            'name' => 'Nashik Community',
            'slug' => 'nashik-community',
            'status' => 'active',
            'state_id' => $maharashtra->id,
            'district_id' => $nashik->id,
        ]);

        $stateAdmin = $this->createAdmin('state-administrator', 'maharashtra-admin@example.test');
        $stateAdmin->update(['state_id' => $maharashtra->id]);
        $this->actingAs($stateAdmin, 'sanctum')
            ->getJson('/api/admin/communities')
            ->assertOk()
            ->assertJsonPath('meta.total', 2);
        $this->actingAs($stateAdmin, 'sanctum')
            ->getJson("/api/admin/communities/{$karnatakaCommunity->id}")
            ->assertForbidden();

        $districtAdmin = $this->createAdmin('district-administrator', 'pune-admin@example.test');
        $districtAdmin->update([
            'state_id' => $maharashtra->id,
            'district_id' => $pune->id,
        ]);
        $this->actingAs($districtAdmin, 'sanctum')
            ->getJson('/api/admin/communities')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $maharashtraCommunity->id);
        $this->actingAs($districtAdmin, 'sanctum')
            ->getJson("/api/admin/communities/{$nashikCommunity->id}")
            ->assertForbidden();
    }

    public function test_district_admin_can_assign_coordinator_to_assigned_district_community(): void
    {
        $state = State::create(['name' => 'Coordinator State', 'code' => 'CSR']);
        $district = District::create(['name' => 'Coordinator District', 'state_id' => $state->id]);
        $otherDistrict = District::create(['name' => 'Other Coordinator District', 'state_id' => $state->id]);
        $districtCommunity = Community::create([
            'name' => 'District Scoped Community',
            'slug' => 'district-scoped-community',
            'status' => 'active',
            'state_id' => $state->id,
            'district_id' => $district->id,
        ]);
        $otherCommunity = Community::create([
            'name' => 'Other District Community',
            'slug' => 'other-district-community',
            'status' => 'active',
            'state_id' => $state->id,
            'district_id' => $otherDistrict->id,
        ]);
        $districtAdmin = $this->createAdmin('district-administrator', 'district-coordinator-creator@example.test');
        $districtAdmin->update([
            'state_id' => $state->id,
            'district_id' => $district->id,
        ]);
        $coordinatorRoleId = Role::where('slug', 'community-coordinator')->value('id');

        $this->actingAs($districtAdmin, 'sanctum')
            ->postJson('/api/admin/admins', [
                'name' => 'Valid Coordinator',
                'email' => 'valid-coordinator@example.test',
                'username' => 'valid-coordinator',
                'password' => 'secure-password',
                'password_confirmation' => 'secure-password',
                'role_id' => $coordinatorRoleId,
                'state_id' => $state->id,
                'district_id' => $district->id,
                'community_id' => $districtCommunity->id,
            ])
            ->assertCreated();

        $this->actingAs($districtAdmin, 'sanctum')
            ->postJson('/api/admin/admins', [
                'name' => 'Invalid Coordinator',
                'email' => 'invalid-coordinator@example.test',
                'username' => 'invalid-coordinator',
                'password' => 'secure-password',
                'password_confirmation' => 'secure-password',
                'role_id' => $coordinatorRoleId,
                'state_id' => $state->id,
                'district_id' => $district->id,
                'community_id' => $otherCommunity->id,
            ])
            ->assertForbidden();
    }

    private function createAdmin(string $roleSlug, string $email): Admin
    {
        return Admin::create([
            'name' => 'Test Admin',
            'email' => $email,
            'password' => 'admin-password',
            'role_id' => Role::where('slug', $roleSlug)->value('id'),
            'status' => 'active',
        ]);
    }
}
