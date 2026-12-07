<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Announcement;
use App\Models\Article;
use App\Models\CivicIssue;
use App\Models\Community;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\IssueUpdate;
use App\Models\Report;
use App\Models\Role;
use App\Models\User;
use App\Models\CommunityMember;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class DynamicUserFeaturesTest extends TestCase
{
    use RefreshDatabase;

    private int $mobileSequence = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RoleSeeder::class);
    }

    public function test_user_apis_reject_guests_admin_tokens_and_inactive_accounts(): void
    {
        $this->getJson('/api/my-issues')->assertUnauthorized();
        $this->postJson('/api/issues')->assertUnauthorized();
        $this->getJson('/api/my-event-registrations')->assertUnauthorized();

        $inactiveUser = $this->createUser('inactive@example.test', 'inactive');
        $this->actingAs($inactiveUser, 'sanctum')
            ->getJson('/api/my-issues')
            ->assertForbidden();

        $admin = Admin::create([
            'name' => 'Admin',
            'email' => 'admin@example.test',
            'password' => 'password',
            'role_id' => Role::where('slug', 'super-admin')->value('id'),
            'status' => 'active',
        ]);
        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/my-issues')
            ->assertForbidden();
    }

    public function test_only_active_communities_and_published_events_content_and_reports_are_public(): void
    {
        $activeCommunity = $this->createCommunity('Active Community', 'active');
        $inactiveCommunity = $this->createCommunity('Inactive Community', 'inactive');
        $publishedEvent = $this->createEvent($activeCommunity, 'published');
        $this->createEvent($activeCommunity, 'draft');
        $publishedArticle = Article::create([
            'title' => 'Published article',
            'slug' => 'published-article',
            'excerpt' => 'Public summary',
            'body' => 'Public article content',
            'status' => 'published',
            'published_at' => now(),
        ]);
        Article::create([
            'title' => 'Draft article',
            'slug' => 'draft-article',
            'status' => 'draft',
        ]);
        $publishedReport = Report::create([
            'title' => 'Published report',
            'description' => 'Public report description',
            'scope' => 'national',
            'status' => 'published',
            'published_at' => now(),
        ]);
        Report::create([
            'title' => 'Draft report',
            'status' => 'draft',
        ]);

        $this->getJson('/api/communities')
            ->assertOk()
            ->assertJsonFragment(['id' => $activeCommunity->id])
            ->assertJsonMissing(['id' => $inactiveCommunity->id]);
        $this->getJson("/api/communities/{$inactiveCommunity->id}")->assertNotFound();

        $this->getJson('/api/events')
            ->assertOk()
            ->assertJsonPath('data.0.id', $publishedEvent->id)
            ->assertJsonMissing(['status' => 'draft']);

        $this->getJson('/api/content')
            ->assertOk()
            ->assertJsonPath('data.0.id', $publishedArticle->id)
            ->assertJsonMissing(['slug' => 'draft-article']);
        $this->getJson('/api/content/draft-article')->assertNotFound();

        $this->getJson('/api/reports')
            ->assertOk()
            ->assertJsonPath('data.0.id', $publishedReport->id)
            ->assertJsonMissing(['title' => 'Draft report']);
    }

  
