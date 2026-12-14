<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class SystemSetting extends Model
{
    protected $fillable = [
        'platform_name',
        'logo_path',
        'platform_description',
        'administrator_email',
        'support_email',
        'support_contact',
        'contact_info',
        'email_notifications',
        'user_notifications',
        'new_user_registration_notifications',
        'issue_update_notifications',
        'event_notifications',
        'community_announcements_notifications',
        'admin_activity_notifications',
        'maintenance_mode',
        'allow_citizen_registration',
        'allow_community_creation',
        'allow_event_creation',
        'paid_community_joining_enabled',
        'otp_expiry_minutes',
        'otp_resend_limit',
        'login_attempt_limit',
        'updated_by_admin_id',
        'content_approver_role_slugs',
    ];

    protected function casts(): array
    {
        return [
            'email_notifications' => 'boolean',
            'user_notifications' => 'boolean',
            'maintenance_mode' => 'boolean',
            'email_notifications' => 'boolean',
            'user_notifications' => 'boolean',
            'new_user_registration_notifications' => 'boolean',
            'issue_update_notifications' => 'boolean',
            'event_notifications' => 'boolean',
            'community_announcements_notifications' => 'boolean',
            'admin_activity_notifications' => 'boolean',
            'allow_citizen_registration' => 'boolean',
            'allow_community_creation' => 'boolean',
            'allow_event_creation' => 'boolean',
            'paid_community_joining_enabled' => 'boolean',
            'content_approver_role_slugs' => 'array',
            'contact_info' => 'array',
        ];
    }

    protected $appends = ['logo_url'];

    public function getLogoUrlAttribute(): ?string
    {
        return $this->logo_path
            ? Storage::disk('public')->url($this->logo_path)
            : null;
    }

    public function updatedBy(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'updated_by_admin_id');
    }
}
