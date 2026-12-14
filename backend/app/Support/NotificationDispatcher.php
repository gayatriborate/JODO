<?php

namespace App\Support;

use App\Models\Admin;
use App\Models\Announcement;
use App\Models\Article;
use App\Models\CivicIssue;
use App\Models\Community;
use App\Models\CommunityJoinPayment;
use App\Models\CommunityMember;
use App\Models\ContactMessage;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\SystemSetting;
use App\Models\User;
use App\Notifications\PlatformNotification;
use Illuminate\Support\Collection;

class NotificationDispatcher
{
    public static function settings(): ?SystemSetting
    {
        return SystemSetting::query()->first();
    }

    public static function flagEnabled(?SystemSetting $settings, string $flag): bool
    {
        if (!$settings) {
            return true;
        }

        return (bool) ($settings->{$flag} ?? true);
    }

    public static function notifyUser(
        ?User $user,
        string $title,
        string $message,
        string $category = 'general',
        array $meta = [],
        ?string $settingFlag = null,
    ): void {
        if (!$user) {
            return;
        }

        $settings = self::settings();
        if (!self::flagEnabled($settings, 'user_notifications')) {
            return;
        }

        if ($settingFlag !== null && !self::flagEnabled($settings, $settingFlag)) {
            return;
        }

        $user->notify(new PlatformNotification($title, $message, $category, $meta));
    }

    /**
     * @param callable(Admin):bool|null $scopeFilter
     */
    public static function notifyAdmins(
        string $permission,
        string $title,
        string $message,
        string $category = 'general',
        array $meta = [],
        ?callable $scopeFilter = null,
        ?string $settingFlag = null,
        ?int $excludeAdminId = null,
    ): void {
        $settings = self::settings();
        if ($settingFlag !== null && !self::flagEnabled($settings, $settingFlag)) {
            return;
        }

        /** @var Collection<int, Admin> $admins */
        $admins = Admin::query()
            ->with('role:id,name,slug')
            ->where('status', 'active')
            ->get();

        foreach ($admins as $admin) {
            if ($excludeAdminId !== null && (int) $admin->id === $excludeAdminId) {
                continue;
            }

            if (!AdminPermissions::allows($admin->role?->slug, $permission)) {
                continue;
            }

            if ($scopeFilter !== null && !$scopeFilter($admin)) {
                continue;
            }

            $admin->notify(new PlatformNotification($title, $message, $category, $meta));
        }
    }

    public static function citizenRegistered(User $user): void
    {
        self::notifyUser(
            $user,
            'Welcome to JODO',
            'Your citizen account is active. You can now join communities, submit civic issues, register for events, and share public ideas.',
            'account',
            [
                'entity_type' => 'user',
                'entity_id' => $user->id,
            ]
        );

        self::notifyAdmins(
            AdminPermissions::USERS_MANAGE,
            'New Citizen Registration',
            sprintf('%s (%s) registered as a citizen.', $user->name, $user->email),
            'user_registration',
            [
                'entity_type' => 'user',
                'entity_id' => $user->id,
            ],
            fn (Admin $admin): bool => AdminScope::canManageUser($admin, $user),
            'new_user_registration_notifications'
        );
    }

    public static function communityJoined(Community $community, User $user): void
    {
        self::notifyUser(
            $user,
            'Community Joined',
            sprintf('You are now a member of %s.', $community->name),
            'community',
            [
                'entity_type' => 'community',
                'entity_id' => $community->id,
            ]
        );

        self::notifyAdmins(
            AdminPermissions::COMMUNITIES_MANAGE,
            'New Community Member',
            sprintf('%s joined %s.', $user->name, $community->name),
            'community',
            [
                'entity_type' => 'community',
                'entity_id' => $community->id,
                'user_id' => $user->id,
            ],
            fn (Admin $admin): bool => AdminScope::canManageCommunity($admin, $community)
        );
    }

    public static function communityPaymentSubmitted(CommunityJoinPayment $payment): void
    {
        $payment->loadMissing(['community', 'user']);
        $community = $payment->community;
        $user = $payment->user;
        $communityName = $community?->name ?? 'Community';
        $userName = $user?->name ?? 'A citizen';

        self::notifyUser(
            $user,
            'Community Payment Submitted',
            sprintf('Your payment proof for %s has been submitted and is awaiting admin review.', $communityName),
            'payment',
            [
                'entity_type' => 'community_payment',
                'entity_id' => $payment->id,
                'community_id' => $payment->community_id,
            ]
        );

        self::notifyAdmins(
            AdminPermissions::PAYMENTS_MANAGE,
            'New Community Payment Request',
            sprintf('%s submitted a payment proof for %s (Rs %s).', $userName, $communityName, $payment->amount),
            'payment',
            [
                'entity_type' => 'community_payment',
                'entity_id' => $payment->id,
                'community_id' => $payment->community_id,
                'user_id' => $payment->user_id,
            ],
            fn (Admin $admin): bool => !$community || AdminScope::canManageCommunity($admin, $community)
        );
    }

