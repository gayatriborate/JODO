<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\CivicIssue;
use App\Models\IssueUpdate;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class AdminIssueManagementTest extends TestCase
{
    use RefreshDatabase;

    private int $mobileSequence = 0;
    private int $issueSequence = 0;
    private int $locationSequence = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RoleSeeder::class);
    }

    public function test_authorized_admin_can_search_filter_and_paginate_issues(): void
    {
        $admin = $this->createAdmin();
        $reporter = $this->createUser('target-reporter@example.test', 'Target Reporter');

        $this->createIssue('Water supply', category: 'Infrastructure', status: 'Open');
        $this->createIssue(
            'School repairs',
            category: 'Education',
            status: 'Resolved',
            createdAt: now()->subDays(3)
        );
        $this->createIssue('Clinic staffing', category: 'Health');
        $this->createIssue(
            'Target report',
            category: 'Infrastructure',
            status: 'Under Review',
            reporter: $reporter
        );
        $this->createIssue('Road repair', category: 'Infrastructure');

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/issues?per_page=2&page=2')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonPath('meta.last_page', 3)
            ->assertJsonPath('meta.total', 5);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/issues?search=target-reporter%40example.test')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.title', 'Target report');

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/issues?category=Infrastructure&status=open')
            ->assertOk()
            ->assertJsonPath('meta.total', 2);

        $today = now()->toDateString();
        $this->actingAs($admin, 'sanctum')
            ->getJson("/api/admin/issues?date_from={$today}&date_to={$today}")
            ->assertOk()
            ->assertJsonPath('meta.total', 4);
    }

    public function test_issue_routes_reject_guests_users_inactive_admins_and_unsupported_roles(): void
    {
        $this->getJson('/api/admin/issues')->assertUnauthorized();

        $user = $this->createUser('citizen@example.test');
        $this->actingAs($user, 'sanctum')
            ->getJson('/api/admin/issues')
            ->assertForbidden();

        $inactiveAdmin = $this->createAdmin(status: 'inactive');
        $this->actingAs($inactiveAdmin, 'sanctum')
            ->getJson('/api/admin/issues')
            ->assertForbidden();

        foreach (['community-coordinator', 'content-moderator', 'registered-citizen'] as $roleSlug) {
            $admin = $this->createAdmin(
                email: "{$roleSlug}@example.test",
                roleSlug: $roleSlug
            );
            $this->actingAs($admin, 'sanctum')
                ->getJson('/api/admin/issues')
                ->assertForbidden();
        }

        foreach (['state-administrator', 'district-administrator'] as $roleSlug) {
            $admin = $this->createAdmin(
                email: "{$roleSlug}@example.test",
                roleSlug: $roleSlug
            );
            $this->actingAs($admin, 'sanctum')
                ->getJson('/api/admin/issues')
                ->assertOk();
        }

        $nationalAdmin = $this->createAdmin(
            email: 'national@example.test',
            roleSlug: 'national-administrator'
        );
        $this->actingAs($nationalAdmin, 'sanctum')
            ->getJson('/api/admin/issues')
            ->assertOk();
    }

    public function test_issue_details_include_safe_reporter_location_and_history_data(): void
    {
        $admin = $this->createAdmin();
        $reporter = $this->createUser('reporter@example.test', 'Issue Reporter');
        $reviewer = $this->createUser('reviewer@example.test', 'Issue Reviewer');
        $issue = $this->createIssue(
            'Unsafe crossing',
            description: 'The crossing has no working signal.',
            reporter: $reporter,
            reviewer: $reviewer
        );
        IssueUpdate::create([
            'civic_issue_id' => $issue->id,
            'user_id' => $reporter->id,
            'status' => 'submitted',
            'note' => 'Original report received.',
        ]);
        DB::table('suggestions')->insert([
            'civic_issue_id' => $issue->id,
            'user_id' => $reporter->id,
            'message' => 'Please inspect the nearby school route.',
            'is_anonymous' => false,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->actingAs($admin, 'sanctum')
            ->getJson("/api/admin/issues/{$issue->id}")
            ->assertOk()
            ->assertJsonPath('issue.tracking_id', $issue->tracking_id)
            ->assertJsonPath('issue.description', 'The crossing has no working signal.')
            ->assertJsonPath('issue.reporter.name', 'Issue Reporter')
            ->assertJsonPath('issue.reviewer.name', 'Issue Reviewer')
            ->assertJsonPath('issue.state.name', 'Test State 1')
            ->assertJsonPath('issue.district.name', 'Test District 1')
            ->assertJsonPath('issue.updates.0.note', 'Original report received.')
            ->assertJsonPath('issue.suggestions_count', 1)
            ->assertJsonMissingPath('issue.reporter.password')
            ->assertJsonMissingPath('issue.reporter.remember_token')
            ->assertJsonMissingPath('issue.tokens');
    }

    public function test_status_changes_are_atomic_and_preserve_issue_data_and_existing_history(): void
    {
        $admin = $this->createAdmin();
        $reporter = $this->createUser('reporter@example.test');
        $reviewer = $this->createUser('reviewer@example.test');
        $issue = $this->createIssue(
            'Damaged bridge',
            description: 'Original report description.',
            status: 'submitted',
            reporter: $reporter,
            reviewer: $reviewer
        );
        $originalHistory = IssueUpdate::create([
            'civic_issue_id' => $issue->id,
            'user_id' => $reporter->id,
            'status' => 'submitted',
            'note' => 'Report submitted.',
        ]);
        $issueSnapshot = $issue->only([
            'tracking_id',
            'user_id',
            'title',
            'category',
            'state_id',
            'district_id',
            'description',
            'visibility',
            'reviewer_id',
        ]);

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/issues/{$issue->id}/status", ['status' => 'Under Review'])
            ->assertOk()
            ->assertJsonPath('issue.status', 'Under Review');

        $this->assertDatabaseHas('civic_issues', [
            'id' => $issue->id,
            'status' => 'Under Review',
            'tracking_id' => $issueSnapshot['tracking_id'],
            'user_id' => $reporter->id,
            'reviewer_id' => $reviewer->id,
            'description' => $issueSnapshot['description'],
            'state_id' => $issueSnapshot['state_id'],
            'district_id' => $issueSnapshot['district_id'],
        ]);
        $this->assertDatabaseHas('issue_updates', [
            'id' => $originalHistory->id,
            'note' => 'Report submitted.',
        ]);
        $this->assertDatabaseHas('issue_updates', [
            'civic_issue_id' => $issue->id,
            'user_id' => null,
            'status' => 'Under Review',
            'note' => "Status updated by administrator (Admin ID {$admin->id}).",
        ]);
        $this->assertSame(2, IssueUpdate::where('civic_issue_id', $issue->id)->count());

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/issues/{$issue->id}/status", ['status' => 'Escalated'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');
    }

    public function test_invalid_date_ranges_return_validation_errors(): void
    {
        $admin = $this->createAdmin();

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/issues?date_from=2026-11-25&date_to=2026-11-20')
            ->assertUnprocessable()
            ->assertJsonValidationErrors('date_to');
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

    private function createUser(string $email, string $name = 'Test Reporter'): User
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

    private function createIssue(
        string $title,
        string $category = 'Infrastructure',
        string $status = 'Open',
        string $description = 'Issue description for testing.',
        ?User $reporter = null,
        ?User $reviewer = null,
        $createdAt = null
    ): CivicIssue {
        $this->issueSequence++;
        $this->locationSequence++;
        $stateId = DB::table('states')->insertGetId([
            'name' => "Test State {$this->locationSequence}",
            'code' => "TS{$this->locationSequence}",
            'type' => 'state',
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $districtId = DB::table('districts')->insertGetId([
            'state_id' => $stateId,
            'name' => "Test District {$this->locationSequence}",
            'code' => "TD{$this->locationSequence}",
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $reporter = $reporter ?? $this->createUser("reporter{$this->issueSequence}@example.test");
        $createdAt = $createdAt ?? now()->subMinutes($this->issueSequence);

        $id = DB::table('civic_issues')->insertGetId([
            'tracking_id' => sprintf('ISSUE-%04d', $this->issueSequence),
            'user_id' => $reporter->id,
            'title' => $title,
            'category' => $category,
            'state_id' => $stateId,
            'district_id' => $districtId,
            'description' => $description,
            'visibility' => 'public',
            'status' => $status,
            'reviewer_id' => $reviewer?->id,
            'created_at' => $createdAt,
            'updated_at' => $createdAt,
        ]);

        return CivicIssue::findOrFail($id);
    }
}
