<?php

namespace App\Support;

final class AdminPermissions
{
    public const DASHBOARD_VIEW = 'dashboard.view';
    public const ANALYTICS_VIEW = 'analytics.view';
    public const USERS_MANAGE = 'users.manage';
    public const ADMINS_MANAGE = 'admins.manage';
    public const COMMUNITIES_MANAGE = 'communities.manage';
    public const ISSUES_MANAGE = 'issues.manage';
    public const EVENTS_MANAGE = 'events.manage';
    public const ANNOUNCEMENTS_MANAGE = 'announcements.manage';
    public const CONTENT_MANAGE = 'content.manage';
    public const REPORTS_MANAGE = 'reports.manage';
    public const ADMIN_PROFILE = 'admin.profile';
    public const ADMIN_LOGOUT = 'admin.logout';
    public const ADMIN_SETTINGS = 'admin.settings';
    public const WEBSITE_MANAGE = 'website.manage';
    public const REPORTS_MODERATION = 'reports.moderation';
    public const PAYMENTS_MANAGE = 'payments.manage';
    public const CHAT_MODERATE = 'chat.moderate';

    private const ALL_ADMIN_PERMISSIONS = [
        self::DASHBOARD_VIEW,
        self::ANALYTICS_VIEW,
        self::USERS_MANAGE,
        self::ADMINS_MANAGE,
        self::COMMUNITIES_MANAGE,
        self::ISSUES_MANAGE,
        self::EVENTS_MANAGE,
        self::ANNOUNCEMENTS_MANAGE,
        self::CHAT_MODERATE,
        self::CONTENT_MANAGE,
        self::REPORTS_MANAGE,
        self::ADMIN_PROFILE,
        self::ADMIN_LOGOUT,
        self::ADMIN_SETTINGS,
        self::WEBSITE_MANAGE,
        self::PAYMENTS_MANAGE,
        self::CHAT_MODERATE,
    ];

    private const ROLE_PERMISSIONS = [
        'super-admin' => self::ALL_ADMIN_PERMISSIONS,
        'national-administrator' => [
            self::DASHBOARD_VIEW,
            self::ANALYTICS_VIEW,
            self::USERS_MANAGE,
            self::ADMINS_MANAGE,
            self::COMMUNITIES_MANAGE,
            self::ISSUES_MANAGE,
            self::EVENTS_MANAGE,
            self::ANNOUNCEMENTS_MANAGE,
            self::CHAT_MODERATE,
            self::CONTENT_MANAGE,
            self::REPORTS_MANAGE,
            self::ADMIN_PROFILE,
            self::ADMIN_LOGOUT,
        ],

        'state-administrator' => [
            self::DASHBOARD_VIEW,
            self::ANALYTICS_VIEW,
            self::USERS_MANAGE,
            self::ADMINS_MANAGE,
            self::COMMUNITIES_MANAGE,
            self::ISSUES_MANAGE,
            self::EVENTS_MANAGE,
            self::ANNOUNCEMENTS_MANAGE,
            self::CHAT_MODERATE,
            self::REPORTS_MANAGE,
            self::ADMIN_PROFILE,
            self::ADMIN_LOGOUT,
        ],

        'district-administrator' => [
            self::DASHBOARD_VIEW,
            self::ANALYTICS_VIEW,
            self::USERS_MANAGE,
            self::ADMINS_MANAGE,
            self::COMMUNITIES_MANAGE,
            self::ISSUES_MANAGE,
            self::EVENTS_MANAGE,
            self::ANNOUNCEMENTS_MANAGE,
            self::CHAT_MODERATE,
            self::REPORTS_MANAGE,
            self::ADMIN_PROFILE,
            self::ADMIN_LOGOUT,
        ],

        'community-coordinator' => [
            self::DASHBOARD_VIEW,
            self::ANALYTICS_VIEW,
            self::USERS_MANAGE,
            self::COMMUNITIES_MANAGE,
            self::EVENTS_MANAGE,
            self::ANNOUNCEMENTS_MANAGE,
            self::CHAT_MODERATE,
            self::REPORTS_MANAGE,
            self::ADMIN_PROFILE,
            self::ADMIN_LOGOUT,
        ],

        'content-moderator' => [
            self::DASHBOARD_VIEW,
            self::ANALYTICS_VIEW,
            self::CONTENT_MANAGE,
            self::REPORTS_MODERATION,
            self::CHAT_MODERATE,
            self::ADMIN_PROFILE,
            self::ADMIN_LOGOUT,
        ],

        'registered-citizen' => [
            self::ADMIN_LOGOUT,
        ],
    ];

    public static function forRole(?string $roleSlug): array
    {
        $permissions = self::ROLE_PERMISSIONS[$roleSlug]
            ?? [self::ADMIN_LOGOUT];

        if (in_array(
            $roleSlug,
            ['super-admin', 'national-administrator'],
            true
        )) {
            $permissions[] = self::ADMINS_MANAGE;
        }

        return array_values(array_unique($permissions));
    }

    public static function allows(
        ?string $roleSlug,
        string $permission
    ): bool {
        return in_array(
            $permission,
            self::forRole($roleSlug),
            true
        );
    }
}
