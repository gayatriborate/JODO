<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Community;
use App\Models\Role;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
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

    public function test_announcement_image_upload_validates_size_format_and_php_errors(): void
    {
        Storage::fake('public');

        $admin = $this->createAdmin('super-admin', 'upload-admin@example.test');
        $community = $this->createCommunity('Upload Test Community');

        // Valid PNG <= 5 MB succeeds on create
        $validImage = UploadedFile::fake()->image('banner.png', 800, 600);
        $createRes = $this->actingAs($admin, 'sanctum')
            ->post("/api/admin/communities/{$community->id}/announcements", [
                'title' => 'Valid Image Announcement',
                'description' => 'With a valid PNG banner.',
                'image' => $validImage,
            ], ['Accept' => 'application/json'])
            ->assertCreated();

        $announcementId = $createRes->json('data.id');
        $this->assertNotNull($createRes->json('data.image_url'));

        // Unsupported image format returns exact friendly message
        $unsupported = UploadedFile::fake()->create('document.pdf', 200, 'application/pdf');
        $this->actingAs($admin, 'sanctum')
            ->post("/api/admin/communities/{$community->id}/announcements", [
                'title' => 'Bad Format',
                'description' => 'Should fail format check.',
                'image' => $unsupported,
            ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.image.0', 'Unsupported image format. Please upload JPG, PNG, or WEBP.');

        // Oversized image (> 5120 KB) returns exact friendly message
        $oversized = UploadedFile::fake()->create('huge.jpg', 6000, 'image/jpeg');
        $this->actingAs($admin, 'sanctum')
            ->post("/api/admin/communities/{$community->id}/announcements", [
                'title' => 'Too Large',
                'description' => 'Should fail size check.',
                'image' => $oversized,
            ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.image.0', 'Image size exceeds 5 MB. Please upload a smaller image.');

        // PHP upload error simulation (UPLOAD_ERR_INI_SIZE and UPLOAD_ERR_PARTIAL)
        $iniSizedFile = new UploadedFile(__FILE__, 'big.jpg', 'image/jpeg', UPLOAD_ERR_INI_SIZE, true);
        $this->actingAs($admin, 'sanctum')
            ->post("/api/admin/communities/{$community->id}/announcements", [
                'title' => 'INI Size Failure',
                'description' => 'Simulates UPLOAD_ERR_INI_SIZE.',
                'image' => $iniSizedFile,
            ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.image.0', 'Image size exceeds 5 MB. Please upload a smaller image.');

        $partialFile = new UploadedFile(__FILE__, 'partial.png', 'image/png', UPLOAD_ERR_PARTIAL, true);
        $this->actingAs($admin, 'sanctum')
            ->post("/api/admin/communities/{$community->id}/announcements", [
                'title' => 'Partial Upload Failure',
                'description' => 'Simulates UPLOAD_ERR_PARTIAL.',
                'image' => $partialFile,
            ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.image.0', 'Image upload failed. Please try again.');

        // Update existing announcement with new WEBP image succeeds
        $webpImage = UploadedFile::fake()->create('updated.webp', 500, 'image/webp');
        $this->actingAs($admin, 'sanctum')
            ->patch("/api/admin/communities/{$community->id}/announcements/{$announcementId}", [
                'title' => 'Updated Banner',
                'image' => $webpImage,
            ], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('data.title', 'Updated Banner');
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