    public static function communityPaymentReviewed(
        CommunityJoinPayment $payment,
        string $decision,
        ?Admin $actor = null
    ): void {
        $payment->loadMissing(['community', 'user']);
        $community = $payment->community;
        $communityName = $community?->name ?? 'Community';
        $userName = $payment->user?->name ?? 'Citizen';

        self::notifyAdmins(
            AdminPermissions::PAYMENTS_MANAGE,
            sprintf('Community Payment %s', ucfirst($decision)),
            sprintf('Payment #%d by %s for %s was %s.', $payment->id, $userName, $communityName, $decision),
            'payment',
            [
                'entity_type' => 'community_payment',
                'entity_id' => $payment->id,
                'community_id' => $payment->community_id,
            ],
            fn (Admin $admin): bool => !$community || AdminScope::canManageCommunity($admin, $community),
            'admin_activity_notifications',
            $actor?->id
        );
    }

    public static function issueSubmitted(CivicIssue $issue): void
    {
        $issue->loadMissing('reporter');
        $reporterName = $issue->reporter?->name ?? 'Citizen';

        self::notifyUser(
            $issue->reporter,
            'Civic Issue Submitted',
            sprintf('Your issue "%s" has been submitted and is pending review.', $issue->title),
            'issue',
            [
                'entity_type' => 'issue',
                'entity_id' => $issue->id,
            ],
            'issue_update_notifications'
        );

        self::notifyAdmins(
            AdminPermissions::ISSUES_MANAGE,
            'New Civic Issue Reported',
            sprintf('%s reported "%s" (%s).', $reporterName, $issue->title, $issue->category ?? 'Civic'),
            'issue',
            [
                'entity_type' => 'issue',
                'entity_id' => $issue->id,
            ],
            fn (Admin $admin): bool => AdminScope::canManageIssue($admin, $issue),
            'issue_update_notifications'
        );
    }

    public static function issueStatusUpdated(CivicIssue $issue, string $newStatus, ?Admin $actor = null): void
    {
        $issue->loadMissing('reporter');

        self::notifyUser(
            $issue->reporter,
            'Issue Status Updated',
            sprintf('Your issue "%s" is now marked as %s.', $issue->title, $newStatus),
            'issue',
            [
                'entity_type' => 'issue',
                'entity_id' => $issue->id,
                'status' => $newStatus,
            ],
            'issue_update_notifications'
        );

        self::notifyAdmins(
            AdminPermissions::ISSUES_MANAGE,
            'Civic Issue Status Changed',
            sprintf('Issue "%s" status was updated to %s.', $issue->title, $newStatus),
            'issue',
            [
                'entity_type' => 'issue',
                'entity_id' => $issue->id,
                'status' => $newStatus,
            ],
            fn (Admin $admin): bool => AdminScope::canManageIssue($admin, $issue),
            'issue_update_notifications',
            $actor?->id
        );
    }

    public static function issueSuggestionAdded(CivicIssue $issue, User $suggester): void
    {
        $issue->loadMissing('reporter');

        if ($issue->reporter && (int) $issue->reporter->id !== (int) $suggester->id) {
            self::notifyUser(
                $issue->reporter,
                'New Suggestion on Your Issue',
                sprintf('%s added a suggestion on "%s".', $suggester->name, $issue->title),
                'issue',
                [
                    'entity_type' => 'issue',
                    'entity_id' => $issue->id,
                ],
                'issue_update_notifications'
            );
        }

        self::notifyAdmins(
            AdminPermissions::ISSUES_MANAGE,
            'New Issue Suggestion',
            sprintf('%s suggested an action on "%s".', $suggester->name, $issue->title),
            'issue',
            [
                'entity_type' => 'issue',
                'entity_id' => $issue->id,
            ],
            fn (Admin $admin): bool => AdminScope::canManageIssue($admin, $issue),
            'issue_update_notifications'
        );
    }

    public static function eventProposalSubmitted(Event $event, User $user): void
    {
        self::notifyAdmins(
            AdminPermissions::EVENTS_MANAGE,
            'Event Proposal Pending Review',
            sprintf('%s submitted "%s" for approval.', $user->name, $event->title),
            'event',
            [
                'entity_type' => 'event',
                'entity_id' => $event->id,
                'user_id' => $user->id,
                'approval_status' => 'pending',
            ],
            fn (Admin $admin): bool => AdminScope::canReviewEventProposal($admin, $event),
            'event_notifications'
        );
    }

