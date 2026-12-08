<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Announcement;
use App\Models\Article;
use App\Models\CivicIssue;
use App\Models\Community;
use App\Models\CommunityJoinHistory;
use App\Models\CommunityJoinPayment;
use App\Models\CommunityMember;
use App\Models\CommunityPaymentSetting;
use App\Models\District;
use App\Models\Event;
use App\Models\Notification;
use App\Models\Profile;
use App\Models\Role;
use App\Models\State;
use App\Models\SystemSetting;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class NotificationSystemTest extends TestCase
{
    use RefreshDatabase;

    private int $sequence = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_admin_notification_endpoints_enforce_auth_isolation_and_read_actions(): void
    {
        $state = $this->createState('Rajasthan');
        $district = $this->createDistrict($state, 'Jaipur');

        $superAdmin = $this->createAdmin('super-admin', 'super-notifs@example.test');
        $otherAdmin = $this->createAdmin('state-administrator', 'other-notifs@example.test', $state->id);

        $this->getJson('/api/admin/notifications')->assertUnauthorized();

        $citizen = $this->createCitizen('citizen-no-admin@example.test', $state, $district);
        $this->actingAs($citizen, 'sanctum')
            ->getJson('/api/admin/notifications')
            ->assertForbidden();

        // Trigger notifications via citizen registration
        $this->postJson('/api/register', [
            'fullName' => 'New Citizen',
            'email' => 'new-citizen@example.test',
            'mobile' => '9876500001',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'state' => 'Rajasthan',
            'district' => 'Jaipur',
            'city' => 'Jaipur',
            'profession' => 'Engineer',
            'language' => 'English',
            'terms' => true,
            'privacy' => true,
        ])->assertCreated();

        $response = $this->actingAs($superAdmin, 'sanctum')
            ->getJson('/api/admin/notifications')
            ->assertOk()
            ->assertJsonPath('unread_count', 1)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'New Citizen Registration');

        $superNotifId = $response->json('data.0.id');
        $this->assertNotNull($superNotifId);

        // Other admin cannot mark superAdmin's notification as read
        $this->actingAs($otherAdmin, 'sanctum')
            ->patchJson("/api/admin/notifications/{$superNotifId}/read")
            ->assertNotFound();

        // Super admin marks single notification read
        $this->actingAs($superAdmin, 'sanctum')
            ->patchJson("/api/admin/notifications/{$superNotifId}/read")
            ->assertOk()
            ->assertJsonPath('unread_count', 0);

        // Verify read-all on multiple notifications for state admin
        $otherAdmin->notify(new \App\Notifications\PlatformNotification('Test 1', 'First message', 'general'));
        $otherAdmin->notify(new \App\Notifications\PlatformNotification('Test 2', 'Second message', 'general'));

        $this->actingAs($otherAdmin, 'sanctum')
            ->getJson('/api/admin/notifications')
            ->assertOk()
            ->assertJsonPath('unread_count', 3);

        $this->actingAs($otherAdmin, 'sanctum')
            ->patchJson('/api/admin/notifications/read-all')
            ->assertOk()
            ->assertJsonPath('unread_count', 0);
    }

    public function test_registration_and_account_updates_notify_user_and_only_authorized_scoped_admins(): void
    {
        $stateA = $this->createState('Rajasthan');
        $districtA = $this->createDistrict($stateA, 'Jaipur');
        $stateB = $this->createState('Gujarat');
        $districtB = $this->createDistrict($stateB, 'Ahmedabad');
        $communityA = $this->createCommunity('Jaipur Volunteers', $stateA->id, $districtA->id);

        $superAdmin = $this->createAdmin('super-admin', 'sa@example.test');
        $nationalAdmin = $this->createAdmin('national-administrator', 'na@example.test');
        $stateAdminA = $this->createAdmin('state-administrator', 'sta@example.test', $stateA->id);
        $stateAdminB = $this->createAdmin('state-administrator', 'stb@example.test', $stateB->id);
        $districtAdminA = $this->createAdmin('district-administrator', 'da@example.test', $stateA->id, $districtA->id);
        $districtAdminB = $this->createAdmin('district-administrator', 'db@example.test', $stateB->id, $districtB->id);
        $coordinatorA = $this->createAdmin('community-coordinator', 'coord@example.test', $stateA->id, $districtA->id, $communityA->id);
        $moderator = $this->createAdmin('content-moderator', 'mod@example.test');

        $this->postJson('/api/register', [
            'fullName' => 'Asha Sharma',
            'email' => 'asha@example.test',
            'mobile' => '9876500002',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'state' => 'Rajasthan',
            'district' => 'Jaipur',
            'city' => 'Jaipur',
            'profession' => 'Teacher',
            'language' => 'Hindi',
            'terms' => true,
            'privacy' => true,
        ])->assertCreated();

        $citizen = User::where('email', 'asha@example.test')->firstOrFail();

        $this->assertSame(['Welcome to JODO'], $this->notificationTitles($citizen));
        $this->assertSame(['New Citizen Registration'], $this->notificationTitles($superAdmin));
        $this->assertSame(['New Citizen Registration'], $this->notificationTitles($nationalAdmin));
        $this->assertSame(['New Citizen Registration'], $this->notificationTitles($stateAdminA));
        $this->assertSame(['New Citizen Registration'], $this->notificationTitles($districtAdminA));

        $this->assertSame([], $this->notificationTitles($stateAdminB));
        $this->assertSame([], $this->notificationTitles($districtAdminB));
        $this->assertSame([], $this->notificationTitles($coordinatorA));
        $this->assertSame([], $this->notificationTitles($moderator));

        $this->actingAs($citizen, 'sanctum')
            ->patchJson('/api/profile', ['city' => 'Udaipur'])
            ->assertOk();

        $this->assertContains('Profile Updated', $this->notificationTitles($citizen));

        $this->actingAs($superAdmin, 'sanctum')
            ->patchJson("/api/admin/users/{$citizen->id}/verification", ['verified' => true])
            ->assertOk();

        $this->assertContains('Account Verified', $this->notificationTitles($citizen));
        $this->assertContains('Account Verified', $this->notificationTitles($stateAdminA));
        $this->assertSame([], $this->notificationTitles($stateAdminB));
    }

    public function test_community_join_and_payment_notifications_respect_permissions_and_scope(): void
    {
        Storage::fake('local');

        $stateA = $this->createState('Maharashtra');
        $districtA = $this->createDistrict($stateA, 'Pune');
        $stateB = $this->createState('Kerala');
        $districtB = $this->createDistrict($stateB, 'Kochi');

        $freeCommunity = $this->createCommunity('Pune Civic Club', $stateA->id, $districtA->id);
        $paidCommunity = $this->createCommunity('Pune Heritage Forum', $stateA->id, $districtA->id);

        CommunityPaymentSetting::create([
            'upi_qr_path' => 'community-payments/qr/test.png',
            'upi_id' => 'jodo@upi',
            'joining_fee' => 250,
            'instructions' => 'Pay and upload screenshot.',
        ]);

        $superAdmin = $this->createAdmin('super-admin', 'sa-pay@example.test');
        $nationalAdmin = $this->createAdmin('national-administrator', 'na-pay@example.test');
        $stateAdminA = $this->createAdmin('state-administrator', 'sta-pay@example.test', $stateA->id);
        $stateAdminB = $this->createAdmin('state-administrator', 'stb-pay@example.test', $stateB->id);
        $coordinatorFree = $this->createAdmin('community-coordinator', 'cf-pay@example.test', $stateA->id, $districtA->id, $freeCommunity->id);
        $moderator = $this->createAdmin('content-moderator', 'mod-pay@example.test');

        $citizen = $this->createCitizen('member@example.test', $stateA, $districtA);

        // First community join (free)
        $this->actingAs($citizen, 'sanctum')
            ->postJson("/api/communities/{$freeCommunity->id}/join")
            ->assertOk();

        $this->assertContains('Community Joined', $this->notificationTitles($citizen));
        $this->assertContains('New Community Member', $this->notificationTitles($superAdmin));
        $this->assertContains('New Community Member', $this->notificationTitles($nationalAdmin));
        $this->assertContains('New Community Member', $this->notificationTitles($stateAdminA));
        $this->assertContains('New Community Member', $this->notificationTitles($coordinatorFree));
        $this->assertNotContains('New Community Member', $this->notificationTitles($stateAdminB));
        $this->assertNotContains('New Community Member', $this->notificationTitles($moderator));

        // Second community requires payment
        $this->actingAs($citizen, 'sanctum')
            ->post('/api/community-payment/submit', [
                'community_id' => $paidCommunity->id,
                'payment_screenshot' => UploadedFile::fake()->image('proof.png'),
                'transaction_reference' => 'UTR12345',
            ])
            ->assertCreated();

        $payment = CommunityJoinPayment::firstOrFail();

        $this->assertContains('Community Payment Submitted', $this->notificationTitles($citizen));
        // Only super-admin holds PAYMENTS_MANAGE
        $this->assertContains('New Community Payment Request', $this->notificationTitles($superAdmin));
        $this->assertNotContains('New Community Payment Request', $this->notificationTitles($nationalAdmin));
        $this->assertNotContains('New Community Payment Request', $this->notificationTitles($stateAdminA));
        $this->assertNotContains('New Community Payment Request', $this->notificationTitles($coordinatorFree));
        $this->assertNotContains('New Community Payment Request', $this->notificationTitles($moderator));

        $this->actingAs($superAdmin, 'sanctum')
            ->patchJson("/api/admin/community-payments/{$payment->id}/approve")
            ->assertOk();

        $userNotifs = $this->actingAs($citizen, 'sanctum')
            ->getJson('/api/notifications')
            ->assertOk()
            ->json('data');

        $messages = array_map(fn ($n) => $n['data']['message'] ?? null, $userNotifs);
        $this->assertContains('Your community payment was approved.', $messages);
    }

    public function test_issues_events_announcements_ideas_and_admin_actions_notify_correctly(): void
    {
        $stateA = $this->createState('Karnataka');
        $districtA = $this->createDistrict($stateA, 'Bengaluru');
        $stateB = $this->createState('Assam');
        $districtB = $this->createDistrict($stateB, 'Guwahati');
        $communityA = $this->createCommunity('Bengaluru Ward 5', $stateA->id, $districtA->id);

        $superAdmin = $this->createAdmin('super-admin', 'sa-all@example.test');
        $nationalAdmin = $this->createAdmin('national-administrator', 'na-all@example.test');
        $stateAdminA = $this->createAdmin('state-administrator', 'sta-all@example.test', $stateA->id);
        $stateAdminB = $this->createAdmin('state-administrator', 'stb-all@example.test', $stateB->id);
        $districtAdminA = $this->createAdmin('district-administrator', 'da-all@example.test', $stateA->id, $districtA->id);
        $coordinatorA = $this->createAdmin('community-coordinator', 'coord-all@example.test', $stateA->id, $districtA->id, $communityA->id);
        $moderator = $this->createAdmin('content-moderator', 'mod-all@example.test');

        $reporter = $this->createCitizen('reporter@example.test', $stateA, $districtA);
        $member = $this->createCitizen('member2@example.test', $stateA, $districtA);

        CommunityMember::create([
            'community_id' => $communityA->id,
            'user_id' => $member->id,
            'status' => 'active',
        ]);
        CommunityJoinHistory::create([
            'user_id' => $member->id,
            'community_id' => $communityA->id,
            'joined_at' => now(),
        ]);

        // 1. Issue submission & suggestion & admin status update
        $issueRes = $this->actingAs($reporter, 'sanctum')
            ->postJson('/api/issues', [
                'title' => 'Broken Streetlights',
                'category' => 'Infrastructure',
                'description' => 'Streetlights out on Main Road.',
                'state_id' => $stateA->id,
                'district_id' => $districtA->id,
                'visibility' => 'public',
            ])
            ->assertCreated();

        $issueId = $issueRes->json('issue.id');

        $this->assertContains('Civic Issue Submitted', $this->notificationTitles($reporter));
        $this->assertContains('New Civic Issue Reported', $this->notificationTitles($superAdmin));
        $this->assertContains('New Civic Issue Reported', $this->notificationTitles($stateAdminA));
        $this->assertContains('New Civic Issue Reported', $this->notificationTitles($districtAdminA));
        $this->assertNotContains('New Civic Issue Reported', $this->notificationTitles($stateAdminB));
        $this->assertNotContains('New Civic Issue Reported', $this->notificationTitles($coordinatorA));
        $this->assertNotContains('New Civic Issue Reported', $this->notificationTitles($moderator));

        $this->actingAs($member, 'sanctum')
            ->postJson("/api/issues/{$issueId}/suggestions", [
                'message' => 'Consider solar LED poles.',
            ])
            ->assertCreated();

        $this->assertContains('New Suggestion on Your Issue', $this->notificationTitles($reporter));

        $this->actingAs($districtAdminA, 'sanctum')
            ->patchJson("/api/admin/issues/{$issueId}/status", [
                'status' => 'In Progress',
                'note' => 'Team dispatched.',
            ])
            ->assertOk();

        $this->assertContains('Issue Status Updated', $this->notificationTitles($reporter));
        $this->assertContains('Civic Issue Status Changed', $this->notificationTitles($stateAdminA));
        // Actor should not receive duplicate self-notification
        $this->assertNotContains('Civic Issue Status Changed', $this->notificationTitles($districtAdminA));

        // 2. Event publish, registration & update
        $event = Event::create([
            'community_id' => $communityA->id,
            'state_id' => $stateA->id,
            'district_id' => $districtA->id,
            'title' => 'Townhall Cleanup Drive',
            'description' => 'Neighborhood clean-up.',
            'starts_at' => now()->addDays(5),
            'status' => 'draft',
            'created_by_admin_id' => $coordinatorA->id,
        ]);

        $this->actingAs($coordinatorA, 'sanctum')
            ->patchJson("/api/admin/events/{$event->id}/status", ['status' => 'published'])
            ->assertOk();

        $this->assertContains('New Community Event', $this->notificationTitles($member));
        $this->assertContains('Event Published', $this->notificationTitles($stateAdminA));
        $this->assertNotContains('Event Published', $this->notificationTitles($stateAdminB));
        $this->assertNotContains('Event Published', $this->notificationTitles($moderator));

        $this->actingAs($member, 'sanctum')
            ->postJson("/api/events/{$event->id}/register", [
                'full_name' => $member->name,
                'email' => $member->email,
                'mobile' => $member->mobile,
            ])
            ->assertCreated();

        $this->assertContains('Event Registration Confirmed', $this->notificationTitles($member));
        $this->assertContains('New Event Registration', $this->notificationTitles($coordinatorA));
        $this->assertNotContains('New Event Registration', $this->notificationTitles($moderator));

        $this->actingAs($coordinatorA, 'sanctum')
            ->patchJson("/api/admin/events/{$event->id}", [
                'venue' => 'City Park Gate 2',
            ])
            ->assertOk();

        $this->assertContains('Registered Event Updated', $this->notificationTitles($member));

        // 3. Community announcement published
        $this->actingAs($coordinatorA, 'sanctum')
            ->postJson("/api/admin/communities/{$communityA->id}/announcements", [
                'title' => 'Water Supply Maintenance',
                'description' => 'Scheduled from 10 AM to 2 PM.',
                'status' => 'published',
            ])
            ->assertCreated();

        $memberNotifs = $this->actingAs($member, 'sanctum')->getJson('/api/notifications')->assertOk()->json('data');
        $memberMessages = array_map(fn ($n) => $n['data']['message'] ?? null, $memberNotifs);
        $this->assertContains('New community announcement: Water Supply Maintenance', $memberMessages);
        $this->assertContains('Community Announcement Published', $this->notificationTitles($stateAdminA));
        $this->assertNotContains('Community Announcement Published', $this->notificationTitles($moderator));

        // 4. Citizen idea & content moderation
        $ideaRes = $this->actingAs($reporter, 'sanctum')
            ->postJson('/api/ideas', [
                'title' => 'Rainwater Harvesting Subsidies',
                'category' => 'Sustainability',
                'body' => 'Detailed proposal for rooftop harvesting.',
            ])
            ->assertCreated();

        $articleId = $ideaRes->json('idea.id');

        $this->assertContains('Idea Submitted for Review', $this->notificationTitles($reporter));
        $this->assertContains('New Public Idea Submitted', $this->notificationTitles($moderator));
        $this->assertContains('New Public Idea Submitted', $this->notificationTitles($superAdmin));
        $this->assertContains('New Public Idea Submitted', $this->notificationTitles($nationalAdmin));
        $this->assertNotContains('New Public Idea Submitted', $this->notificationTitles($stateAdminA));
        $this->assertNotContains('New Public Idea Submitted', $this->notificationTitles($coordinatorA));

        $this->actingAs($moderator, 'sanctum')
            ->patchJson("/api/admin/content/{$articleId}/status", ['status' => 'under_review'])
            ->assertOk();

        $this->assertContains('Idea Moderation Update', $this->notificationTitles($reporter));
        $this->assertContains('Content Status Updated', $this->notificationTitles($superAdmin));
        $this->assertNotContains('Content Status Updated', $this->notificationTitles($moderator));

        $this->actingAs($superAdmin, 'sanctum')
            ->patchJson("/api/admin/content/{$articleId}/status", ['status' => 'approved'])
            ->assertOk();

        $this->assertContains('Content Status Updated', $this->notificationTitles($moderator));

        // 5. Admin account creation notifies super/national and same-state admin, not other-state/coordinator/moderator
        $districtRoleId = Role::where('slug', 'district-administrator')->value('id');
        $this->actingAs($superAdmin, 'sanctum')
            ->postJson('/api/admin/admins', [
                'name' => 'New District Admin',
                'email' => 'new-da@example.test',
                'username' => 'new_district_admin',
                'role_id' => $districtRoleId,
                'state_id' => $stateA->id,
                'district_id' => $districtA->id,
                'password' => 'StrongPass123!',
                'password_confirmation' => 'StrongPass123!',
            ])
            ->assertCreated();

        $this->assertContains('Admin Account Created', $this->notificationTitles($nationalAdmin));
        $this->assertContains('Admin Account Created', $this->notificationTitles($stateAdminA));
        $this->assertNotContains('Admin Account Created', $this->notificationTitles($stateAdminB));
        $this->assertNotContains('Admin Account Created', $this->notificationTitles($coordinatorA));
        $this->assertNotContains('Admin Account Created', $this->notificationTitles($moderator));
    }

    public function test_system_settings_flags_control_notification_dispatch(): void
    {
        $state = $this->createState('Punjab');
        $district = $this->createDistrict($state, 'Ludhiana');
        $superAdmin = $this->createAdmin('super-admin', 'sa-settings@example.test');

        SystemSetting::create([
            'user_notifications' => false,
            'new_user_registration_notifications' => false,
            'issue_update_notifications' => false,
            'event_notifications' => false,
            'community_announcements_notifications' => false,
            'admin_activity_notifications' => false,
        ]);

        $this->postJson('/api/register', [
            'fullName' => 'Muted User',
            'email' => 'muted@example.test',
            'mobile' => '9876500099',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'state' => 'Punjab',
            'district' => 'Ludhiana',
            'city' => 'Ludhiana',
            'profession' => 'Doctor',
            'language' => 'Punjabi',
            'terms' => true,
            'privacy' => true,
        ])->assertCreated();

        $user = User::where('email', 'muted@example.test')->firstOrFail();
        $this->actingAs($user, 'sanctum')
            ->postJson('/api/issues', [
                'title' => 'Muted Issue',
                'category' => 'Health',
                'description' => 'Testing suppressed notifications.',
                'state_id' => $state->id,
                'district_id' => $district->id,
                'visibility' => 'public',
            ])
            ->assertCreated();

        $this->assertSame(0, Notification::query()->count());
        $this->assertSame([], $this->notificationTitles($superAdmin));
    }

    private function notificationTitles(Admin|User $notifiable): array
    {
        return $notifiable->notifications()
            ->get()
            ->map(fn (Notification $n) => $n->data['title'] ?? null)
            ->filter()
            ->values()
            ->all();
    }

    private function createState(string $name): State
    {
        $this->sequence++;
        return State::create([
            'name' => $name,
            'code' => 'S' . $this->sequence,
            'type' => 'state',
            'is_active' => true,
        ]);
    }

    private function createDistrict(State $state, string $name): District
    {
        $this->sequence++;
        return District::create([
            'state_id' => $state->id,
            'name' => $name,
            'code' => 'D' . $this->sequence,
            'is_active' => true,
        ]);
    }

    private function createCommunity(string $name, ?int $stateId = null, ?int $districtId = null): Community
    {
        $this->sequence++;
        return Community::create([
            'name' => $name,
            'slug' => str($name . '-' . $this->sequence)->slug(),
            'status' => 'active',
            'state_id' => $stateId,
            'district_id' => $districtId,
        ]);
    }

    private function createAdmin(
        string $roleSlug,
        string $email,
        ?int $stateId = null,
        ?int $districtId = null,
        ?int $communityId = null
    ): Admin {
        $this->sequence++;
        return Admin::create([
            'name' => 'Admin ' . $roleSlug . ' ' . $this->sequence,
            'email' => $email,
            'username' => 'admin_' . str_replace('-', '_', $roleSlug) . '_' . $this->sequence,
            'password' => 'TestPassword123!',
            'role_id' => Role::where('slug', $roleSlug)->value('id'),
            'state_id' => $stateId,
            'district_id' => $districtId,
            'community_id' => $communityId,
            'status' => 'active',
            'must_change_password' => false,
            'password_changed_at' => now(),
        ]);
    }

    private function createCitizen(string $email, State $state, District $district): User
    {
        $this->sequence++;
        $roleId = Role::where('slug', 'registered-citizen')->value('id');

        $user = User::create([
            'name' => 'Citizen ' . $this->sequence,
            'email' => $email,
            'mobile' => '98765' . str_pad((string) $this->sequence, 5, '0', STR_PAD_LEFT),
            'password' => 'password123',
            'role_id' => $roleId,
            'account_status' => 'active',
        ]);

        Profile::create([
            'user_id' => $user->id,
            'state_id' => $state->id,
            'district_id' => $district->id,
            'city' => $district->name,
        ]);

        return $user;
    }
}
