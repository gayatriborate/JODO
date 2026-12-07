<?php

namespace App\Support;

use App\Models\Admin;
use App\Models\User;
use App\Models\CivicIssue;
use App\Models\Community;
use App\Models\Event;
use App\Models\Report;
use Illuminate\Database\Eloquent\Builder;

final class AdminScope
{
    public static function applyUsers(
        Builder $query,
        Admin $admin
    ): Builder {
        return match ($admin->role?->slug) {
            'state-administrator' => $admin->state_id
                ? $query->whereHas(
                    'profile',
                    fn (Builder $q) =>
                        $q->where('state_id', $admin->state_id)
                )
                : $query->whereRaw('1 = 0'),

            'district-administrator' => $admin->district_id
                ? $query->whereHas(
                    'profile',
                    fn (Builder $q) =>
                        $q->where('district_id', $admin->district_id)
                )
                : $query->whereRaw('1 = 0'),

            'community-coordinator' => $query->whereHas(
                'communityMemberships',
                fn (Builder $q) =>
                    $q->where('community_id', $admin->community_id)
            ),

            default => $query,
        };
    }

    public static function applyIssues(
        Builder $query,
        Admin $admin
    ): Builder {
        return match ($admin->role?->slug) {
            'state-administrator' => $admin->state_id
                ? $query->where('state_id', $admin->state_id)
                : $query->whereRaw('1 = 0'),

            'district-administrator' => $admin->district_id
                ? $query->where('district_id', $admin->district_id)
                : $query->whereRaw('1 = 0'),

            default => $query,
        };
    }

    public static function applyCommunities(
        Builder $query,
        Admin $admin
    ): Builder {
        return match ($admin->role?->slug) {
            'state-administrator' => $admin->state_id
                ? $query->where('state_id', $admin->state_id)
                : $query->whereRaw('1 = 0'),

            'district-administrator' => $admin->district_id
                ? $query->where('district_id', $admin->district_id)
                : $query->whereRaw('1 = 0'),

            'community-coordinator' => $admin->community_id
                ? $query->whereKey($admin->community_id)
                : $query->whereRaw('1 = 0'),

            default => $query,
        };
    }

    public static function applyReports(
        Builder $query,
        Admin $admin
    ): Builder {
        return match ($admin->role?->slug) {
            'state-administrator' => $admin->state_id
                ? $query->where(function (Builder $reports) use ($admin): void {
                    $reports->where('state_id', $admin->state_id)
                        ->orWhere(function (Builder $national) use ($admin): void {
                            $national->where('scope', 'national')
                                ->whereNull('state_id')
                                ->whereNull('district_id')
                                ->whereNull('community_id');
                        });
                })
                : $query->whereRaw('1 = 0'),

            'district-administrator' => $admin->district_id
                ? $query->where(function (Builder $reports) use ($admin): void {
                    $reports->where('district_id', $admin->district_id)
                        ->orWhere(function (Builder $national) use ($admin): void {
                            $national->where('scope', 'national')
                                ->whereNull('state_id')
                                ->whereNull('district_id')
                                ->whereNull('community_id');
                        });
                })
                : $query->whereRaw('1 = 0'),

            'community-coordinator' => $admin->community_id
                ? $query->where('community_id', $admin->community_id)
                : $query->whereRaw('1 = 0'),

            default => $query,
        };
    }

    public static function canManageReport(Admin $admin, Report $report): bool
    {
        return self::applyReports(
            Report::query()->whereKey($report->id),
            $admin
        )->exists();
    }

    public static function applyCommunityMembers(
        Builder $query,
        Admin $admin
    ): Builder {
        $communityIds = self::applyCommunities(
            Community::query(),
            $admin
        )->select('communities.id');

        return $query->whereIn('community_id', $communityIds);
    }

    public static function applyEvents(
        Builder $query,
        Admin $admin
    ): Builder {
        $communityIds = self::applyCommunities(
            Community::query(),
            $admin
        )->select('communities.id');

        if (in_array($admin->role?->slug, ['super-admin', 'national-administrator'], true)) {
            return $query;
        }

        return $query->whereIn('community_id', $communityIds);
    }

    public static function canManageEvent(Admin $admin, Event $event): bool
    {
        return self::applyEvents(
            Event::query()->whereKey($event->id),
            $admin
        )->exists();
    }

    public static function applyAnnouncements(
        Builder $query,
        Admin $admin
    ): Builder {
        $communityIds = self::applyCommunities(
            Community::query(),
            $admin
        )->select('communities.id');

        if (in_array($admin->role?->slug, ['super-admin', 'national-administrator'], true)) {
            return $query;
        }

        return $query->whereIn('community_id', $communityIds);
    }

    public static function canManageIssue(
        Admin $admin,
        CivicIssue $issue
    ): bool {
        return self::applyIssues(
            CivicIssue::query()->whereKey($issue->id),
            $admin
        )->exists();
    }

    public static function canManageUser(
        Admin $admin,
        User $user
    ): bool {
        return self::applyUsers(
            User::query()->whereKey($user->id),
            $admin
        )->exists();
    }

    public static function canManageCommunity(
        Admin $admin,
        Community $community
    ): bool {
        return self::applyCommunities(
            Community::query()->whereKey($community->id),
            $admin
        )->exists();
    }
}
