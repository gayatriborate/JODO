<?php

namespace App\Http\Controllers;

use App\Models\Admin;
use App\Models\Role;
use App\Models\SystemSetting;
use App\Support\AdminPermissions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class SystemSettingController extends Controller
{
    public function publicBranding(): JsonResponse
    {
        $settings = SystemSetting::query()->first();

        return response()->json([
            'platform_name' => $settings?->platform_name ?: 'JODO',
            'logo_url' => $settings?->logo_url,
        ]);
    }

    public function show(Request $request): JsonResponse
    {
        $this->authorizeSettings($request);

        return response()->json([
            'settings' => $this->currentSettings(),
            'approver_role_options' => $this->contentApproverRoleOptions(),
        ]);
    }

    public function update(Request $request): JsonResponse
    {
    $this->authorizeSettings($request);

    $validated = $request->validate([
        'platform_name' => ['required', 'string', 'max:100'],
        'platform_description' => ['nullable', 'string', 'max:1000'],
        'administrator_email' => ['nullable', 'email', 'max:255'],
        'support_email' => ['nullable', 'email', 'max:255'],
        'support_contact' => ['nullable', 'regex:/^[0-9]{10}$/'],
        'email_notifications' => ['required', 'boolean'],
        'user_notifications' => ['required', 'boolean'],
        'new_user_registration_notifications' => ['sometimes', 'boolean'],
        'issue_update_notifications' => ['sometimes', 'boolean'],
        'event_notifications' => ['sometimes', 'boolean'],
        'community_announcements_notifications' => ['sometimes', 'boolean'],
        'admin_activity_notifications' => ['sometimes', 'boolean'],
        'maintenance_mode' => ['required', 'boolean'],
        'allow_citizen_registration' => ['sometimes', 'boolean'],
        'allow_community_creation' => ['sometimes', 'boolean'],
        'allow_event_creation' => ['sometimes', 'boolean'],
        'paid_community_joining_enabled' => ['sometimes', 'boolean'],
        'otp_expiry_minutes' => ['sometimes', 'integer', 'min:1', 'max:60'],
        'otp_resend_limit' => ['sometimes', 'integer', 'min:1', 'max:20'],
        'login_attempt_limit' => ['sometimes', 'integer', 'min:1', 'max:20'],
        'content_approver_role_slugs' => ['sometimes', 'array', 'min:1', 'max:7'],
        'content_approver_role_slugs.*' => [
            'required',
            'string',
            Rule::in($this->contentApproverRoleOptions()->pluck('slug')->all()),
        ],
    ], [
        'support_contact.regex' => 'Support contact must be exactly 10 digits.',
    ]);

    if (
        array_key_exists('content_approver_role_slugs', $validated)
        && ! in_array('super-admin', $validated['content_approver_role_slugs'], true)
    ) {
        return response()->json([
            'message' => 'The Super Admin role must remain authorized to approve content.',
        ], 422);
    }

    $settings = SystemSetting::firstOrNew([]);
    $settings->fill($validated);
    $settings->updated_by_admin_id = $request->user()->id;
    $settings->save();

    return response()->json([
        'message' => 'System settings saved successfully.',
        'settings' => $this->currentSettings(),
        'approver_role_options' => $this->contentApproverRoleOptions(),
    ]);
}


    public function uploadLogo(Request $request): JsonResponse
    {
        $this->authorizeSettings($request);

        $data = $request->validate([
            'logo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ], [
            'logo.required' => 'Please select a logo image to upload.',
            'logo.image' => 'Unsupported logo format. Please upload JPG, PNG, or WEBP.',
            'logo.mimes' => 'Unsupported logo format. Please upload JPG, PNG, or WEBP.',
            'logo.max' => 'Logo size exceeds 5 MB. Please upload a smaller image.',
        ]);

        $settings = $this->currentSettings();
        $oldPath = $settings->logo_path;
        $storedPath = $data['logo']->store('branding/logo', 'public');

        $settings->logo_path = $storedPath;
        $settings->updated_by_admin_id = $request->user()->id;
        $settings->save();

        if ($oldPath && $oldPath !== $storedPath) {
            Storage::disk('public')->delete($oldPath);
        }

        $freshSettings = $this->currentSettings();

        return response()->json([
            'message' => 'Website logo updated successfully.',
            'logo_url' => $freshSettings->logo_url,
            'settings' => $freshSettings,
        ]);
    }

    public function resetLogo(Request $request): JsonResponse
    {
        $this->authorizeSettings($request);

        $settings = $this->currentSettings();
        $oldPath = $settings->logo_path;

        $settings->logo_path = null;
        $settings->updated_by_admin_id = $request->user()->id;
        $settings->save();

        if ($oldPath) {
            Storage::disk('public')->delete($oldPath);
        }

        return response()->json([
            'message' => 'Default JODO logo restored.',
            'logo_url' => null,
            'settings' => $this->currentSettings(),
        ]);
    }

    private function authorizeSettings(Request $request): void
    {
        $admin = $request->user();
        abort_unless(
            $admin instanceof Admin
            && $admin->role?->slug === 'super-admin'
            && AdminPermissions::allows($admin->role?->slug, AdminPermissions::ADMIN_SETTINGS),
            403,
            'You cannot manage system settings.'
        );
    }

    private function currentSettings(): SystemSetting
    {
        return SystemSetting::firstOrCreate([], [
            'platform_name' => 'JODO',
            'platform_description' => null,
            'administrator_email' => null,
            'support_email' => null,
            'support_contact' => null,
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
            'paid_community_joining_enabled' => true,
            'otp_expiry_minutes' => 5,
            'otp_resend_limit' => 5,
            'login_attempt_limit' => 5,
            'content_approver_role_slugs' => ['super-admin'],
        ]);
    }

    private function contentApproverRoleOptions()
    {
        return Role::query()
            ->orderBy('name')
            ->get(['slug', 'name'])
            ->filter(fn (Role $role): bool => AdminPermissions::allows(
                $role->slug,
                AdminPermissions::CONTENT_MANAGE
            ))
            ->values();
    }
}
