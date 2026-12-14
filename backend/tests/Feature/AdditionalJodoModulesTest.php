<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Community;
use App\Models\Event;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class AdditionalJodoModulesTest extends TestCase
{
    use RefreshDatabase;

    private int $mobileSequence = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_citizen_ideas_are_private_until_authorized_review_and_publication(): void
    {
        $citizen = $this->createUser('idea-author@example.test');
        $otherCitizen = $this->createUser('idea-other@example.test');
        $moderator = $this->createAdmin('content-moderator', 'idea-moderator@example.test');
        $superAdmin = $this->createAdmin('super-admin', 'idea-super@example.test');

        $submitted = $this->actingAs($citizen, 'sanctum')
            ->postJson('/api/ideas', [
                'title' => 'Safer school crossings',
                'category' => 'Public Safety',
                'person_name' => 'Community contributor',
                'excerpt' => 'A proposal for safer crossings.',
                'body' => 'Install visible crossings near public schools.',
                'source_links' => ['https://example.test/reference'],
            ])
            ->assertCreated()
            ->assertJsonPath('idea.status', 'submitted')
            ->assertJsonPath('idea.category', 'Public Safety');

        $articleId = $submitted->json('idea.id');
        $this->actingAs($otherCitizen, 'sanctum')
            ->getJson('/api/my-ideas')
            ->assertOk()
            ->assertJsonCount(0, 'data');
        $this->getJson('/api/content')->assertJsonCount(0, 'data');

        $this->actingAs($moderator, 'sanctum')
            ->patchJson("/api/admin/content/{$articleId}/status", ['status' => 'under_review'])
            ->assertOk()
            ->assertJsonPath('content.status', 'under_review');
        $this->actingAs($moderator, 'sanctum')
            ->patchJson("/api/admin/content/{$articleId}/status", ['status' => 'published'])
            ->assertForbidden();

        $this->actingAs($superAdmin, 'sanctum')
            ->putJson('/api/admin/settings', [
                'platform_name' => 'JODO',
                'email_notifications' => true,
                'user_notifications' => true,
                'maintenance_mode' => false,
                'content_approver_role_slugs' => ['super-admin', 'content-moderator'],
            ])
            ->assertOk()
            ->assertJsonPath('settings.content_approver_role_slugs.1', 'content-moderator');

        $this->actingAs($moderator, 'sanctum')
            ->patchJson("/api/admin/content/{$articleId}/status", ['status' => 'approved'])
            ->assertOk();
        $this->actingAs($moderator, 'sanctum')
            ->patchJson("/api/admin/content/{$articleId}/status", ['status' => 'published'])
            ->assertOk();
        $this->actingAs($moderator, 'sanctum')
            ->getJson('/api/admin/operational-reports?type=content')
            ->assertOk()
            ->assertJsonPath('data.0.metrics.5.label', 'Review actions completed')
            ->assertJsonPath('data.0.metrics.5.value', 3);

        $this->getJson('/api/content')
            ->assertOk()
            ->assertJsonPath('data.0.title', 'Safer school crossings')
            ->assertJsonPath('data.0.source_links.0', 'https://example.test/reference');
        $this->actingAs($citizen, 'sanctum')
            ->getJson('/api/my-ideas')
            ->assertJsonPath('data.0.status', 'published');
    }

    public function test_website_page_drafts_are_private_and_only_super_admin_can_publish(): void
    {
        $superAdmin = $this->createAdmin('super-admin', 'website-super@example.test');
        $stateAdmin = $this->createAdmin('state-administrator', 'website-state@example.test');

        $original = $this->getJson('/api/website-pages/home')
            ->assertOk()
            ->json('page.content.hero_title');

        $this->actingAs($stateAdmin, 'sanctum')
            ->putJson('/api/admin/website-pages/home', ['content' => ['hero_title' => 'Unauthorized title']])
            ->assertForbidden();

        $this->actingAs($superAdmin, 'sanctum')
            ->putJson('/api/admin/website-pages/home', [
                'content' => [
                    'hero_title' => 'A connected India',
                    'community_showcase' => [[
                        'title' => 'Farmers',
                        'name' => 'Kisan Jodo',
                        'image' => '/images/home/farmers.jpg',
                        'icon' => 'sprout',
                    ]],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('page.status', 'draft');
        $this->getJson('/api/website-pages/home')
            ->assertJsonPath('page.content.hero_title', $original);
        $this->actingAs($superAdmin, 'sanctum')
            ->putJson('/api/admin/website-pages/home', [
                'content' => [
                    'community_showcase' => [[
                        'title' => 'Farmers',
                        'name' => 'Kisan Jodo',
                        'image' => 'javascript:alert(1)',
                        'icon' => 'sprout',
                    ]],
                ],
            ])
            ->assertUnprocessable();

        $this->actingAs($superAdmin, 'sanctum')
            ->postJson('/api/admin/website-pages/home/publish')
            ->assertOk()
            ->assertJsonPath('page.status', 'published');
        $this->getJson('/api/website-pages/home')
            ->assertJsonPath('page.content.hero_title', 'A connected India')
            ->assertJsonPath('page.content.community_showcase.0.name', 'Kisan Jodo');
    }

    public function test_only_super_admin_can_upload_valid_website_page_images(): void
    {
        Storage::fake('public');
        $superAdmin = $this->createAdmin('super-admin', 'website-upload-super@example.test');
        $stateAdmin = $this->createAdmin('state-administrator', 'website-upload-state@example.test');
        $this->actingAs($stateAdmin, 'sanctum')
            ->postJson('/api/admin/website-pages/home/images', [
                'image' => UploadedFile::fake()->image('hero.png'),
            ])
            ->assertForbidden();

        $uploaded = $this->actingAs($superAdmin, 'sanctum')
            ->postJson('/api/admin/website-pages/home/images', [
                'image' => UploadedFile::fake()->image('hero.png'),
            ])
            ->assertCreated()
            ->assertJsonPath('message', 'Website image uploaded successfully.');

        $imagePath = parse_url($uploaded->json('path'), PHP_URL_PATH);
        $this->assertStringContainsString('/storage/website-pages/home/', $imagePath);
        Storage::disk('public')->assertExists('website-pages/home/' . basename($imagePath));
    }

    public function test_about_and_home_draft_publish_republish_and_validation_preserve_published_versions(): void
    {
        Storage::fake('public');
        $superAdmin = $this->createAdmin('super-admin', 'website-cycle-super@example.test');

        $this->getJson('/api/admin/website-pages/about')->assertUnauthorized();

        $originalAboutTitle = $this->getJson('/api/website-pages/about')
            ->assertOk()
            ->json('page.content.hero_title');

        // Upload an image for About page and save Draft with extended dynamic sections
        $aboutUpload = $this->actingAs($superAdmin, 'sanctum')
            ->postJson('/api/admin/website-pages/about/images', [
                'image' => UploadedFile::fake()->image('about-hero.webp'),
            ])
            ->assertCreated();

        $aboutImageUrl = $aboutUpload->json('path');
        $this->assertStringContainsString('/storage/website-pages/about/', $aboutImageUrl);

        $this->actingAs($superAdmin, 'sanctum')
            ->putJson('/api/admin/website-pages/about', [
                'content' => [
                    'hero_title' => 'About JODO v1',
                    'hero_image' => $aboutImageUrl,
                    'journey_stats' => [
                        ['label' => 'Communities active', 'value' => '100'],
                        ['label' => 'States covered', 'value' => '36'],
                    ],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('page.status', 'draft')
            ->assertJsonPath('page.content.hero_title', 'About JODO v1');

        // Draft must remain private
        $this->getJson('/api/website-pages/about')
            ->assertOk()
            ->assertJsonPath('page.content.hero_title', $originalAboutTitle);

        // Publish v1
        $this->actingAs($superAdmin, 'sanctum')
            ->postJson('/api/admin/website-pages/about/publish')
            ->assertOk()
            ->assertJsonPath('page.status', 'published');

        $this->getJson('/api/website-pages/about')
            ->assertOk()
            ->assertJsonPath('page.content.hero_title', 'About JODO v1')
            ->assertJsonPath('page.content.hero_image', $aboutImageUrl)
            ->assertJsonPath('page.content.journey_stats.0.value', '100');

        // Save v2 draft — published v1 must stay intact publicly
        $this->actingAs($superAdmin, 'sanctum')
            ->putJson('/api/admin/website-pages/about', [
                'content' => [
                    'hero_title' => 'About JODO v2 Draft',
                ],
            ])
            ->assertOk()
            ->assertJsonPath('page.status', 'draft')
            ->assertJsonPath('page.published_content.hero_title', 'About JODO v1');

        $this->getJson('/api/website-pages/about')
            ->assertOk()
            ->assertJsonPath('page.content.hero_title', 'About JODO v1');

        // Publish v2 — latest published version becomes live
        $this->actingAs($superAdmin, 'sanctum')
            ->postJson('/api/admin/website-pages/about/publish')
            ->assertOk()
            ->assertJsonPath('page.status', 'published');

        $this->getJson('/api/website-pages/about')
            ->assertOk()
            ->assertJsonPath('page.content.hero_title', 'About JODO v2 Draft');

        // Validate new Home fields (stats & internal links) and reject unsafe link
        $this->actingAs($superAdmin, 'sanctum')
            ->putJson('/api/admin/website-pages/home', [
                'content' => [
                    'desk_button_link' => 'javascript:alert(1)',
                ],
            ])
            ->assertUnprocessable();

        $this->actingAs($superAdmin, 'sanctum')
            ->putJson('/api/admin/website-pages/home', [
                'content' => [
                    'desk_badge' => 'CIVIC DESK',
                    'desk_button_text' => 'View Network',
                    'desk_button_link' => '/india-network',
                    'hero_stats' => [
                        ['label' => 'Communities', 'value' => 'auto'],
                    ],
                ],
            ])
            ->assertOk();

        $this->actingAs($superAdmin, 'sanctum')
            ->postJson('/api/admin/website-pages/home/publish')
            ->assertOk();

        $this->getJson('/api/website-pages/home')
            ->assertOk()
            ->assertJsonPath('page.content.desk_badge', 'CIVIC DESK')
            ->assertJsonPath('page.content.desk_button_link', '/india-network')
            ->assertJsonPath('page.content.hero_stats.0.value', 'auto');
    }

    public function test_seeded_website_pages_have_english_defaults_and_empty_pages_return_empty_content(): void
    {
        foreach (['home', 'about'] as $slug) {
            $content = $this->getJson("/api/website-pages/{$slug}")
                ->assertOk()
                ->json('page.content');

            $encoded = json_encode($content, JSON_UNESCAPED_UNICODE);
            $this->assertDoesNotMatchRegularExpression('/[\x{0900}-\x{097F}]/u', (string) $encoded);
        }

        $this->getJson('/api/website-pages/home')
            ->assertJsonPath('page.content.hero_title', "Let's Connect India.")
            ->assertJsonPath('page.content.about_heading', 'What is JODO?');

        $this->getJson('/api/website-pages/about')
            ->assertJsonPath('page.content.meaning_title', 'What JODO Means')
            ->assertJsonPath('page.content.cta_title', "Let's Connect India.");

        DB::table('website_pages')->where('slug', 'about')->update([
            'published_content' => json_encode([]),
        ]);

        $this->getJson('/api/website-pages/about')
            ->assertOk()
            ->assertJsonPath('page.content', []);
    }

    public function test_operational_reports_use_date_filters_and_coordinator_scope_and_export_csv(): void
    {
        $assigned = Community::create([
            'name' => 'Assigned Reporting Community',
            'slug' => 'assigned-reporting-community',
            'status' => 'active',
        ]);
        $other = Community::create([
            'name' => 'Other Reporting Community',
            'slug' => 'other-reporting-community',
            'status' => 'active',
        ]);
        $coordinator = $this->createAdmin('community-coordinator', 'reports-coordinator@example.test');
        $coordinator->update(['community_id' => $assigned->id]);
        $assigned->forceFill(['created_at' => now()->toDateTimeString()])->save();
        $other->forceFill(['created_at' => now()->toDateTimeString()])->save();

        $this->actingAs($coordinator, 'sanctum')
            ->getJson('/api/admin/operational-reports?type=communities')
            ->assertOk()
            ->assertJsonPath('data.0.metrics.0.value', 1)
            ->assertJsonPath('data.0.metrics.1.value', 1);

        $assigned->forceFill(['created_at' => now()->subMonths(2)->toDateTimeString()])->save();
        $this->actingAs($coordinator, 'sanctum')
            ->getJson('/api/admin/operational-reports?type=communities&date_from=' . now()->subDays(7)->toDateString())
            ->assertOk()
            ->assertJsonPath('data.0.metrics.0.value', 0)
            ->assertJsonPath('data.0.metrics.1.value', 0);

        $export = $this->actingAs($coordinator, 'sanctum')
            ->get('/api/admin/operational-reports/export?type=communities')
            ->assertOk()
            ->assertHeader('content-type', 'text/csv; charset=UTF-8');
        $this->assertStringContainsString('Communities', $export->streamedContent());
        $this->assertStringContainsString('New communities', $export->streamedContent());

        $this->actingAs($coordinator, 'sanctum')
            ->getJson('/api/admin/operational-reports?type=content')
            ->assertForbidden();

        $superAdmin = $this->createAdmin('super-admin', 'reports-super@example.test');
        $eventId = DB::table('events')->insertGetId([
            'community_id' => $assigned->id,
            'title' => 'Admin activity test event',
            'starts_at' => now(),
            'status' => 'draft',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $this->actingAs($superAdmin, 'sanctum')
            ->patchJson("/api/admin/events/{$eventId}/status", ['status' => 'published'])
            ->assertOk();
        $performance = $this->actingAs($superAdmin, 'sanctum')
            ->getJson('/api/admin/operational-reports?type=administrators')
            ->assertOk()
            ->json('data.0.metrics');
        $this->assertGreaterThan(0, $performance[3]['value']);
        $this->assertSame(1, $performance[4]['value']);
    }

    public function test_admin_account_settings_change_only_the_authenticated_admin_password(): void
    {
        $admin = $this->createAdmin('state-administrator', 'password-admin@example.test');
        $otherAdmin = $this->createAdmin('state-administrator', 'password-other@example.test');
        $otherPasswordHash = $otherAdmin->password;

        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/admin/change-password', [
                'current_password' => 'wrong-current-password',
                'password' => 'new-admin-password',
                'password_confirmation' => 'new-admin-password',
            ])
            ->assertUnprocessable();
        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/admin/change-password', [
                'current_password' => 'admin-password',
                'password' => 'new-admin-password',
                'password_confirmation' => 'different-password',
            ])
            ->assertUnprocessable();
        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/admin/change-password', [
                'current_password' => 'admin-password',
                'password' => 'new-admin-password',
                'password_confirmation' => 'new-admin-password',
            ])
            ->assertOk()
            ->assertJsonPath('must_change_password', false);

        $this->assertTrue(password_verify('new-admin-password', $admin->fresh()->password));
        $this->assertSame($otherPasswordHash, $otherAdmin->fresh()->password);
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