    public static function eventProposalReviewed(
        Event $event,
        User $user,
        string $status,
        ?string $feedback = null
    ): void {
        $title = match ($status) {
            'approved' => 'Event Proposal Approved',
            'rejected' => 'Event Proposal Rejected',
            'changes_requested' => 'Changes Requested for Event',
            default => 'Event Proposal Updated',
        };

        $message = match ($status) {
            'approved' => sprintf('Your event "%s" has been approved and published.', $event->title),
            'rejected' => sprintf('Your event "%s" was not approved.', $event->title),
            'changes_requested' => sprintf('Please update your event "%s" and resubmit it.', $event->title),
            default => sprintf('The review status of "%s" has changed.', $event->title),
        };

        if ($feedback) {
            $message .= ' Feedback: ' . $feedback;
        }

        self::notifyUser(
            $user,
            $title,
            $message,
            'event',
            [
                'entity_type' => 'event',
                'entity_id' => $event->id,
                'approval_status' => $status,
            ],
            'event_notifications'
        );
    }

    public static function eventRegistered(Event $event, User $user): void
    {
        self::notifyUser(
            $user,
            'Event Registration Confirmed',
            sprintf('You are registered for "%s".', $event->title),
            'event',
            [
                'entity_type' => 'event',
                'entity_id' => $event->id,
            ],
            'event_notifications'
        );

        self::notifyAdmins(
            AdminPermissions::EVENTS_MANAGE,
            'New Event Registration',
            sprintf('%s registered for "%s".', $user->name, $event->title),
            'event',
            [
                'entity_type' => 'event',
                'entity_id' => $event->id,
                'user_id' => $user->id,
            ],
            fn (Admin $admin): bool => AdminScope::canManageEvent($admin, $event),
            'event_notifications'
        );
    }

    public static function eventPublished(Event $event, ?Admin $actor = null): void
    {
        self::notifyAdmins(
            AdminPermissions::EVENTS_MANAGE,
            'Event Published',
            sprintf('Event "%s" is now published.', $event->title),
            'event',
            [
                'entity_type' => 'event',
                'entity_id' => $event->id,
            ],
            fn (Admin $admin): bool => AdminScope::canManageEvent($admin, $event),
            'event_notifications',
            $actor?->id
        );

        if (!$event->community_id) {
            return;
        }

        $members = CommunityMember::query()
            ->with('user')
            ->where('community_id', $event->community_id)
            ->get();

        $notifiedUserIds = [];
        foreach ($members as $membership) {
            $user = $membership->user;
            if (!$user || in_array($user->id, $notifiedUserIds, true)) {
                continue;
            }
            $notifiedUserIds[] = $user->id;

            self::notifyUser(
                $user,
                'New Community Event',
                sprintf('A new event "%s" has been published in your community.', $event->title),
                'event',
                [
                    'entity_type' => 'event',
                    'entity_id' => $event->id,
                    'community_id' => $event->community_id,
                ],
                'event_notifications'
            );
        }
    }

    public static function eventUpdated(Event $event): void
    {
        if ($event->status !== 'published') {
            return;
        }

        $registrations = EventRegistration::query()
            ->with('user')
            ->where('event_id', $event->id)
            ->get();

        $notifiedUserIds = [];
        foreach ($registrations as $registration) {
            $user = $registration->user;
            if (!$user || in_array($user->id, $notifiedUserIds, true)) {
                continue;
            }
            $notifiedUserIds[] = $user->id;

            self::notifyUser(
                $user,
                'Registered Event Updated',
                sprintf('Details for "%s" have been updated.', $event->title),
                'event',
                [
                    'entity_type' => 'event',
                    'entity_id' => $event->id,
                ],
                'event_notifications'
            );
        }
    }

    public static function announcementNotified(
        Announcement $announcement,
        Community $community,
        bool $wasPublished,
        ?Admin $actor = null,
        bool $isCreation = false,
    ): void {
        if (!$isCreation && !$wasPublished) {
            return;
        }

        $title = $wasPublished ? 'Community Announcement Published' : 'New Community Announcement';
        $message = $wasPublished
            ? sprintf('"%s" was published in %s.', $announcement->title, $community->name)
            : sprintf('"%s" was created in %s.', $announcement->title, $community->name);

        self::notifyAdmins(
            AdminPermissions::ANNOUNCEMENTS_MANAGE,
            $title,
            $message,
            'announcement',
            [
                'entity_type' => 'announcement',
                'entity_id' => $announcement->id,
                'community_id' => $community->id,
            ],
            fn (Admin $admin): bool => AdminScope::canManageCommunity($admin, $community),
            'community_announcements_notifications',
            $actor?->id
        );
    }

