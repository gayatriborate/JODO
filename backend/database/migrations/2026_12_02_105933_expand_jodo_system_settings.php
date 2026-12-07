<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('system_settings', function (Blueprint $table) {
            $table->text('platform_description')->nullable()->after('platform_name');
            $table->string('support_email')->nullable()->after('administrator_email');
            $table->string('support_contact')->nullable()->after('support_email');

            $table->boolean('new_user_registration_notifications')->default(true);
            $table->boolean('issue_update_notifications')->default(true);
            $table->boolean('event_notifications')->default(true);
            $table->boolean('community_announcements_notifications')->default(true);
            $table->boolean('admin_activity_notifications')->default(true);

            $table->boolean('allow_citizen_registration')->default(true);
            $table->boolean('allow_community_creation')->default(true);
            $table->boolean('allow_event_creation')->default(true);

            $table->unsignedInteger('otp_expiry_minutes')->default(5);
            $table->unsignedInteger('otp_resend_limit')->default(5);
            $table->unsignedInteger('login_attempt_limit')->default(5);
        });
    }

    public function down(): void
    {
        Schema::table('system_settings', function (Blueprint $table) {
            $table->dropColumn([
                'platform_description',
                'support_email',
                'support_contact',
                'new_user_registration_notifications',
                'issue_update_notifications',
                'event_notifications',
                'community_announcements_notifications',
                'admin_activity_notifications',
                'allow_citizen_registration',
                'allow_community_creation',
                'allow_event_creation',
                'otp_expiry_minutes',
                'otp_resend_limit',
                'login_attempt_limit',
            ]);
        });
    }
};
