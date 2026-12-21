<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Community;
use App\Models\CommunityCoordinator;
use App\Models\CommunityMember;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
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

    public function test_admin_can_upload_and_replace_community_image_and_public_api_returns_image_url(): void
    {
        Storage::fake('public');

        $admin = $this->createAdmin();
        $initialPhoto = UploadedFile::fake()->image('hero-one.jpg', 800, 600);

        $createResponse = $this->actingAs($admin, 'sanctum')
            ->post('/api/admin/communities', [
                'name' => 'Visual Artists Jodo',
                'category' => 'Media & Arts',
                'description' => 'Artists collective.',
                'image' => $initialPhoto,
            ])
            ->assertCreated();

        $communityId = $createResponse->json('community.id');
        $firstImagePath = $createResponse->json('community.image');
        $firstImageUrl = $createResponse->json('community.image_url');

        $this->assertNotEmpty($firstImagePath);
        $this->assertSame(Storage::disk('public')->url($firstImagePath), $firstImageUrl);
        Storage::disk('public')->assertExists($firstImagePath);

        // Public show & index endpoints must also return image_url for the uploaded photo.
        $this->getJson("/api/communities/{$communityId}")
            ->assertOk()
            ->assertJsonPath('community.image', $firstImagePath)
            ->assertJsonPath('community.image_url', $firstImageUrl);

        $this->getJson('/api/communities?search=Visual')
            ->assertOk()
            ->assertJsonPath('data.0.image', $firstImagePath)
            ->assertJsonPath('data.0.image_url', $firstImageUrl);

        // Replacing image deletes the previous file and updates communities.image + image_url.
        $replacementPhoto = UploadedFile::fake()->image('hero-two.png', 1024, 768);

        $updateResponse = $this->actingAs($admin, 'sanctum')
            ->post("/api/admin/communities/{$communityId}", [
                '_method' => 'PATCH',
                'name' => 'Visual Artists Jodo',
                'image' => $replacementPhoto,
            ])
            ->assertOk();

        $secondImagePath = $updateResponse->json('community.image');
        $secondImageUrl = $updateResponse->json('community.image_url');

        $this->assertNotEmpty($secondImagePath);
        $this->assertNotSame($firstImagePath, $secondImagePath);
        $this->assertSame(Storage::disk('public')->url($secondImagePath), $secondImageUrl);
        Storage::disk('public')->assertMissing($firstImagePath);
        Storage::disk('public')->assertExists($secondImagePath);

        // Communities without an image return null for image and image_url.
        $noPhotoCommunity = $this->createCommunity('No Photo Community');
        $this->getJson("/api/communities/{$noPhotoCommunity->id}")
            ->assertOk()
            ->assertJsonPath('community.image', null)
            ->assertJsonPath('community.image_url', null);

        // Reject unsupported file formats and files > 5 MB.
        $this->actingAs($admin, 'sanctum')
            ->post('/api/admin/communities', [
                'name' => 'Invalid Image Community',
                'image' => UploadedFile::fake()->create('doc.pdf', 100, 'application/pdf'),
            ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('image');

        $this->actingAs($admin, 'sanctum')
            ->post('/api/admin/communities', [
                'name' => 'Oversize Image Community',
                'image' => UploadedFile::fake()->create('huge.jpg', 6000, 'image/jpeg'),
            ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('image');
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
