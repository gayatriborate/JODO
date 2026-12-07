<?php

namespace App\Support;

final class AdminRoleHierarchy
{
    private const CREATABLE = [
        'super-admin' => [
            'national-administrator',
            'state-administrator',
            'district-administrator',
            'community-coordinator',
            'content-moderator',
        ],

        'national-administrator' => [
            'state-administrator',
            'district-administrator',
            'community-coordinator',
            'content-moderator',
        ],

        'state-administrator' => [
            'district-administrator',
            'community-coordinator',
        ],

        'district-administrator' => [
            'community-coordinator',
        ],
    ];

    public static function canCreate(
        ?string $creatorRole,
        string $targetRole
    ): bool {
        return in_array(
            $targetRole,
            self::CREATABLE[$creatorRole] ?? [],
            true
        );
    }

    public static function creatableRoles(?string $creatorRole): array
    {
        return self::CREATABLE[$creatorRole] ?? [];
    }
}