    public static function ideaSubmitted(Article $article): void
    {
        $article->loadMissing('author');
        $authorName = $article->author?->name ?? 'A citizen';

        self::notifyUser(
            $article->author,
            'Idea Submitted for Review',
            sprintf('Your idea "%s" has been submitted and is awaiting moderation.', $article->title),
            'content',
            [
                'entity_type' => 'article',
                'entity_id' => $article->id,
            ]
        );

        self::notifyAdmins(
            AdminPermissions::CONTENT_MANAGE,
            'New Public Idea Submitted',
            sprintf('%s submitted "%s" for review.', $authorName, $article->title),
            'content',
            [
                'entity_type' => 'article',
                'entity_id' => $article->id,
            ]
        );
    }

    public static function contentStatusUpdated(Article $article, string $newStatus, ?Admin $actor = null): void
    {
        $article->loadMissing('author');
        $statusLabel = ucwords(str_replace(['_', '-'], ' ', $newStatus));

        self::notifyUser(
            $article->author,
            'Idea Moderation Update',
            sprintf('Your submission "%s" is now %s.', $article->title, $statusLabel),
            'content',
            [
                'entity_type' => 'article',
                'entity_id' => $article->id,
                'status' => $newStatus,
            ]
        );

        self::notifyAdmins(
            AdminPermissions::CONTENT_MANAGE,
            'Content Status Updated',
            sprintf('Submission "%s" was updated to %s.', $article->title, $statusLabel),
            'content',
            [
                'entity_type' => 'article',
                'entity_id' => $article->id,
                'status' => $newStatus,
            ],
            null,
            'admin_activity_notifications',
            $actor?->id
        );
    }

    public static function userAccountUpdated(
        User $user,
        string $title,
        string $message,
        ?Admin $actor = null,
    ): void {
        self::notifyUser(
            $user,
            $title,
            $message,
            'account',
            [
                'entity_type' => 'user',
                'entity_id' => $user->id,
            ]
        );

        if ($actor !== null) {
            self::notifyAdmins(
                AdminPermissions::USERS_MANAGE,
                $title,
                sprintf('%s for %s.', $message, $user->name),
                'user_management',
                [
                    'entity_type' => 'user',
                    'entity_id' => $user->id,
                ],
                fn (Admin $admin): bool => AdminScope::canManageUser($admin, $user),
                'admin_activity_notifications',
                $actor->id
            );
        }
    }

    public static function adminChanged(Admin $targetAdmin, string $action, Admin $actor): void
    {
        $targetAdmin->loadMissing('role:id,name,slug');
        $roleName = $targetAdmin->role?->name ?? 'Admin';

        self::notifyAdmins(
            AdminPermissions::ADMINS_MANAGE,
            sprintf('Admin Account %s', ucfirst($action)),
            sprintf('%s (%s) was %s by %s.', $targetAdmin->name, $roleName, $action, $actor->name),
            'admin_management',
            [
                'entity_type' => 'admin',
                'entity_id' => $targetAdmin->id,
            ],
            fn (Admin $viewer): bool => self::canViewAdminNotification($viewer, $targetAdmin),
            'admin_activity_notifications',
            $actor->id
        );
    }

    public static function contactMessageSubmitted(ContactMessage $contactMessage): void
    {
        self::notifyAdmins(
            AdminPermissions::WEBSITE_MANAGE,
            'New Contact Message',
            sprintf('%s submitted a contact inquiry: %s', $contactMessage->name, $contactMessage->subject),
            'contact_message',
            [
                'entity_type' => 'contact_message',
                'entity_id' => $contactMessage->id,
            ],
            fn (Admin $admin): bool => $admin->role?->slug === 'super-admin'
        );
    }

    private static function canViewAdminNotification(Admin $viewer, Admin $target): bool
    {
        $viewerSlug = $viewer->role?->slug;
        $targetSlug = $target->role?->slug;

        if ($viewerSlug === 'super-admin') {
            return true;
        }

        if ($targetSlug === 'super-admin') {
            return false;
        }

        if ($viewerSlug === 'national-administrator') {
            return true;
        }

        if ($viewerSlug === 'state-administrator') {
            if ($targetSlug === 'national-administrator') {
                return false;
            }

            return $viewer->state_id !== null && (int) $viewer->state_id === (int) $target->state_id;
        }

        if ($viewerSlug === 'district-administrator') {
            if (in_array($targetSlug, ['national-administrator', 'state-administrator'], true)) {
                return false;
            }

            return $viewer->district_id !== null && (int) $viewer->district_id === (int) $target->district_id;
        }

        return false;
    }
}
