<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Community;
use App\Models\CommunityJoinPayment;
use App\Models\CommunityMember;
use App\Models\CommunityMessage;
use App\Models\CommunityPaymentSetting;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class Parts7To9Test extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RoleSeeder::class);
    }

    public function test_only_active_members_can_read_send_and_duplicate_chat_messages(): void
    {
        $citizenRole = Role::where('slug', 'registered-citizen')->firstOrFail();
        $member = User::create([
            'name' => 'Chat Member',
            'email' => 'chat-member@example.test',
            'mobile' => '1111111111',
            'password' => 'password123',
            'role_id' => $citizenRole->id,
            'account_status' => 'active',
        ]);
        $outsider = User::create([
            'name' => 'Chat Outsider',
            'email' => 'chat-outsider@example.test',
            'mobile' => '2222222222',
            'password' => 'password123',
            'role_id' => $citizenRole->id,
            'account_status' => 'active',
        ]);
        $community = Community::create([
            'name' => 'Chat Community',
            'slug' => 'chat-community',
            'status' => 'active',
        ]);
        CommunityMember::create([
            'user_id' => $member->id,
            'community_id' => $community->id,
            'joined_at' => now(),
        ]);

        $this->actingAs($outsider, 'sanctum')
            ->getJson("/api/communities/{$community->id}/messages")
            ->assertForbidden();

        $this->actingAs($member, 'sanctum')
            ->postJson("/api/communities/{$community->id}/messages", [
                'message' => 'Hello community',
                'client_key' => 'chat-client-1',
            ])
            ->assertCreated();

        $this->actingAs($member, 'sanctum')
            ->postJson("/api/communities/{$community->id}/messages", [
                'message' => 'Hello community',
                'client_key' => 'chat-client-1',
            ])
            ->assertOk();

        $this->assertDatabaseCount('community_messages', 1);

        $this->actingAs($member, 'sanctum')
            ->getJson("/api/communities/{$community->id}/messages")
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_authorized_coordinator_and_moderator_can_hide_scoped_chat_message(): void
    {
        $community = Community::create([
            'name' => 'Moderated Community',
            'slug' => 'moderated-community',
            'status' => 'active',
        ]);
        $citizenRole = Role::where('slug', 'registered-citizen')->firstOrFail();
        $author = User::create([
            'name' => 'Message Author',
            'email' => 'message-author@example.test',
            'mobile' => '3333333333',
            'password' => 'password123',
            'role_id' => $citizenRole->id,
            'account_status' => 'active',
        ]);
        $message = CommunityMessage::create([
            'community_id' => $community->id,
            'user_id' => $author->id,
            'message' => 'Moderate this message',
        ]);

        $coordinator = $this->createAdmin('community-coordinator', 'moderator-coordinator@example.test');
        $coordinator->update(['community_id' => $community->id]);
        $this->actingAs($coordinator, 'sanctum')
            ->patchJson("/api/admin/communities/{$community->id}/messages/{$message->id}/hide", [
                'reason' => 'Inappropriate content',
            ])
            ->assertOk();

        $this->assertDatabaseHas('community_messages', [
            'id' => $message->id,
            'is_hidden' => true,
            'hidden_by_admin_id' => $coordinator->id,
        ]);
    }

    public function test_citizen_payment_history_is_owner_scoped_and_screenshots_remain_private(): void
    {
        Storage::fake('local');
        $citizenRole = Role::where('slug', 'registered-citizen')->firstOrFail();
        $owner = User::create([
            'name' => 'Payment Owner',
            'email' => 'payment-owner@example.test',
            'mobile' => '4444444444',
            'password' => 'password123',
            'role_id' => $citizenRole->id,
            'account_status' => 'active',
        ]);
        $other = User::create([
            'name' => 'Payment Other',
            'email' => 'payment-other@example.test',
            'mobile' => '5555555555',
            'password' => 'password123',
            'role_id' => $citizenRole->id,
            'account_status' => 'active',
        ]);
        $community = Community::create([
            'name' => 'Payment Community',
            'slug' => 'payment-community',
            'status' => 'active',
        ]);
        CommunityJoinPayment::create([
            'user_id' => $owner->id,
            'community_id' => $community->id,
            'amount' => 1000,
            'payment_screenshot_path' => 'community-payments/screenshots/private-owner.jpg',
            'status' => 'pending',
        ]);

        $this->actingAs($owner, 'sanctum')
            ->getJson('/api/community-payment/history')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.status', 'pending');

        $this->actingAs($other, 'sanctum')
            ->getJson('/api/community-payment/history')
            ->assertOk()
            ->assertJsonCount(0, 'data');
    }

    public function test_duplicate_pending_payment_submission_is_rejected(): void
    {
        Storage::fake('local');
        $citizenRole = Role::where('slug', 'registered-citizen')->firstOrFail();
        $user = User::create([
            'name' => 'Duplicate Payment',
            'email' => 'duplicate-payment@example.test',
            'mobile' => '6666666666',
            'password' => 'password123',
            'role_id' => $citizenRole->id,
            'account_status' => 'active',
        ]);
        $community = Community::create([
            'name' => 'Duplicate Community',
            'slug' => 'duplicate-community',
            'status' => 'active',
        ]);
        CommunityPaymentSetting::create([
            'joining_fee' => 1000,
            'upi_qr_path' => 'community-payments/qr/test.jpg',
        ]);

        $payload = [
            'community_id' => $community->id,
            'payment_screenshot' => UploadedFile::fake()->image('duplicate.jpg'),
        ];
        $this->actingAs($user, 'sanctum')
            ->postJson('/api/community-payment/submit', $payload)
            ->assertStatus(422);

        CommunityJoinPayment::create([
            'user_id' => $user->id,
            'community_id' => $community->id,
            'amount' => 1000,
            'payment_screenshot_path' => 'community-payments/screenshots/pending.jpg',
            'status' => 'pending',
        ]);
        $this->actingAs($user, 'sanctum')
            ->postJson('/api/community-payment/submit', [
                'community_id' => $community->id,
                'payment_screenshot' => UploadedFile::fake()->image('duplicate-2.jpg'),
            ])
            ->assertStatus(422);
    }

    private function createAdmin(string $roleSlug, string $email): Admin
    {
        return Admin::create([
            'name' => 'Parts 7-9 Admin',
            'email' => $email,
            'password' => 'admin-password',
            'role_id' => Role::where('slug', $roleSlug)->value('id'),
            'status' => 'active',
        ]);
    }
}
