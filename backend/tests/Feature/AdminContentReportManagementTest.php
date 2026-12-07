<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Article;
use App\Models\Report;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminContentReportManagementTest extends TestCase
{
    use RefreshDatabase;

    private int $mobileSequence = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_authorized_admin_can_search_paginate_and_view_articles(): void
    {
        $admin = $this->createAdmin();
        $author = $this->createUser('author@example.test', 'Article Author');

        for ($index = 1; $index <= 5; $index++) {
            $this->createArticle(
                "Article {$index}",
                status: $index === 1 ? 'published' : 'draft',
                author: $index === 1 ? $author : null
            );
        }

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/content?per_page=2&page=2')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonPath('meta.last_page', 3)
            ->assertJsonPath('meta.total', 5);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/content?search=Article%201')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.title', 'Article 1')
            ->assertJsonPath('data.0.author.name', 'Article Author');

        $article = Article::where('title', 'Article 1')->firstOrFail();
        $this->actingAs($admin, 'sanctum')
            ->getJson("/api/admin/content/{$article->id}")
            ->assertOk()
            ->assertJsonPath('content.body', 'Article body.')
            ->assertJsonPath('content.author.name', 'Article Author')
            ->assertJsonMissingPath('content.author.password')
            ->assertJsonMissingPath('content.author.remember_token')
            ->assertJsonMissingPath('content.tokens');
    }

    public function test_authorized_admin_can_create_edit_and_publish_articles_without_changing_author(): void
    {
        $admin = $this->createAdmin();
        $author = $this->createUser('original-author@example.test', 'Original Author');

        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/admin/content', [
                'title' => 'New Article',
                'excerpt' => 'Initial excerpt.',
                'body' => 'Initial body.',
                'status' => 'published',
                'author_id' => $author->id,
                'slug' => 'attacker-chosen-slug',
            ])
            ->assertCreated()
            ->assertJsonPath('content.title', 'New Article')
            ->assertJsonPath('content.status', 'draft')
            ->assertJsonPath('content.slug', 'new-article')
            ->assertJsonPath('content.author', null);

        $article = Article::where('title', 'New Article')->firstOrFail();
        $article->author_id = $author->id;
        $article->save();
        $originalSlug = $article->slug;

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/content/{$article->id}", [
                'title' => 'Updated Article',
                'excerpt' => 'Updated excerpt.',
                'body' => 'Updated body.',
                'status' => 'unapproved',
                'author_id' => null,
                'slug' => 'changed-slug',
            ])
            ->assertOk()
            ->assertJsonPath('content.title', 'Updated Article')
            ->assertJsonPath('content.slug', $originalSlug)
            ->assertJsonPath('content.author.name', 'Original Author');

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/content/{$article->id}/status", ['status' => 'published'])
            ->assertOk()
            ->assertJsonPath('content.status', 'published');

        $publishedAt = $article->fresh()->published_at;
        $this->assertNotNull($publishedAt);

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/content/{$article->id}/status", ['status' => 'draft'])
            ->assertOk()
            ->assertJsonPath('content.status', 'draft');

        $this->assertDatabaseHas('articles', [
            'id' => $article->id,
            'slug' => $originalSlug,
            'author_id' => $author->id,
            'excerpt' => 'Updated excerpt.',
            'body' => 'Updated body.',
            'published_at' => $publishedAt->format('Y-m-d H:i:s'),
        ]);
    }

    public function test_authorized_admin_can_search_filter_paginate_and_view_reports(): void
    {
        $admin = $this->createAdmin();
        $target = $this->createReport(
            'Target report',
            scope: 'district',
            status: 'published',
            filePath: 'private/reports/target.pdf'
        );
        $this->createReport('National report', scope: 'national');
        $this->createReport('State report', scope: 'state');
        $this->createReport('Second national report', scope: 'national');
        $this->createReport('Additional report', scope: 'district');

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/reports?per_page=2&page=2')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonPath('meta.last_page', 3)
            ->assertJsonPath('meta.total', 5);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/reports?search=Target&scope=district&status=published')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.title', 'Target report');

        $this->actingAs($admin, 'sanctum')
            ->getJson("/api/admin/reports/{$target->id}")
            ->assertOk()
            ->assertJsonPath('report.methodology', 'Existing methodology.')
            ->assertJsonPath('report.data_sources', 'Existing data sources.')
            ->assertJsonPath('report.has_file', true)
            ->assertJsonMissingPath('report.file_path')
            ->assertJsonMissingPath('report.reporter')
            ->assertJsonMissingPath('report.history');
    }

    public function test_report_status_updates_preserve_report_fields_and_publication_timestamp(): void
    {
        $admin = $this->createAdmin();
        $report = $this->createReport(
            'Preserved report',
            scope: 'state',
            filePath: 'private/reports/preserved.pdf'
        );

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/reports/{$report->id}/status", ['status' => 'published'])
            ->assertOk()
            ->assertJsonPath('report.status', 'published');

        $publishedAt = $report->fresh()->published_at;
        $this->assertNotNull($publishedAt);

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/reports/{$report->id}/status", ['status' => 'draft'])
            ->assertOk()
            ->assertJsonPath('report.status', 'draft');

        $this->assertDatabaseHas('reports', [
            'id' => $report->id,
            'title' => 'Preserved report',
            'scope' => 'state',
            'description' => 'Report description.',
            'methodology' => 'Existing methodology.',
            'data_sources' => 'Existing data sources.',
            'file_path' => 'private/reports/preserved.pdf',
            'published_at' => $publishedAt->format('Y-m-d H:i:s'),
        ]);
    }

    public function test_regional_admins_can_only_read_national_reports_without_geographic_assignments(): void
    {
        $state = \App\Models\State::create(['name' => 'Report Scope State', 'code' => 'RSS']);
        $admin = $this->createAdmin(
            'state-admin@example.test',
            'state-administrator'
        );
        $admin->update(['state_id' => $state->id]);
        $this->createReport('National report', scope: 'national');
        $stateReport = $this->createReport('State report', scope: 'state');
        $stateReport->update(['state_id' => $state->id]);
        $this->createReport('District report', scope: 'district');

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/reports')
            ->assertOk()
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('summary.total', 2);

        $this->actingAs($admin, 'sanctum')
            ->getJson("/api/admin/reports/{$stateReport->id}")
            ->assertOk();

        $otherState = \App\Models\State::create(['name' => 'Other Report State', 'code' => 'ORS']);
        $outsideReport = $this->createReport('Other state report', scope: 'state');
        $outsideReport->update(['state_id' => $otherState->id]);
        $this->actingAs($admin, 'sanctum')
            ->getJson("/api/admin/reports/{$outsideReport->id}")
            ->assertNotFound();
    }

    public function test_content_moderator_dashboard_reports_draft_and_published_workloads(): void
    {
        $moderator = $this->createAdmin(
            'moderator-dashboard@example.test',
            'content-moderator'
        );
        $this->createArticle('Draft article', status: 'draft');
        $this->createArticle('Published article', status: 'published');
        $this->createReport('Draft report', scope: 'national', status: 'draft');
        $this->createReport('Published report', scope: 'national', status: 'published');

        $this->actingAs($moderator, 'sanctum')
            ->getJson('/api/admin/dashboard')
            ->assertOk()
            ->assertJsonPath('data.statistics.total_content', 2)
            ->assertJsonPath('data.statistics.pending_content', 1)
            ->assertJsonPath('data.statistics.published_content', 1)
            ->assertJsonMissingPath('data.statistics.total_users')
            ->assertJsonMissingPath('data.recent_registrations.0.email');
    }

    public function test_content_and_report_routes_reject_guests_users_inactive_admins_and_unsupported_roles(): void
    {
        $this->getJson('/api/admin/content')->assertUnauthorized();
        $this->getJson('/api/admin/reports')->assertUnauthorized();

        $user = $this->createUser('citizen@example.test');
        $this->actingAs($user, 'sanctum')
            ->getJson('/api/admin/content')
            ->assertForbidden();
        $this->actingAs($user, 'sanctum')
            ->getJson('/api/admin/reports')
            ->assertForbidden();

        $inactiveAdmin = $this->createAdmin(status: 'inactive');
        $this->actingAs($inactiveAdmin, 'sanctum')
            ->getJson('/api/admin/content')
            ->assertForbidden();
        $this->actingAs($inactiveAdmin, 'sanctum')
            ->getJson('/api/admin/reports')
            ->assertForbidden();

        foreach ([
            'registered-citizen',
        ] as $roleSlug) {
            $admin = $this->createAdmin("{$roleSlug}@example.test", $roleSlug);
            $this->actingAs($admin, 'sanctum')
                ->getJson('/api/admin/content')
                ->assertForbidden();
            $this->actingAs($admin, 'sanctum')
                ->getJson('/api/admin/reports')
                ->assertForbidden();
        }

        $coordinator = $this->createAdmin('coordinator@example.test', 'community-coordinator');
        $this->actingAs($coordinator, 'sanctum')
            ->getJson('/api/admin/reports')
            ->assertOk();

        foreach (['state-administrator', 'district-administrator'] as $roleSlug) {
            $admin = $this->createAdmin("{$roleSlug}@example.test", $roleSlug);
            $this->actingAs($admin, 'sanctum')
                ->getJson('/api/admin/content')
                ->assertForbidden();
            $this->actingAs($admin, 'sanctum')
                ->getJson('/api/admin/reports')
                ->assertOk();
        }

        $contentModerator = $this->createAdmin(
            'moderator@example.test',
            'content-moderator'
        );
        $this->actingAs($contentModerator, 'sanctum')
            ->getJson('/api/admin/content')
            ->assertOk();
        $this->actingAs($contentModerator, 'sanctum')
            ->getJson('/api/admin/reports')
            ->assertForbidden();

        $nationalAdmin = $this->createAdmin(
            'national@example.test',
            'national-administrator'
        );
        $this->actingAs($nationalAdmin, 'sanctum')
            ->getJson('/api/admin/content')
            ->assertOk();
        $this->actingAs($nationalAdmin, 'sanctum')
            ->getJson('/api/admin/reports')
            ->assertOk();
    }

    public function test_content_and_report_inputs_reject_unsupported_statuses_and_invalid_fields(): void
    {
        $admin = $this->createAdmin();
        $article = $this->createArticle('Existing article');
        $report = $this->createReport('Existing report');

        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/admin/content', [
                'title' => '',
                'body' => str_repeat('x', 1000001),
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['title', 'body']);

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/content/{$article->id}/status", ['status' => 'archived'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/reports?status=archived')
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/reports/{$report->id}/status", ['status' => 'archived'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');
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

    private function createUser(string $email, string $name = 'Test User'): User
    {
        $this->mobileSequence++;

        return User::create([
            'name' => $name,
            'email' => $email,
            'mobile' => str_pad((string) $this->mobileSequence, 10, '0', STR_PAD_LEFT),
            'password' => 'citizen-password',
            'role_id' => Role::where('slug', 'registered-citizen')->value('id'),
            'account_status' => 'active',
        ]);
    }

    private function createArticle(
        string $title,
        string $status = 'draft',
        ?User $author = null
    ): Article {
        return Article::create([
            'title' => $title,
            'slug' => str()->slug($title),
            'excerpt' => 'Article excerpt.',
            'body' => 'Article body.',
            'status' => $status,
            'author_id' => $author?->id,
            'published_at' => $status === 'published' ? now() : null,
        ]);
    }

    private function createReport(
        string $title,
        string $scope = 'national',
        string $status = 'draft',
        ?string $filePath = null
    ): Report {
        return Report::create([
            'title' => $title,
            'description' => 'Report description.',
            'scope' => $scope,
            'status' => $status,
            'methodology' => 'Existing methodology.',
            'data_sources' => 'Existing data sources.',
            'file_path' => $filePath,
            'published_at' => $status === 'published' ? now() : null,
        ]);
    }
}
