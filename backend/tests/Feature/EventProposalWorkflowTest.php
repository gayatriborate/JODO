<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Community;
use App\Models\CommunityMember;
use App\Models\District;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Role;
use App\Models\State;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EventProposalWorkflowTest extends TestCase
{
    use RefreshDatabase;

    private int $mobileSequence = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_citizen_can_submit_event_and_assigned_state_admin_can_approve_and_publish_it(): void
    {
        $state = State::create(['name' => 'Test State', 'code' => 'TS', 'type' => 'state', 'is_active' => true]);
        $user = $this->createUser('citizen@example.test');

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/event-proposals', [
                'title' => 'Community Health Camp',
                'description' => 'A public health awareness camp.',
                'category' => 'Health',
                'state_id' => $state->id,
                'starts_at' => now()->addDays(10)->toISOString(),
                'venue' => 'Community Hall',
            ])
            ->assertCreated()
            ->assertJsonPath('proposal.approval_status', 'pending')
            ->assertJsonPath('proposal.status', 'draft');

        $event = Event::where('title', 'Community Health Camp')->firstOrFail();

        $wrongState = State::create(['name' => 'Other State', 'code' => 'OS', 'type' => 'state', 'is_active' => true]);
        $wrongAdmin = $this->createAdmin('wrong-state@example.test', 'state-administrator', [
            'state_id' => $wrongState->id,
        ]);
        $this->actingAs($wrongAdmin, 'sanctum')
            ->getJson('/api/admin/event-proposals')
            ->assertOk()
            ->assertJsonCount(0, 'data');

        $stateAdmin = $this->createAdmin('state-admin@example.test', 'state-administrator', [
            'state_id' => $state->id,
        ]);

        $this->actingAs($stateAdmin, 'sanctum')
            ->getJson('/api/admin/event-proposals')
            ->assertOk()
            ->assertJsonPath('data.0.id', $event->id);

        $this->actingAs($stateAdmin, 'sanctum')
            ->patchJson("/api/admin/event-proposals/{$event->id}/review", [
                'action' => 'approved',
            ])
            ->assertOk()
            ->assertJsonPath('proposal.approval_status', 'approved')
            ->assertJsonPath('proposal.status', 'published');

        $this->assertDatabaseHas('events', [
            'id' => $event->id,
            'approval_status' => 'approved',
            'status' => 'published',
            'reviewed_by_admin_id' => $stateAdmin->id,
        ]);

        $this->actingAs($stateAdmin, 'sanctum')
            ->getJson('/api/admin/events')
            ->assertOk()
            ->assertJsonPath('meta.total', 1);

        $this->getJson('/api/events')
            ->assertOk()
            ->assertJsonFragment(['title' => 'Community Health Camp']);
    }

    public function test_community_event_proposal_is_routed_only_to_its_community_coordinator(): void
    {
        $state = State::create(['name' => 'Test State', 'code' => 'TS', 'type' => 'state', 'is_active' => true]);
        $district = District::create(['name' => 'Test District', 'code' => 'TD', 'state_id' => $state->id, 'is_active' => true]);
        $community = Community::create([
            'name' => 'Citizen Community',
            'slug' => 'citizen-community',
            'status' => 'active',
            'state_id' => $state->id,
            'district_id' => $district->id,
        ]);
        $user = $this->createUser('member@example.test');
        CommunityMember::create([
            'user_id' => $user->id,
            'community_id' => $community->id,
            'joined_at' => now(),
            'status' => 'active',
        ]);

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/event-proposals', [
                'title' => 'Community Sports Day',
                'description' => 'Sports and games for the community.',
                'community_id' => $community->id,
                'starts_at' => now()->addDays(12)->toISOString(),
            ])
            ->assertCreated();

        $event = Event::where('title', 'Community Sports Day')->firstOrFail();

        $districtAdmin = $this->createAdmin('district@example.test', 'district-administrator', [
            'district_id' => $district->id,
        ]);
        $this->actingAs($districtAdmin, 'sanctum')
            ->getJson('/api/admin/event-proposals')
            ->assertOk()
            ->assertJsonCount(0, 'data');

        $coordinator = $this->createAdmin('coordinator@example.test', 'community-coordinator', [
            'community_id' => $community->id,
        ]);
        $this->actingAs($coordinator, 'sanctum')
            ->getJson('/api/admin/event-proposals')
            ->assertOk()
            ->assertJsonPath('data.0.id', $event->id);

        $this->actingAs($districtAdmin, 'sanctum')
            ->patchJson("/api/admin/event-proposals/{$event->id}/review", [
                'action' => 'approved',
            ])
            ->assertForbidden();
    }

    public function test_request_changes_can_be_resubmitted_and_unapproved_proposals_cannot_be_published_directly(): void
    {
        $state = State::create(['name' => 'Test State', 'code' => 'TS', 'type' => 'state', 'is_active' => true]);
        $user = $this->createUser('submitter@example.test');

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/event-proposals', [
                'title' => 'Local Awareness Event',
                'description' => 'Initial details for the event.',
                'state_id' => $state->id,
                'starts_at' => now()->addDays(15)->toISOString(),
            ])
            ->assertCreated();

        $event = Event::where('title', 'Local Awareness Event')->firstOrFail();
        $admin = $this->createAdmin('state-admin@example.test', 'state-administrator', [
            'state_id' => $state->id,
        ]);

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/events/{$event->id}/status", ['status' => 'published'])
            ->assertForbidden();

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/event-proposals/{$event->id}/review", [
                'action' => 'changes_requested',
                'feedback' => 'Please add the venue and a clearer event description.',
            ])
            ->assertOk()
            ->assertJsonPath('proposal.approval_status', 'changes_requested');

        $this->actingAs($user, 'sanctum')
            ->patchJson("/api/event-proposals/{$event->id}", [
                'title' => 'Local Awareness Event Updated',
                'description' => 'Updated event details with the requested information.',
                'state_id' => $state->id,
                'venue' => 'Town Hall',
                'starts_at' => now()->addDays(16)->toISOString(),
            ])
            ->assertOk()
            ->assertJsonPath('proposal.approval_status', 'pending')
            ->assertJsonPath('proposal.title', 'Local Awareness Event Updated');
    }

    public function test_event_registration_form_data_is_saved_and_returned_to_authorized_event_admin(): void
    {
        $user = $this->createUser('attendee@example.test');
        $event = Event::create([
            'title' => 'Open Public Event',
            'description' => 'Open event for registration.',
            'starts_at' => now()->addDays(5),
            'status' => 'published',
        ]);

        $this->actingAs($user, 'sanctum')
            ->postJson("/api/events/{$event->id}/register", [
                'full_name' => 'Attendee Full Name',
                'email' => 'attendee.contact@example.test',
                'mobile' => '9876543210',
                'city' => 'Pune',
                'notes' => 'Vegetarian meal preferred.',
            ])
            ->assertCreated()
            ->assertJsonPath('registration.full_name', 'Attendee Full Name');

        $admin = $this->createAdmin('super-admin@example.test', 'super-admin');
        $this->actingAs($admin, 'sanctum')
            ->getJson("/api/admin/events/{$event->id}")
            ->assertOk()
            ->assertJsonPath('event.registrations.0.full_name', 'Attendee Full Name')
            ->assertJsonPath('event.registrations.0.email', 'attendee.contact@example.test')
            ->assertJsonPath('event.registrations.0.mobile', '9876543210')
            ->assertJsonPath('event.registrations.0.city', 'Pune');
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

    private function createAdmin(string $email, string $role, array $scope = []): Admin
    {
        return Admin::create([
            'name' => 'Test Admin',
            'email' => $email,
            'password' => 'admin-password',
            'role_id' => Role::where('slug', $role)->value('id'),
            'status' => 'active',
            'must_change_password' => false,
            ...$scope,
        ]);
    }
}
