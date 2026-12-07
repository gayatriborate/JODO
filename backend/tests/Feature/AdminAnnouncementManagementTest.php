<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Community;
use App\Models\Role;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminAnnouncementManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RoleSeeder::class);
    }

    public function test_super_admin_can_create_published_announcement_in_admin_console(): void
    {
        $admin = $this->createAdmin('super-admin', 'super@example.test');
        $community = $this->createCommunity('Super Admin Community');

        $this->actingAs($admin, 'sanctum')
            ->postJson("/api/admin/communities/{$community->id}/announcements", [
                'title' => 'Published announcement',
                'description' => 'Created by the admin console.',
                'status' => 'published',
            ])
            ->assertCreated()
            ->assertJsonPath('data.status', 'published')
            ->assertJsonPath('data.title', 'Published announcement');

        $this->assertDatabaseHas('announcements', [
            'community_id' => $community->id,
            'title' => 'Published announcement',
            'status' => 'published',
            'created_by' => null,
        ]);
    }

    public function test_coordinator_can_manage_only_the_assigned_community_announcements(): void
    {
        $assignedCommunity = $this->createCommunity('Assigned Community');
        $otherCommunity = $this->createCommunity('Other Community');
        $coordinator = $this->createAdmin(
            'community-coordinator',
            'coordinator@example.test',
            $assignedCommunity->id
        );

        $this->actingAs($coordinator, 'sanctum')
            ->postJson("/api/admin/communities/{$assignedCommunity->id}/announcements", [
                'title' => 'Coordinator announcement',
                'description' => 'Within assigned scope.',
            ])
            ->assertCreated();

        $this->postJson("/api/admin/communities/{$otherCommunity->id}/announcements", [
            'title' => 'Out-of-scope announcement',
            'description' => 'Must be rejected.',
        ])->assertForbidden();
    }

    private function createAdmin(
        string $roleSlug,
        string $email,
        ?int $communityId = null
    ): Admin {
        return Admin::create([
            'name' => 'Test Admin',
            'email' => $email,
            'password' => 'test-password',
            'role_id' => Role::where('slug', $roleSlug)->value('id'),
            'community_id' => $communityId,
            'status' => 'active',
        ]);
    }

    private function createCommunity(string $name): Community
    {
        return Community::create([
            'name' => $name,
            'slug' => str($name)->slug(),
            'status' => 'active',
        ]);
    }
}
