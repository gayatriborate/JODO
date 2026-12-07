<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Community;
use App\Models\CommunityCoordinator;
use App\Models\CommunityMember;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminCommunityManagementTest extends TestCase
{
    use RefreshDatabase;

    private int $mobileSequence = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RoleSeeder::class);
    }

    public function test_authorized_admin_can_list_search_paginate_and_view_related_community_data(): void
    {
        $admin = $this->createAdmin();
        $communities = [];
        for ($index = 1; $index <= 5; $index++) {
            $communities[] = $this->createCommunity("Community {$index}");
        }

        $member = $this->createUser('member@example.test');
        CommunityMember::create([
            'user_id' => $member->id,
            'community_id' => $communities[0]->id,
            'joined_at' => now(),
        ]);
        $coordinator = $this->createUser('coordinator@example.test');
        CommunityCoordinator::create([
            'community_id' => $communities[0]->id,
            'user_id' => $coordinator->id,
            'is_active' => true,
        ]);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/communities?per_page=2&page=2')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonPath('meta.last_page', 3)
            ->assertJsonPath('meta.total', 5);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/communities?search=community%204')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.name', 'Community 4');

        $this->actingAs($admin, 'sanctum')
            ->getJson("/api/admin/communities/{$communities[0]->id}")
            ->assertOk()
            ->assertJsonPath('community.members_count', 1)
            ->assertJsonPath('community.coordinators_count', 1)
            ->assertJsonPath('community.coordinators.0.name', 'Test Citizen')
            ->assertJsonPath('community.coordinators.0.email', 'coordinator@example.test')
            ->assertJsonMissingPath('community.coordinators.0.password');
    }

    public function test_admin_community_routes_reject_guests_users_inactive_admins_and_unsupported_roles(): void
    {
        $this->getJson('/api/admin/communities')->assertUnauthorized();

        $user = $this->createUser('citizen@example.test');
        $this->actingAs($user, 'sanctum')
            ->getJson('/api/admin/communities')
            ->assertForbidden();

        $inactiveAdmin = $this->createAdmin(status: 'inactive');
        $this->actingAs($inactiveAdmin, 'sanctum')
            ->getJson('/api/admin/communities')
            ->assertForbidden();

        foreach ([
            'content-moderator',
            'registered-citizen',
        ] as $roleSlug) {
            $admin = $this->createAdmin(
                email: "{$roleSlug}@example.test",
                roleSlug: $roleSlug
            );
            $this->actingAs($admin, 'sanctum')
                ->getJson('/api/admin/communities')
                ->assertForbidden();
        }

        foreach (['state-administrator', 'district-administrator'] as $roleSlug) {
            $admin = $this->createAdmin(
                email: "{$roleSlug}@example.test",
                roleSlug: $roleSlug
            );
            $this->actingAs($admin, 'sanctum')
                ->getJson('/api/admin/communities')
                ->assertOk();
        }

        $coordinator = $this->createAdmin(
            email: 'community-coordinator@example.test',
            roleSlug: 'community-coordinator'
        );
        $this->actingAs($coordinator, 'sanctum')
            ->getJson('/api/admin/communities')
            ->assertOk();

        $nationalAdmin = $this->createAdmin(
            email: 'national@example.test',
            roleSlug: 'national-administrator'
        );
        $this->actingAs($nationalAdmin, 'sanctum')
            ->getJson('/api/admin/communities')
            ->assertOk();
    }

    public function test_admin_can_create_edit_and_change_status_without_affecting_members_or_coordinators(): void
    {
        $admin = $this->createAdmin();
        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/admin/communities', [
                'name' => 'Clean Energy',
                'category' => 'Environment',
                'description' => 'Local renewable energy initiatives.',
                'icon' => '🌱',
                'featured' => true,
            ])
            ->assertCreated()
            ->assertJsonPath('community.name', 'Clean Energy')
            ->assertJsonPath('community.slug', 'clean-energy')
            ->assertJsonPath('community.status', 'active')
            ->assertJsonPath('community.featured', true);

        $community = Community::where('name', 'Clean Energy')->firstOrFail();
        $member = $this->createUser('member@example.test');
        $coordinator = $this->createUser('coordinator@example.test');
        CommunityMember::create([
            'user_id' => $member->id,
            'community_id' => $community->id,
            'joined_at' => now(),
        ]);
        CommunityCoordinator::create([
            'community_id' => $community->id,
            'user_id' => $coordinator->id,
            'is_active' => true,
        ]);

        $originalSlug = $community->slug;
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/communities/{$community->id}", [
                'name' => 'Clean Energy Network',
                'description' => 'Updated community description.',
                'featured' => false,
            ])
            ->assertOk()
            ->assertJsonPath('community.name', 'Clean Energy Network')
            ->assertJsonPath('community.slug', $originalSlug)
            ->assertJsonPath('community.featured', false);

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/communities/{$community->id}/status", ['status' => 'inactive'])
            ->assertOk()
            ->assertJsonPath('community.status', 'inactive');

        $this->assertDatabaseHas('community_members', [
            'community_id' => $community->id,
            'user_id' => $member->id,
        ]);
        $this->assertDatabaseHas('community_coordinators', [
            'community_id' => $community->id,
            'user_id' => $coordinator->id,
            'is_active' => true,
        ]);
    }

    public function test_community_inputs_are_validated_and_duplicate_names_are_rejected(): void
    {
        $admin = $this->createAdmin();
        $community = $this->createCommunity('Existing Community');

        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/admin/communities', [
                'name' => 'Existing Community',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('name');

        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/admin/communities', [
                'name' => 'Invalid Icon',
                'icon' => str_repeat('x', 21),
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('icon');

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/communities/{$community->id}/status", ['status' => 'published'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/communities/{$community->id}", [
                'role_id' => Role::where('slug', 'super-admin')->value('id'),
                'status' => 'inactive',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('community');

        $this->assertSame('active', $community->fresh()->status);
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

    private function createCommunity(string $name): Community
    {
        return Community::create([
            'name' => $name,
            'slug' => str()->slug($name),
            'category' => 'Civic',
            'status' => 'active',
        ]);
    }
}
