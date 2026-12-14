<?php

namespace App\Support;

final class AuditActivityFormatter
{
    public const EXCLUDED_ACTIONS = [
        'POST api/admin/login',
        'POST api/admin/logout',
        'POST api/admin/change-password',
        'PATCH api/admin/notifications/{notification}/read',
        'PATCH api/admin/notifications/read-all',
    ];

    private const ACTION_LABELS = [
        'POST api/admin/admins' => 'Created administrator account',
        'PATCH api/admin/admins/{admin}' => 'Updated administrator account',
        'PATCH api/admin/admins/{admin}/status' => 'Updated administrator status',
        'DELETE api/admin/admins/{admin}' => 'Deleted administrator account',

        'PATCH api/admin/users/{user}' => 'Updated citizen account details',
        'PATCH api/admin/users/{user}/status' => 'Updated citizen account status',
        'PATCH api/admin/users/{user}/verification' => 'Updated citizen verification status',
        'DELETE api/admin/users/{user}' => 'Deleted citizen account',

        'POST api/admin/communities' => 'Created community',
        'PUT api/admin/communities/{community}' => 'Updated community details',
        'PATCH api/admin/communities/{community}' => 'Updated community details',
        'PATCH api/admin/communities/{community}/status' => 'Updated community status',
        'PATCH api/admin/communities/{community}/messages/{message}/hide' => 'Moderated community chat message',

        'PATCH api/admin/issues/{issue}/status' => 'Updated civic issue status',

        'POST api/admin/events' => 'Created community event',
        'PATCH api/admin/events/{event}' => 'Updated community event',
        'PUT api/admin/events/{event}' => 'Updated community event',
        'PATCH api/admin/events/{event}/status' => 'Updated community event status',
        'DELETE api/admin/events/{event}' => 'Deleted community event',

        'POST api/admin/communities/{community}/announcements' => 'Created community announcement',
        'PATCH api/admin/communities/{community}/announcements/{announcement}' => 'Updated community announcement',
        'PATCH api/admin/communities/{community}/announcements/{announcement}/status' => 'Updated community announcement status',
        'PATCH api/admin/communities/{community}/announcements/{announcement}/pin' => 'Updated announcement pin status',
        'DELETE api/admin/communities/{community}/announcements/{announcement}' => 'Deleted community announcement',

        'POST api/admin/content' => 'Created content article',
        'PATCH api/admin/content/{content}' => 'Updated content article',
        'PATCH api/admin/content/{content}/status' => 'Updated content moderation status',

        'POST api/admin/reports' => 'Created website report',
        'PUT api/admin/reports/{report}' => 'Updated website report',
        'PATCH api/admin/reports/{report}/status' => 'Updated website report status',
        'DELETE api/admin/reports/{report}' => 'Deleted website report',

        'POST api/admin/community-payment/settings' => 'Updated community payment settings',
        'PATCH api/admin/community-payments/{payment}/approve' => 'Approved community payment',
        'PATCH api/admin/community-payments/{payment}/reject' => 'Rejected community payment',

        'PUT api/admin/settings' => 'Updated platform settings',
        'POST api/admin/settings/logo' => 'Updated website logo',
        'DELETE api/admin/settings/logo' => 'Restored default website logo',
        'PUT api/admin/website-pages/{slug}' => 'Saved website page draft',
        'POST api/admin/website-pages/{slug}/publish' => 'Published website page',
        'POST api/admin/website-pages/{slug}/images' => 'Uploaded website page image',
    ];

    public static function excludedActions(): array
    {
        return self::EXCLUDED_ACTIONS;
    }

    public static function describe(string $action): string
    {
        $normalized = trim($action);
        if ($normalized === '') {
            return 'Platform activity';
        }

        if (isset(self::ACTION_LABELS[$normalized])) {
            return self::ACTION_LABELS[$normalized];
        }

        if (! preg_match('/^(GET|POST|PUT|PATCH|DELETE)\s+(.+)$/i', $normalized, $matches)) {
            return $normalized;
        }

        $method = strtoupper($matches[1]);
        $verb = match ($method) {
            'POST' => 'Created',
            'PUT', 'PATCH' => 'Updated',
            'DELETE' => 'Deleted',
            default => 'Performed',
        };

        $path = preg_replace('#^api/admin/#i', '', $matches[2]);
        $segments = array_values(array_filter(
            explode('/', (string) $path),
            fn (string $segment): bool => $segment !== '' && ! str_starts_with($segment, '{')
        ));

        $resource = implode(' ', array_map(
            fn (string $segment): string => str_replace('-', ' ', $segment),
            $segments
        ));

        return $resource !== '' ? "{$verb} {$resource}" : "{$verb} platform record";
    }
}
