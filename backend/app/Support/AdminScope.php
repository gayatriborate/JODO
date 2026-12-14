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

        return match ($admin->role?->slug) {
            'super-admin', 'national-administrator' => $query,
            'state-administrator' => $admin->state_id
                ? $query->where(function (Builder $events) use ($communityIds, $admin): void {
                    $events->whereIn('community_id', $communityIds)
                        ->orWhere(function (Builder $geographic) use ($admin): void {
                            $geographic->whereNull('community_id')
                                ->where('state_id', $admin->state_id);
                        });
                })
                : $query->whereRaw('1 = 0'),
            'district-administrator' => $admin->district_id
                ? $query->where(function (Builder $events) use ($communityIds, $admin): void {
                    $events->whereIn('community_id', $communityIds)
                        ->orWhere(function (Builder $geographic) use ($admin): void {
                            $geographic->whereNull('community_id')
                                ->where('district_id', $admin->district_id);
                        });
                })
                : $query->whereRaw('1 = 0'),
            'community-coordinator' => $admin->community_id
                ? $query->where('community_id', $admin->community_id)
                : $query->whereRaw('1 = 0'),
            default => $query->whereRaw('1 = 0'),
        };
    }

    public static function canManageEvent(Admin $admin, Event $event): bool
    {
        return self::applyEvents(
            Event::query()->whereKey($event->id),
            $admin
        )->exists();
    }

    /**
     * Event proposals are routed to the administrator responsible for the
     * narrowest scope selected by the citizen:
     * community -> district -> state -> national.
     * Super Admin retains platform-wide oversight.
     */
    public static function applyEventProposals(
        Builder $query,
        Admin $admin
    ): Builder {
        return match ($admin->role?->slug) {
            'super-admin' => $query,
            'national-administrator' => $query
                ->whereNull('community_id')
                ->whereNull('district_id')
                ->whereNull('state_id'),
            'state-administrator' => $admin->state_id
                ? $query->whereNull('community_id')
                    ->whereNull('district_id')
                    ->where('state_id', $admin->state_id)
                : $query->whereRaw('1 = 0'),
            'district-administrator' => $admin->district_id
                ? $query->whereNull('community_id')
                    ->where('district_id', $admin->district_id)
                : $query->whereRaw('1 = 0'),
            'community-coordinator' => $admin->community_id
                ? $query->where('community_id', $admin->community_id)
                : $query->whereRaw('1 = 0'),
            default => $query->whereRaw('1 = 0'),
        };
    }

    public static function canReviewEventProposal(Admin $admin, Event $event): bool
    {
        $role = $admin->role?->slug;

        if ($role === 'super-admin') {
            return true;
        }

        if ($event->community_id !== null) {
            return $role === 'community-coordinator'
                && (int) $admin->community_id === (int) $event->community_id;
        }

        if ($event->district_id !== null) {
            return $role === 'district-administrator'
                && (int) $admin->district_id === (int) $event->district_id;
        }

        if ($event->state_id !== null) {
            return $role === 'state-administrator'
                && (int) $admin->state_id === (int) $event->state_id;
        }

        return $role === 'national-administrator';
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

    public static function describe(Admin $admin): array
    {
        $admin->loadMissing([
            'role:id,name,slug',
            'state:id,name',
            'district:id,name,state_id',
            'district.state:id,name',
            'community:id,name,state_id,district_id',
            'community.state:id,name',
            'community.district:id,name,state_id',
            'community.district.state:id,name',
        ]);

        $roleSlug = $admin->role?->slug;
        $community = $admin->community;
        $district = $admin->district ?? $community?->district;
        $state = $admin->state
            ?? $district?->state
            ?? $community?->state
            ?? $community?->district?->state;

        $stateData = $state ? ['id' => $state->id, 'name' => $state->name] : null;
        $districtData = $district ? ['id' => $district->id, 'name' => $district->name] : null;
        $communityData = $community ? ['id' => $community->id, 'name' => $community->name] : null;

        if ($roleSlug === 'super-admin') {
            return [
                'type' => 'platform',
                'assigned' => true,
                'label' => 'Platform-wide Access',
                'country' => 'India',
                'state' => $stateData,
                'district' => $districtData,
                'community' => $communityData,
            ];
        }

        if ($roleSlug === 'national-administrator') {
            return [
                'type' => 'national',
                'assigned' => true,
                'label' => 'National Scope: India',
                'country' => 'India',
                'state' => $stateData,
                'district' => $districtData,
                'community' => $communityData,
            ];
        }

        if ($roleSlug === 'content-moderator') {
            return [
                'type' => 'moderation',
                'assigned' => true,
                'label' => 'Platform-wide Moderation Access',
                'country' => 'India',
                'state' => $stateData,
                'district' => $districtData,
                'community' => $communityData,
            ];
        }

        if ($roleSlug === 'state-administrator') {
            $assigned = $admin->state_id !== null && $state !== null;
            return [
                'type' => 'state',
                'assigned' => $assigned,
                'label' => $assigned
                    ? "State Scope: {$state->name}, India"
                    : 'Scope not assigned',
                'country' => 'India',
                'state' => $stateData,
                'district' => null,
                'community' => null,
            ];
        }

        if ($roleSlug === 'district-administrator') {
            $assigned = $admin->district_id !== null && $district !== null;
            $parts = array_values(array_filter([
                $district?->name,
                $state?->name,
                'India',
            ]));

            return [
                'type' => 'district',
                'assigned' => $assigned,
                'label' => $assigned
                    ? 'District Scope: ' . implode(', ', $parts)
                    : 'Scope not assigned',
                'country' => 'India',
                'state' => $stateData,
                'district' => $districtData,
                'community' => null,
            ];
        }

        if ($roleSlug === 'community-coordinator') {
            $assigned = $admin->community_id !== null && $community !== null;
            $parts = array_values(array_filter([
                $community?->name,
                $district?->name,
                $state?->name,
                'India',
            ]));

            return [
                'type' => 'community',
                'assigned' => $assigned,
                'label' => $assigned
                    ? 'Community Scope: ' . implode(', ', $parts)
                    : 'Scope not assigned',
                'country' => 'India',
                'state' => $stateData,
                'district' => $districtData,
                'community' => $communityData,
            ];
        }

        return [
            'type' => 'unassigned',
            'assigned' => false,
            'label' => 'Scope not assigned',
            'country' => 'India',
            'state' => $stateData,
            'district' => $districtData,
            'community' => $communityData,
        ];
    }
}
