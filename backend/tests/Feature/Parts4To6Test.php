<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Community;
use App\Models\CommunityJoinHistory;
use App\Models\CommunityJoinPayment;
use App\Models\CommunityPaymentSetting;
use App\Models\OtpChallenge;
use App\Models\Role;
use App\Models\State;
use App\Models\District;
use App\Models\SystemSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class Parts4To6Test extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RoleSeeder::class);
    }

    public function test_database_analytics_is_available_and_role_scoped(): void
    {
        $state = State::create(['name' => 'Analytics State', 'code' => 'ANS']);
        $district = District::create(['name' => 'Analytics District', 'state_id' => $state->id]);
        $community = Community::create([
            'name' => 'Analytics Community',
            'slug' => 'analytics-community',
            'state_id' => $state->id,
            'district_id' => $district->id,
            'status' => 'active',
        ]);

        $super = $this->createAdmin('super-admin', 'analytics-super@example.test');
        $this->actingAs($super, 'sanctum')
            ->getJson('/api/admin/analytics?group=monthly')
            ->assertOk()
            ->assertJsonStructure(['data' => ['statistics', 'trend', 'breakdowns', 'filters']]);

        $stateAdmin = $this->createAdmin('state-administrator', 'analytics-state@example.test');
        $stateAdmin->update(['state_id' => $state->id]);
        $this->actingAs($stateAdmin, 'sanctum')
            ->getJson('/api/admin/analytics')
            ->assertOk()
            ->assertJsonPath('data.statistics.total_districts', 1)
            ->assertJsonPath('data.statistics.total_communities', 1);

        $coordinator = $this->createAdmin('community-coordinator', 'analytics-coordinator@example.test');
        $coordinator->update(['community_id' => $community->id]);
        $this->actingAs($coordinator, 'sanctum')
            ->getJson('/api/admin/analytics')
            ->assertOk()
            ->assertJsonStructure(['data' => ['statistics', 'trend', 'breakdowns']]);
    }

    public function test_expanded_settings_persist_and_only_super_admin_can_change_them(): void
    {
        $super = $this->createAdmin('super-admin', 'settings-super-part4@example.test');
        $national = $this->createAdmin('national-administrator', 'settings-national-part4@example.test');

        $payload = [
            'platform_name' => 'JODO Secure',
            'platform_description' => 'National civic platform',
            'administrator_email' => 'administrator@example.test',
            'support_email' => 'support@example.test',
            'support_contact' => '+91-9999999999',
            'email_notifications' => true,
            'user_notifications' => true,
            'new_user_registration_notifications' => true,
            'issue_update_notifications' => true,
            'event_notifications' => true,
            'community_announcements_notifications' => true,
            'admin_activity_notifications' => true,
            'maintenance_mode' => false,
            'allow_citizen_registration' => true,
            'allow_community_creation' => true,
            'allow_event_creation' => true,
            'otp_expiry_minutes' => 10,
            'otp_resend_limit' => 3,
            'login_attempt_limit' => 4,
        ];

        $this->actingAs($super, 'sanctum')
            ->putJson('/api/admin/settings', $payload)
            ->assertOk()
            ->assertJsonPath('settings.platform_name', 'JODO Secure')
            ->assertJsonPath('settings.otp_expiry_minutes', 10);

        $this->actingAs($national, 'sanctum')
            ->putJson('/api/admin/settings', $payload)
            ->assertForbidden();

        $this->actingAs($super, 'sanctum')
            ->getJson('/api/admin/settings')
            ->assertOk()
            ->assertJsonPath('settings.support_email', 'support@example.test');
    }

    public function test_maintenance_blocks_citizens_but_preserves_admin_and_auth_routes(): void
    {
        SystemSetting::create([
            'platform_name' => 'JODO',
            'maintenance_mode' => true,
            'allow_citizen_registration' => true,
        ]);

        $this->getJson('/api/communities')->assertStatus(503);
        $this->getJson('/api/maintenance-status')
            ->assertOk()
            ->assertJsonPath('maintenance_mode', true);
        $this->postJson('/api/admin/login', [
            'email' => 'missing@example.test',
            'password' => 'invalid',
        ])->assertStatus(401);
    }

    public function test_registration_toggle_and_otp_resend_limit_are_enforced(): void
    {
        SystemSetting::create([
            'platform_name' => 'JODO',
            'allow_citizen_registration' => false,
            'otp_expiry_minutes' => 5,
            'otp_resend_limit' => 1,
        ]);

        $this->postJson('/api/register', [
            'fullName' => 'Blocked Citizen',
            'email' => 'blocked@example.test',
            'mobile' => '9999999999',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'state' => 'Rajasthan',
            'district' => 'Jaipur',
            'city' => 'Jaipur',
            'terms' => true,
            'privacy' => true,
        ])->assertStatus(403);

        SystemSetting::query()->update(['allow_citizen_registration' => true]);
        Mail::fake();

        $payload = [
            'fullName' => 'OTP Citizen',
            'email' => 'otp-citizen@example.test',
            'mobile' => '8888888888',
            'state' => 'Rajasthan',
            'district' => 'Jaipur',
            'city' => 'Jaipur',
            'terms' => true,
            'privacy' => true,
        ];

        $this->postJson('/api/register/send-otp', $payload)
            ->assertOk();
        $this->postJson('/api/register/send-otp', $payload)
            ->assertStatus(429);
    }

    public function test_expired_and_invalid_otps_are_rejected(): void
    {
        $expired = OtpChallenge::create([
            'email' => 'expired@example.test',
            'purpose' => 'login',
            'otp_hash' => Hash::make('123456'),
            'expires_at' => now()->subMinute(),
            'attempts' => 0,
        ]);
        $this->postJson('/api/login/verify-otp', [
            'email' => $expired->email,
            'otp' => '123456',
        ])->assertStatus(422)
            ->assertJsonFragment(['message' => 'OTP expired. Please request a new OTP.']);

        $role = Role::where('slug', 'registered-citizen')->firstOrFail();
        User::create([
            'name' => 'OTP Invalid Citizen',
            'email' => 'invalid-otp@example.test',
            'mobile' => '7777777777',
            'password' => 'password123',
            'role_id' => $role->id,
            'account_status' => 'active',
        ]);
        OtpChallenge::create([
            'email' => 'invalid-otp@example.test',
            'purpose' => 'login',
            'otp_hash' => Hash::make('123456'),
            'expires_at' => now()->addMinutes(5),
            'attempts' => 0,
        ]);
        $this->postJson('/api/login/verify-otp', [
            'email' => 'invalid-otp@example.test',
            'otp' => '654321',
        ])->assertStatus(422)
            ->assertJsonFragment(['message' => 'Invalid OTP.']);
    }

    public function test_leave_does_not_reset_free_join_and_approved_payment_activates_membership(): void
    {
        Storage::fake('local');
        $role = Role::where('slug', 'registered-citizen')->firstOrFail();
        $user = User::create([
            'name' => 'Paid Citizen',
            'email' => 'paid-citizen@example.test',
            'mobile' => '6666666666',
            'password' => 'password123',
            'role_id' => $role->id,
            'account_status' => 'active',
        ]);
        $first = Community::create(['name' => 'Free Community', 'slug' => 'free-community', 'status' => 'active']);
        $second = Community::create(['name' => 'Paid Community', 'slug' => 'paid-community', 'status' => 'active']);

        $this->actingAs($user, 'sanctum')
            ->postJson("/api/communities/{$first->id}/join")
            ->assertOk();
        $this->actingAs($user, 'sanctum')
            ->deleteJson('/api/communities/leave')
            ->assertOk();
        $this->actingAs($user, 'sanctum')
            ->postJson("/api/communities/{$second->id}/join")
            ->assertStatus(403)
            ->assertJsonPath('payment_required', true);

        CommunityPaymentSetting::create([
            'joining_fee' => 1000,
            'upi_qr_path' => 'community-payments/qr/test.jpg',
        ]);
        $this->actingAs($user, 'sanctum')
            ->postJson('/api/community-payment/submit', [
                'community_id' => $second->id,
                'payment_screenshot' => UploadedFile::fake()->image('payment.jpg'),
                'transaction_reference' => 'TEST-REFERENCE',
            ])
            ->assertCreated();

        $payment = CommunityJoinPayment::where('user_id', $user->id)->firstOrFail();
        $super = $this->createAdmin('super-admin', 'payment-super@example.test');
        $this->actingAs($super, 'sanctum')
            ->patchJson("/api/admin/community-payments/{$payment->id}/approve")
            ->assertOk();

        $this->assertDatabaseHas('community_members', [
            'user_id' => $user->id,
            'community_id' => $second->id,
        ]);
        $this->assertDatabaseHas('community_join_payments', [
            'id' => $payment->id,
            'status' => 'approved',
        ]);
        $this->assertDatabaseHas('community_join_history', [
            'user_id' => $user->id,
            'community_id' => $second->id,
            'payment_id' => $payment->id,
        ]);
    }

    private function createAdmin(string $roleSlug, string $email): Admin
    {
        return Admin::create([
            'name' => 'Part Test Admin',
            'email' => $email,
            'password' => 'admin-password',
            'role_id' => Role::where('slug', $roleSlug)->value('id'),
            'status' => 'active',
        ]);
    }
}
