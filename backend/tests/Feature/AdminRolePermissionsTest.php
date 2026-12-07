<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Community;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class AdminRolePermissionsTest extends TestCase
{
    use RefreshDatabase;

    private const MODULE_ENDPOINTS = [
        'dashboard.view' => '/api/admin/dashboard',
        'analytics.view' => '/api/admin/analytics',
        'users.manage' => '/api/admin/users',
        'communities.manage' => '/api/admin/communities',
        'issues.manage' => '/api/admin/issues',
        'events.manage' => '/api/admin/events',
        'content.manage' => '/api/admin/content',
        'reports.manage' => '/api/admin/reports',
    ];

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_role_matrix_is_enforced_for_every_admin_module(): void
    {
        $allowedPermissions = [
            'super-admin' => array_keys(self::MODULE_ENDPOINTS),
            'national-administrator' => array_keys(self::MODULE_ENDPOINTS),
            'state-administrator' => ['dashboard.view', 'analytics.view', 'users.manage', 'communities.manage', 'issues.manage', 'events.manage', 'reports.manage'],
            'district-administrator' => ['dashboard.view', 'analytics.view', 'users.manage', 'communities.manage', 'issues.manage', 'events.manage', 'reports.manage'],
            'community-coordinator' => ['dashboard.view', 'analytics.view', 'users.manage', 'communities.manage', 'events.manage', 'announcements.manage', 'reports.manage'],
            'content-moderator' => ['dashboard.view', 'analytics.view', 'content.manage'],
            'registered-citizen' => [],
        ];

        foreach ($allowedPermissions as $roleSlug => $permissions) {
            $admin = $this->createAdmin($roleSlug);

            foreach (self::MODULE_ENDPOINTS as $permission => $endpoint) {
                $response = $this->actingAs($admin, 'sanctum')->getJson($endpoint);
                in_array($permission, $permissions, true)
                    ? $response->assertOk()
                    : $response->assertForbidden();
            }

            $profile = $this->actingAs($admin, 'sanctum')->getJson('/api/admin/me');
            if ($roleSlug === 'registered-citizen') {
                $profile->assertForbidden();
            } else {
                $profile->assertOk()
                    ->assertJsonPath('admin.role', $roleSlug)
                    ->assertJsonPath('admin.permissions', $this->permissionsFor($roleSlug));
            }

            $websitePage = $this->actingAs($admin, 'sanctum')
                ->getJson('/api/admin/website-pages/home');
            $roleSlug === 'super-admin'
                ? $websitePage->assertOk()
                : $websitePage->assertForbidden();

            $this->actingAs($admin, 'sanctum')
                ->postJson('/api/admin/logout')
                ->assertOk();
        }
    }

    public function test_unauthenticated_and_normal_user_tokens_cannot_access_admin_modules(): void
    {
        foreach (self::MODULE_ENDPOINTS as $endpoint) {
            $this->getJson($endpoint)->assertUnauthorized();
        }

        $user = $this->createUser();
        $token = $user->createToken('normal-user')->plainTextToken;
        $admin = $this->createAdmin('super-admin');
        $this->assertSame($admin->id, $user->id);

        foreach (self::MODULE_ENDPOINTS as $endpoint) {
            $this->withToken($token)->getJson($endpoint)->assertForbidden();
        }
        $this->withToken($token)->postJson('/api/admin/logout')->assertForbidden();
    }

    public function test_inactive_admin_is_rejected_and_its_current_token_is_revoked(): void
    {
        $admin = $this->createAdmin('super-admin');
        $token = $admin->createToken('inactive-admin')->plainTextToken;
        $admin->update(['status' => 'inactive']);

        $this->withToken($token)
            ->getJson('/api/admin/dashboard')
            ->assertForbidden();

        $this->assertDatabaseMissing('personal_access_tokens', [
            'token' => hash('sha256', $token),
        ]);
    }

    public function test_unscoped_admin_roles_cannot_call_mutating_module_routes_directly(): void
    {
        $admin = $this->createAdmin('state-administrator');
        $user = $this->createUser();
        $community = Community::create([
            'name' => 'RBAC Community',
            'slug' => 'rbac-community',
            'description' => 'Authorization test community',
            'status' => 'active',
        ]);

        $issueId = DB::table('civic_issues')->insertGetId([
            'tracking_id' => 'RBAC-ISSUE-1',
            'user_id' => $user->id,
            'title' => 'RBAC issue',
            'category' => 'Roads',
            'description' => 'Authorization test issue',
            'status' => 'Submitted',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $eventId = DB::table('events')->insertGetId([
            'community_id' => $community->id,
            'title' => 'RBAC event',
            'starts_at' => now(),
            'status' => 'draft',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $contentId = DB::table('articles')->insertGetId([
            'title' => 'RBAC article',
            'slug' => 'rbac-article',
            'status' => 'draft',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $reportId = DB::table('reports')->insertGetId([
            'title' => 'RBAC report',
            'status' => 'draft',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/users/{$user->id}/status", ['status' => 'inactive'])
            ->assertForbidden();
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/communities/{$community->id}/status", ['status' => 'inactive'])
            ->assertForbidden();
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/issues/{$issueId}/status", ['status' => 'Resolved'])
            ->assertForbidden();
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/events/{$eventId}/status", ['status' => 'published'])
            ->assertForbidden();
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/content/{$contentId}/status", ['status' => 'published'])
            ->assertForbidden();
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/reports/{$reportId}/status", ['status' => 'published'])
            ->assertForbidden();
    }

    private function createAdmin(string $roleSlug): Admin
    {
        return Admin::create([
            'name' => 'RBAC '.str($roleSlug)->replace('-', ' ')->title(),
            'email' => $roleSlug.'@example.test',
            'password' => 'admin-password',
            'role_id' => Role::where('slug', $roleSlug)->value('id'),
            'status' => 'active',
        ]);
    }

    private function createUser(): User
    {
        return User::create([
            'name' => 'RBAC User',
            'email' => 'rbac-user@example.test',
            'mobile' => '5550000123',
            'password' => 'user-password',
            'role_id' => Role::where('slug', 'registered-citizen')->value('id'),
            'account_status' => 'active',
        ]);
    }

    private function permissionsFor(string $roleSlug): array
    {
        return match ($roleSlug) {
            'super-admin' => [
                'dashboard.view',
                'analytics.view',
                'users.manage',
                'admins.manage',
                'communities.manage',
                'issues.manage',
                'events.manage',
                'announcements.manage',
                'chat.moderate',
                'content.manage',
                'reports.manage',
                'admin.profile',
                'admin.logout',
                'admin.settings',
                'website.manage',
                'payments.manage',
            ],
            'national-administrator' => [
                'dashboard.view',
                'analytics.view',
                'users.manage',
                'admins.manage',
                'communities.manage',
                'issues.manage',
                'events.manage',
                'announcements.manage',
                'chat.moderate',
                'content.manage',
                'reports.manage',
                'admin.profile',
                'admin.logout',
            ],
            'content-moderator' => [
                'dashboard.view',
                'analytics.view',
                'content.manage',
                'reports.moderation',
                'chat.moderate',
                'admin.profile',
                'admin.logout',
            ],
            'state-administrator', 'district-administrator' => [
                'dashboard.view',
                'analytics.view',
                'users.manage',
                'admins.manage',
                'communities.manage',
                'issues.manage',
                'events.manage',
                'announcements.manage',
                'chat.moderate',
                'reports.manage',
                'admin.profile',
                'admin.logout',
            ],
            'community-coordinator' => [
                'dashboard.view',
                'analytics.view',
                'users.manage',
                'communities.manage',
                'events.manage',
                'announcements.manage',
                'chat.moderate',
                'reports.manage',
                'admin.profile',
                'admin.logout',
            ],
            default => ['admin.profile', 'admin.logout'],
        };
    }
}
