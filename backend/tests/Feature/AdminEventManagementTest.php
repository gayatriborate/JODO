<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Community;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminEventManagementTest extends TestCase
{
    use RefreshDatabase;

    private int $mobileSequence = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_authorized_admin_can_search_filter_and_paginate_events(): void
    {
        $admin = $this->createAdmin();
        $community = $this->createCommunity('Community Alpha');
        $this->createEvent('Public meeting', now()->addDays(1), status: 'published', community: $community);
        $this->createEvent('Planning session', now()->addDays(2), status: 'draft', community: $community);
        $this->createEvent('Public meeting follow-up', now()->addDays(3), status: 'published');
        $this->createEvent('Town hall', now()->addDays(4), status: 'draft');
        $this->createEvent('Budget discussion', now()->addDays(5), status: 'draft');

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/events?per_page=2&page=2')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonPath('meta.last_page', 3)
            ->assertJsonPath('meta.total', 5);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/events?search=follow-up')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.title', 'Public meeting follow-up');

        $this->actingAs($admin, 'sanctum')
            ->getJson("/api/admin/events?status=published&community_id={$community->id}")
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.community.name', 'Community Alpha');

        $date = now()->addDays(2)->toDateString();
        $this->actingAs($admin, 'sanctum')
            ->getJson("/api/admin/events?date_from={$date}&date_to={$date}")
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.title', 'Planning session');
    }

    public function test_event_routes_reject_guests_users_inactive_admins_and_unsupported_roles(): void
    {
        $this->getJson('/api/admin/events')->assertUnauthorized();

        $user = $this->createUser('citizen@example.test');
        $this->actingAs($user, 'sanctum')
            ->getJson('/api/admin/events')
            ->assertForbidden();

        $inactiveAdmin = $this->createAdmin(status: 'inactive');
        $this->actingAs($inactiveAdmin, 'sanctum')
            ->getJson('/api/admin/events')
            ->assertForbidden();

        foreach ([
            'content-moderator',
            'registered-citizen',
        ] as $roleSlug) {
            $admin = $this->createAdmin("{$roleSlug}@example.test", $roleSlug);
            $this->actingAs($admin, 'sanctum')
                ->getJson('/api/admin/events')
                ->assertForbidden();
        }

        $coordinator = $this->createAdmin('coordinator@example.test', 'community-coordinator');
        $this->actingAs($coordinator, 'sanctum')
            ->getJson('/api/admin/events')
            ->assertOk();

        foreach (['state-administrator', 'district-administrator'] as $roleSlug) {
            $admin = $this->createAdmin("{$roleSlug}@example.test", $roleSlug);
            $this->actingAs($admin, 'sanctum')
                ->getJson('/api/admin/events')
                ->assertOk();
        }

        $nationalAdmin = $this->createAdmin(
            'national@example.test',
            'national-administrator'
        );
        $this->actingAs($nationalAdmin, 'sanctum')
            ->getJson('/api/admin/events')
            ->assertOk();
    }

    public function test_event_details_return_related_data_without_sensitive_user_fields(): void
    {
        $admin = $this->createAdmin();
        $community = $this->createCommunity('Details Community');
        $creator = $this->createUser('creator@example.test', 'Event Creator');
        $attendee = $this->createUser('attendee@example.test', 'Event Attendee');
        $event = $this->createEvent(
            'Community clean-up',
            now()->addDays(4),
            status: 'published',
            community: $community,
            creator: $creator
        );
        EventRegistration::create([
            'event_id' => $event->id,
            'user_id' => $attendee->id,
            'registered_at' => now(),
        ]);

        $this->actingAs($admin, 'sanctum')
            ->getJson("/api/admin/events/{$event->id}")
            ->assertOk()
            ->assertJsonPath('event.title', 'Community clean-up')
            ->assertJsonPath('event.community.name', 'Details Community')
            ->assertJsonPath('event.creator.name', 'Event Creator')
            ->assertJsonPath('event.registrations_count', 1)
            ->assertJsonPath('event.description', 'Event description.')
            ->assertJsonMissingPath('event.creator.password')
            ->assertJsonMissingPath('event.creator.remember_token')
            ->assertJsonMissingPath('event.tokens');
    }

    public function test_admin_can_create_edit_and_publish_events_without_changing_registrations_or_creator(): void
    {
        $admin = $this->createAdmin();
        $community = $this->createCommunity('Original Community');
        $updatedCommunity = $this->createCommunity('Updated Community');
        $creator = $this->createUser('creator@example.test', 'Original Creator');
        $attendee = $this->createUser('attendee@example.test');

        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/admin/events', [
                'title' => 'New event',
                'description' => 'Initial event description.',
                'starts_at' => now()->addDays(8)->toISOString(),
                'ends_at' => now()->addDays(8)->addHours(2)->toISOString(),
                'community_id' => $community->id,
                'status' => 'published',
                'created_by' => $creator->id,
            ])
            ->assertCreated()
            ->assertJsonPath('event.title', 'New event')
            ->assertJsonPath('event.status', 'draft')
            ->assertJsonPath('event.creator', null);

        $event = Event::where('title', 'New event')->firstOrFail();
        $event->created_by = $creator->id;
        $event->save();
        EventRegistration::create([
            'event_id' => $event->id,
            'user_id' => $attendee->id,
            'registered_at' => now(),
        ]);

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/events/{$event->id}", [
                'title' => 'Updated event',
                'description' => 'Updated event description.',
                'starts_at' => now()->addDays(9)->toISOString(),
                'ends_at' => null,
                'community_id' => $updatedCommunity->id,
                'status' => 'unapproved',
                'created_by' => null,
            ])
            ->assertOk()
            ->assertJsonPath('event.title', 'Updated event')
            ->assertJsonPath('event.community.name', 'Updated Community')
            ->assertJsonPath('event.creator.name', 'Original Creator')
            ->assertJsonPath('event.registrations_count', 1);

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/events/{$event->id}/status", ['status' => 'published'])
            ->assertOk()
            ->assertJsonPath('event.status', 'published');

        $this->assertDatabaseHas('events', [
            'id' => $event->id,
            'community_id' => $updatedCommunity->id,
            'created_by' => $creator->id,
            'status' => 'published',
        ]);
        $this->assertDatabaseHas('event_registrations', [
            'event_id' => $event->id,
            'user_id' => $attendee->id,
        ]);
    }

    public function test_invalid_event_inputs_and_date_ranges_return_validation_errors(): void
    {
        $admin = $this->createAdmin();

        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/admin/events', [
                'title' => 'Invalid event',
                'starts_at' => now()->addDays(3)->toISOString(),
                'ends_at' => now()->addDays(2)->toISOString(),
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('ends_at');

        $event = $this->createEvent('Valid event', now()->addDays(5));

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/events/{$event->id}/status", ['status' => 'cancelled'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/events/{$event->id}", [
                'ends_at' => now()->addDays(4)->toISOString(),
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('ends_at');

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/events?date_from=2026-11-25&date_to=2026-11-20')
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

    private function createUser(string $email, string $name = 'Test Citizen'): User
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

    private function createCommunity(string $name): Community
    {
        return Community::create([
            'name' => $name,
            'slug' => str()->slug($name),
            'status' => 'active',
        ]);
    }

    private function createEvent(
        string $title,
        $startsAt,
        string $status = 'draft',
        ?Community $community = null,
        ?User $creator = null
    ): Event {
        return Event::create([
            'title' => $title,
            'description' => 'Event description.',
            'starts_at' => $startsAt,
            'ends_at' => null,
            'status' => $status,
            'community_id' => $community?->id,
            'created_by' => $creator?->id,
        ]);
    }
}