public function test_community_membership_and_event_registration_are_persisted_without_duplicates(): void
{
    $user = $this->createUser('member@example.test');

    $community = $this->createCommunity('Citizen Community');
    $otherCommunity = $this->createCommunity('Other Community');

    $event = $this->createEvent($community, 'published');

    $this->actingAs($user, 'sanctum');

    // First community join is free.
    $this->postJson("/api/communities/{$community->id}/join")
        ->assertOk();

    // Verify that the first community membership is active.
    $this->assertDatabaseHas('community_members', [
        'user_id' => $user->id,
        'community_id' => $community->id,
        'status' => 'active',
    ]);

    // Second community requires payment approval.
    $this->postJson("/api/communities/{$otherCommunity->id}/join")
        ->assertStatus(403)
        ->assertJsonFragment([
            'payment_required' => true,
        ]);

    // Verify event belongs to the joined community.
    $this->assertEquals($community->id, $event->community_id);

    // Active community member can register for the event.
    $this->postJson("/api/events/{$event->id}/register")
        ->assertCreated();

    // Duplicate registration should be rejected.
    $this->postJson("/api/events/{$event->id}/register")
        ->assertStatus(409);

    // Only one registration should exist.
    $this->assertSame(
        1,
        EventRegistration::where('event_id', $event->id)
            ->where('user_id', $user->id)
            ->count()
    );

    // Registered event should appear in user's registrations.
    $this->getJson('/api/my-event-registrations')
        ->assertOk()
        ->assertJsonPath('data.0.event.id', $event->id);
}

    public function test_citizen_event_and_announcement_access_is_restricted(): void
    {
        $member = $this->createUser('announcement-member@example.test');
        $nonMember = $this->createUser('announcement-outsider@example.test');
        $community = $this->createCommunity('Secure Community');

        CommunityMember::create([
            'user_id' => $member->id,
            'community_id' => $community->id,
            'joined_at' => now(),
            'status' => 'active',
        ]);

        $publishedAnnouncement = Announcement::create([
            'community_id' => $community->id,
            'title' => 'Published update',
            'description' => 'Visible to active members.',
            'status' => 'published',
            'published_at' => now(),
        ]);
        Announcement::create([
            'community_id' => $community->id,
            'title' => 'Draft update',
            'description' => 'Not visible to citizens.',
            'status' => 'draft',
        ]);
        Announcement::create([
            'community_id' => $community->id,
            'title' => 'Expired update',
            'description' => 'No longer visible.',
            'status' => 'published',
            'published_at' => now()->subDays(2),
            'expires_at' => now()->subDay(),
        ]);

        $this->actingAs($member, 'sanctum')
            ->getJson("/api/communities/{$community->id}/announcements")
            ->assertOk()
            ->assertJsonFragment(['title' => 'Published update'])
            ->assertJsonMissing(['title' => 'Draft update'])
            ->assertJsonMissing(['title' => 'Expired update']);

        $this->actingAs($member, 'sanctum')
            ->postJson("/api/communities/{$community->id}/announcements", [
                'title' => 'Citizen created',
                'description' => 'This must be rejected.',
                'status' => 'published',
            ])
            ->assertForbidden();

        $this->patchJson(
            "/api/communities/{$community->id}/announcements/{$publishedAnnouncement->id}",
            ['title' => 'Citizen edited']
        )->assertForbidden();

        $this->patchJson(
            "/api/communities/{$community->id}/announcements/{$publishedAnnouncement->id}/status",
            ['status' => 'draft']
        )->assertForbidden();

        $this->patchJson(
            "/api/communities/{$community->id}/announcements/{$publishedAnnouncement->id}/pin",
            ['is_pinned' => true]
        )->assertForbidden();

        $this->deleteJson(
            "/api/communities/{$community->id}/announcements/{$publishedAnnouncement->id}"
        )->assertForbidden();

        $communityEvent = $this->createEvent($community, 'published');
        $draftEvent = $this->createEvent($community, 'draft');

        $this->actingAs($nonMember, 'sanctum')
            ->postJson("/api/events/{$communityEvent->id}/register")
            ->assertForbidden();

        $this->actingAs($member, 'sanctum')
            ->postJson("/api/events/{$communityEvent->id}/register")
            ->assertCreated();

        $this->actingAs($member, 'sanctum')
            ->postJson("/api/events/{$communityEvent->id}/register")
            ->assertStatus(409);

        $this->actingAs($member, 'sanctum')
            ->getJson("/api/events/{$draftEvent->id}")
            ->assertNotFound();

        $publicEvent = Event::create([
            'title' => 'Public event',
            'description' => 'No community required.',
            'starts_at' => now()->addDay(),
            'status' => 'published',
        ]);

        $this->actingAs($nonMember, 'sanctum')
            ->postJson("/api/events/{$publicEvent->id}/register")
            ->assertCreated();
    }
  
    public function test_issue_creation_binds_reporter_and_keeps_private_issues_owner_scoped(): void
    {
        $owner = $this->createUser('owner@example.test');
        $otherUser = $this->createUser('other@example.test');
        [$stateId, $districtId] = $this->createLocation();

        $response = $this->actingAs($owner, 'sanctum')
            ->postJson('/api/issues', [
                'title' => 'Broken streetlight',
                'category' => 'Infrastructure',
                'description' => 'The light at the crossing has stopped working.',
                'state_id' => $stateId,
                'district_id' => $districtId,
                'visibility' => 'private',
                'user_id' => $otherUser->id,
                'status' => 'Resolved',
                'tracking_id' => 'ATTACKER-TRACKING-ID',
            ])
            ->assertCreated()
            ->assertJsonPath('issue.status', 'Submitted')
            ->assertJsonMissingPath('issue.user_id');

        $issue = CivicIssue::where('tracking_id', $response->json('issue.tracking_id'))->firstOrFail();
        $this->assertSame($owner->id, $issue->user_id);
        $this->assertNotSame('ATTACKER-TRACKING-ID', $issue->tracking_id);
        $this->assertDatabaseHas('issue_updates', [
            'civic_issue_id' => $issue->id,
            'user_id' => $owner->id,
            'status' => 'Submitted',
        ]);

        $this->getJson('/api/issues')->assertOk()->assertJsonMissing(['id' => $issue->id]);
        $this->actingAs($otherUser, 'sanctum')
            ->getJson("/api/issues/{$issue->id}")
            ->assertNotFound();
        $this->actingAs($otherUser, 'sanctum')
            ->getJson('/api/my-issues')
            ->assertOk()
            ->assertJsonMissing(['tracking_id' => $issue->tracking_id]);
        $this->actingAs($owner, 'sanctum')
            ->getJson('/api/my-issues')
            ->assertOk()
            ->assertJsonPath('data.0.tracking_id', $issue->tracking_id);
    }

    public function test_issue_suggestions_are_saved_and_invalid_inputs_are_rejected(): void
    {
        $user = $this->createUser('suggestor@example.test');
        $issue = $this->createIssue($user, 'public');

        $this->actingAs($user, 'sanctum')
            ->postJson("/api/issues/{$issue->id}/suggestions", [
                'message' => 'Please add a pedestrian crossing.',
                'is_anonymous' => true,
            ])
            ->assertCreated();
        $this->assertDatabaseHas('suggestions', [
            'civic_issue_id' => $issue->id,
            'user_id' => $user->id,
            'is_anonymous' => true,
        ]);

        $this->postJson("/api/issues/{$issue->id}/suggestions", ['message' => ''])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('message');
    }

    public function test_profile_updates_validate_location_and_notifications_are_owner_scoped(): void
    {
        $user = $this->createUser('profile@example.test');
        $otherUser = $this->createUser('other-profile@example.test');
        [$stateId, $districtId] = $this->createLocation();
        $this->actingAs($user, 'sanctum')
            ->patchJson('/api/profile', [
                'name' => 'Updated Name',
                'city' => 'Jaipur',
                'state_id' => $stateId,
                'district_id' => $districtId,
            ])
            ->assertOk();
        $this->assertSame('Updated Name', $user->fresh()->name);
        $this->assertDatabaseHas('profiles', [
            'user_id' => $user->id,
            'state_id' => $stateId,
            'district_id' => $districtId,
            'city' => 'Jaipur',
        ]);

        $this->patchJson('/api/profile', ['email' => 'changed@example.test'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('email');
        $this->patchJson('/api/profile', [
            'state_id' => $stateId,
            'district_id' => DB::table('districts')->where('state_id', '!=', $stateId)->value('id') ?? 99999,
        ])->assertUnprocessable();

        $notificationId = DB::table('notifications')->insertGetId([
            'type' => 'App\\Notifications\\TestNotification',
            'uuid' => (string) \Illuminate\Support\Str::uuid(),
            'notifiable_type' => User::class,
            'notifiable_id' => $otherUser->id,
            'data' => json_encode(['message' => 'Private notification']),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $this->patchJson("/api/notifications/{$notificationId}/read")->assertNotFound();
    }

    private function createUser(string $email, string $status = 'active'): User
    {
        $this->mobileSequence++;

        return User::create([
            'name' => 'Test Citizen',
            'email' => $email,
            'mobile' => str_pad((string) $this->mobileSequence, 10, '0', STR_PAD_LEFT),
            'password' => 'citizen-password',
            'role_id' => Role::where('slug', 'registered-citizen')->value('id'),
            'account_status' => $status,
        ]);
    }

    private function createCommunity(string $name, string $status = 'active'): Community
    {
        return Community::create([
            'name' => $name,
            'slug' => str($name)->slug(),
            'description' => 'Test community',
            'category' => 'Social',
            'status' => $status,
        ]);
    }

    private function createEvent(Community $community, string $status): Event
    {
        return Event::create([
            'community_id' => $community->id,
            'title' => "Event {$status}",
            'description' => 'Event description',
            'starts_at' => now()->addDay(),
            'status' => $status,
        ]);
    }

    private function createLocation(): array
    {
        $stateId = DB::table('states')->insertGetId([
            'name' => 'Test State',
            'code' => 'TS',
            'type' => 'state',
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $districtId = DB::table('districts')->insertGetId([
            'state_id' => $stateId,
            'name' => 'Test District',
            'code' => 'TD',
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return [$stateId, $districtId];
    }

    private function createIssue(User $user, string $visibility): CivicIssue
    {
        return CivicIssue::forceCreate([
            'tracking_id' => 'ISSUE-' . fake()->unique()->numerify('#####'),
            'user_id' => $user->id,
            'title' => 'Test issue',
            'category' => 'Infrastructure',
            'description' => 'Test issue description',
            'visibility' => $visibility,
            'status' => 'Submitted',
        ]);
    }
}
