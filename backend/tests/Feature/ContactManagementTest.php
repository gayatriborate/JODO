<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\ContactMessage;
use App\Models\Role;
use App\Models\SystemSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ContactManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RoleSeeder::class);
    }

    private function createAdmin(string $roleSlug, string $email): Admin
    {
        $role = Role::query()->where('slug', $roleSlug)->firstOrFail();

        return Admin::create([
            'name' => ucfirst(str_replace('-', ' ', $roleSlug)),
            'email' => $email,
            'username' => str_replace(['@', '.'], '-', $email),
            'password' => Hash::make('password123'),
            'role_id' => $role->id,
            'status' => 'active',
        ]);
    }

    private function createCitizen(string $email = 'citizen@example.test'): User
    {
        $role = Role::query()->where('slug', 'registered-citizen')->firstOrFail();

        return User::create([
            'name' => 'Asha Citizen',
            'email' => $email,
            'mobile' => '9876543210',
            'password' => Hash::make('password123'),
            'role_id' => $role->id,
            'status' => 'active',
        ]);
    }

    public function test_public_visitor_can_fetch_only_approved_public_contact_fields(): void
    {
        SystemSetting::create([
            'platform_name' => 'JODO',
            'administrator_email' => 'secret-admin@internal.test',
            'support_email' => 'internal-support@internal.test',
            'support_contact' => '+910000000000',
            'contact_info' => [
                'official_email' => 'hello@jodo.org',
                'phone' => '+91 20 1234 5678',
                'whatsapp' => '+91 98765 43210',
                'office_address' => '14 MG Road, Pune',
                'website_url' => 'https://jodo.org',
                'working_hours' => 'Mon-Fri 10am-6pm',
                'google_maps_url' => 'https://maps.google.com/?q=Pune',
                'instagram_url' => 'https://instagram.com/jodo',
                'other_social_urls' => [
                    ['label' => 'Telegram', 'url' => 'https://t.me/jodo'],
                ],
                'privacy_policy' => 'Official privacy policy text.',
            ],
        ]);

        $response = $this->getJson('/api/contact-info')
            ->assertOk()
            ->assertJsonPath('contact_info.official_email', 'hello@jodo.org')
            ->assertJsonPath('contact_info.phone', '+91 20 1234 5678')
            ->assertJsonPath('contact_info.instagram_url', 'https://instagram.com/jodo')
            ->assertJsonPath('contact_info.other_social_urls.0.label', 'Telegram')
            ->assertJsonPath('contact_info.privacy_policy', 'Official privacy policy text.')
            ->assertJsonPath('contact_info.facebook_url', null);

        $json = $response->getContent();
        $this->assertStringNotContainsString('secret-admin@internal.test', $json);
        $this->assertStringNotContainsString('internal-support@internal.test', $json);
        $this->assertStringNotContainsString('+910000000000', $json);
    }

    public function test_public_visitor_and_logged_in_citizen_can_submit_contact_messages_and_notify_super_admin_only(): void
    {
        $superAdmin = $this->createAdmin('super-admin', 'super@jodo.test');
        $inactiveSuper = Admin::create([
            'name' => 'Inactive Super',
            'email' => 'inactive-super@jodo.test',
            'username' => 'inactive-super',
            'password' => Hash::make('password123'),
            'role_id' => $superAdmin->role_id,
            'status' => 'inactive',
        ]);
        $districtAdmin = $this->createAdmin('district-administrator', 'district@jodo.test');

        // 1. Public visitor submission
        $guestRes = $this->postJson('/api/contact-messages', [
            'name' => 'Rohan Mehta',
            'email' => 'rohan@example.test',
            'phone' => '+91 98220 11223',
            'subject' => 'Community Partnership Inquiry',
            'message' => 'Hello team, we would like to collaborate on a civic clean-up drive.',
        ])->assertCreated();

        $guestId = $guestRes->json('submission_id');
        $this->assertDatabaseHas('contact_messages', [
            'id' => $guestId,
            'user_id' => null,
            'email' => 'rohan@example.test',
            'status' => 'new',
            'is_read' => false,
        ]);

        // Only active Super Admin receives exactly 1 notification; inactive/other admins receive 0.
        $this->assertSame(1, $superAdmin->notifications()->count());
        $this->assertSame(0, $inactiveSuper->notifications()->count());
        $this->assertSame(0, $districtAdmin->notifications()->count());

        // 2. Logged-in citizen submission attaches user_id
        $citizen = $this->createCitizen('asha@example.test');
        $citizenRes = $this->actingAs($citizen, 'sanctum')
            ->postJson('/api/contact-messages', [
                'name' => $citizen->name,
                'email' => $citizen->email,
                'subject' => 'Event Inquiry',
                'message' => 'Can you confirm the schedule for the Pune citizen meet next week?',
            ])->assertCreated();

        $this->assertDatabaseHas('contact_messages', [
            'id' => $citizenRes->json('submission_id'),
            'user_id' => $citizen->id,
            'email' => 'asha@example.test',
        ]);
        $this->assertSame(2, $superAdmin->fresh()->notifications()->count());
    }

    public function test_invalid_or_rapid_duplicate_contact_submissions_are_rejected(): void
    {
        $this->postJson('/api/contact-messages', [
            'name' => '',
            'email' => 'not-an-email',
            'phone' => 'invalid@@phone',
            'subject' => '',
            'message' => 'short',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'email', 'phone', 'subject', 'message']);

        // Honeypot triggers rejection
        $this->postJson('/api/contact-messages', [
            'name' => 'Bot',
            'email' => 'bot@example.test',
            'subject' => 'Spam subject',
            'message' => 'Automated spam body content here.',
            'website' => 'https://spam.example.test',
        ])->assertStatus(422);

        $payload = [
            'name' => 'Priya Sharma',
            'email' => 'priya@example.test',
            'subject' => 'Help Request',
            'message' => 'Please share information regarding upcoming citizen workshops.',
        ];
        $this->postJson('/api/contact-messages', $payload)->assertCreated();
        $this->postJson('/api/contact-messages', $payload)->assertStatus(429);
    }

    public function test_public_visitors_citizens_and_non_super_admins_cannot_access_contact_management(): void
    {
        $citizen = $this->createCitizen();
        $nationalAdmin = $this->createAdmin('national-administrator', 'national@jodo.test');
        $moderator = $this->createAdmin('content-moderator', 'mod@jodo.test');
        $message = ContactMessage::create([
            'name' => 'Someone Else',
            'email' => 'other@example.test',
            'subject' => 'Private Inquiry',
            'message' => 'Sensitive private citizen message body.',
            'status' => 'new',
            'is_read' => false,
        ]);

        // Public visitor -> 401
        $this->getJson('/api/admin/contact-messages')->assertStatus(401);
        $this->putJson('/api/admin/contact-info', ['official_email' => 'hack@example.test'])->assertStatus(401);

        // Registered citizen -> 403
        $this->actingAs($citizen, 'sanctum')->getJson('/api/admin/contact-messages')->assertStatus(403);
        $this->actingAs($citizen, 'sanctum')->getJson("/api/admin/contact-messages/{$message->id}")->assertStatus(403);
        $this->actingAs($citizen, 'sanctum')->deleteJson("/api/admin/contact-messages/{$message->id}")->assertStatus(403);
        $this->actingAs($citizen, 'sanctum')->putJson('/api/admin/contact-info', ['official_email' => 'hack@example.test'])->assertStatus(403);

        // Unauthorized other admin roles -> 403
        foreach ([$nationalAdmin, $moderator] as $otherAdmin) {
            $this->actingAs($otherAdmin, 'sanctum')->getJson('/api/admin/contact-messages')->assertStatus(403);
            $this->actingAs($otherAdmin, 'sanctum')->getJson("/api/admin/contact-messages/{$message->id}")->assertStatus(403);
            $this->actingAs($otherAdmin, 'sanctum')->patchJson("/api/admin/contact-messages/{$message->id}/status", ['status' => 'resolved'])->assertStatus(403);
            $this->actingAs($otherAdmin, 'sanctum')->putJson('/api/admin/contact-info', ['official_email' => 'hack@example.test'])->assertStatus(403);
        }
    }

    public function test_super_admin_can_update_clear_official_contact_info_and_manage_messages(): void
    {
        $superAdmin = $this->createAdmin('super-admin', 'super-manage@jodo.test');

        SystemSetting::create([
            'platform_name' => 'JODO',
            'administrator_email' => 'admin@jodo.internal',
        ]);

        // Update official contact info
        $this->actingAs($superAdmin, 'sanctum')
            ->putJson('/api/admin/contact-info', [
                'official_email' => 'contact@jodo.org',
                'phone' => '9822011223',
                'whatsapp' => 'https://wa.me/919876543210',
                'office_address' => 'FC Road, Pune',
                'working_hours' => '10 AM - 6 PM',
                'google_maps_url' => 'https://maps.google.com/?q=Pune',
                'instagram_url' => 'https://instagram.com/jodoindia',
                'linkedin_url' => 'https://linkedin.com/company/jodoindia',
                'other_social_urls' => [
                    ['label' => 'Threads', 'url' => 'https://threads.net/@jodo'],
                ],
                'privacy_policy' => 'Privacy Policy V1',
                'terms_conditions' => null,
            ])
            ->assertOk()
            ->assertJsonPath('contact_info.official_email', 'contact@jodo.org');

        // Existing administrator_email preserved untouched
        $this->assertDatabaseHas('system_settings', [
            'administrator_email' => 'admin@jodo.internal',
        ]);

        // Verify reflected publicly
        $this->getJson('/api/contact-info')
            ->assertOk()
            ->assertJsonPath('contact_info.official_email', 'contact@jodo.org')
            ->assertJsonPath('contact_info.terms_conditions', null);

        // Clear optional fields
        $this->actingAs($superAdmin, 'sanctum')
            ->putJson('/api/admin/contact-info', [
                'official_email' => null,
                'phone' => null,
            ])
            ->assertOk()
            ->assertJsonPath('contact_info.official_email', null)
            ->assertJsonPath('contact_info.phone', null);

        // Message lifecycle (list, detail, read/unread, status, delete)
        $message = ContactMessage::create([
            'name' => 'Vikram Joshi',
            'email' => 'vikram@example.test',
            'phone' => '+91 90000 12345',
            'subject' => 'Volunteer Application',
            'message' => 'Interested in organizing local ward outreach events.',
            'status' => 'new',
            'is_read' => false,
        ]);

        $this->actingAs($superAdmin, 'sanctum')
            ->getJson('/api/admin/contact-messages')
            ->assertOk()
            ->assertJsonPath('counts.total', 1)
            ->assertJsonPath('counts.unread', 1);

        $this->actingAs($superAdmin, 'sanctum')
            ->getJson("/api/admin/contact-messages/{$message->id}")
            ->assertOk()
            ->assertJsonPath('contact_message.name', 'Vikram Joshi');

        $this->actingAs($superAdmin, 'sanctum')
            ->patchJson("/api/admin/contact-messages/{$message->id}/read", ['is_read' => true])
            ->assertOk()
            ->assertJsonPath('contact_message.is_read', true);

        $this->actingAs($superAdmin, 'sanctum')
            ->patchJson("/api/admin/contact-messages/{$message->id}/status", ['status' => 'resolved'])
            ->assertOk()
            ->assertJsonPath('contact_message.status', 'resolved');

        $this->actingAs($superAdmin, 'sanctum')
            ->deleteJson("/api/admin/contact-messages/{$message->id}")
            ->assertOk();

        $this->assertDatabaseMissing('contact_messages', ['id' => $message->id]);
    }
}
