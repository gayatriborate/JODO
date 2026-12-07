<?php

namespace App\Http\Controllers;

use App\Models\Admin;
use App\Models\Announcement;
use App\Models\Article;
use App\Models\CivicIssue;
use App\Models\Community;
use App\Models\CommunityJoinHistory;
use App\Models\CommunityJoinPayment;
use App\Models\CommunityMember;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Report;
use App\Models\Suggestion;
use App\Models\User;
use App\Support\AdminPermissions;
use App\Support\AdminScope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

class OperationalReportController extends Controller
{
    private const REPORT_TYPES = [
        'citizens',
        'communities',
        'memberships',
        'payments',
        'issues',
        'issue_resolution',
        'events',
        'announcements',
        'administrators',
        'content',
        'published_reports',
    ];

    public function index(Request $request): JsonResponse
    {
        [$admin, $filters] = $this->authorizeAndValidate($request);
        $reports = $this->buildReports($admin, $filters);

        return response()->json([
            'data' => $reports,
            'filters' => $filters,
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        [$admin, $filters] = $this->authorizeAndValidate($request);
        $reports = $this->buildReports($admin, $filters);
        $filename = 'jodo-operational-reports-' . now()->format('Ymd-His') . '.csv';

        return response()->streamDownload(function () use ($reports): void {
            $output = fopen('php://output', 'w');
            fputcsv($output, ['Report', 'Metric', 'Value']);
            foreach ($reports as $report) {
                foreach ($report['metrics'] as $metric) {
                    fputcsv($output, [$report['title'], $metric['label'], $metric['value']]);
                }
            }
            fclose($output);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    private function authorizeAndValidate(Request $request): array
    {
        $admin = $request->user();
        abort_unless($admin instanceof Admin, 403, 'Admin authentication required.');
        $role = $admin->role?->slug;
        $moderationOnly = $role === 'content-moderator'
            && AdminPermissions::allows($role, AdminPermissions::REPORTS_MODERATION);
        abort_unless(
            $moderationOnly || AdminPermissions::allows($role, AdminPermissions::REPORTS_MANAGE),
            403,
            'Your admin role cannot access these reports.'
        );

        $filters = $request->validate([
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:date_from'],
            'state_id' => ['nullable', 'integer', 'exists:states,id'],
            'district_id' => ['nullable', 'integer', 'exists:districts,id'],
            'community_id' => ['nullable', 'integer', 'exists:communities,id'],
            'type' => ['nullable', 'string', 'in:' . implode(',', self::REPORT_TYPES)],
        ]);
        if ($moderationOnly && isset($filters['type']) && $filters['type'] !== 'content') {
            abort(403, 'Content moderators can access content moderation reports only.');
        }
        if (($filters['type'] ?? null) === 'content'
            && ! AdminPermissions::allows($role, AdminPermissions::CONTENT_MANAGE)) {
            abort(403, 'Your admin role cannot access content moderation reports.');
        }

        $filters['date_from'] ??= now()->subDays(29)->toDateString();
        $filters['date_to'] ??= now()->toDateString();
        $filters['type'] = $moderationOnly
            ? 'content'
            : ($filters['type'] ?? 'all');
        return [$admin, $filters];
    }

    private function buildReports(Admin $admin, array $filters): array
    {
        $from = $filters['date_from'] . ' 00:00:00';
        $to = $filters['date_to'] . ' 23:59:59';
        $type = $filters['type'] ?? 'all';
        if ($admin->role?->slug === 'content-moderator') {
            $articles = Article::query()->whereBetween('created_at', [$from, $to]);
            return [[
                'type' => 'content',
                'title' => 'Leadership & Ideas moderation',
                'metrics' => [
                    $this->metric('Submissions received', (clone $articles)->whereIn('status', ['submitted', 'under_review', 'approved', 'rejected', 'published'])->count()),
                    $this->metric('Awaiting review', (clone $articles)->whereIn('status', ['submitted', 'under_review'])->count()),
                    $this->metric('Approved', (clone $articles)->where('status', 'approved')->count()),
                    $this->metric('Rejected', (clone $articles)->where('status', 'rejected')->count()),
                    $this->metric('Published', (clone $articles)->where('status', 'published')->count()),
                    $this->metric('Review actions completed', DB::table('audit_logs')
                        ->where('admin_id', $admin->id)
                        ->whereBetween('created_at', [$from, $to])
                        ->where('action', 'like', '%admin/content%')
                        ->count()),
                ],
            ]];
        }
        $reports = [];
        $add = function (string $key, string $title, array $metrics) use (&$reports, $type): void {
            if ($type === 'all' || $type === $key) {
                $reports[] = ['type' => $key, 'title' => $title, 'metrics' => $metrics];
            }
        };

        $communities = $this->scopedCommunities($admin, $filters);
        $communityIds = (clone $communities)->select('communities.id');
        $communityCount = (clone $communities)->whereBetween('communities.created_at', [$from, $to])->count();
        $add('communities', 'Communities', [
            $this->metric('New communities', $communityCount),
            $this->metric('Active communities', (clone $communities)
                ->whereBetween('communities.created_at', [$from, $to])
                ->where('communities.status', 'active')
                ->count()),
        ]);

        $users = $this->scopedUsers($admin, $filters)
            ->whereBetween('users.created_at', [$from, $to]);
        $add('citizens', 'Citizen registrations', [
            $this->metric('New citizen accounts', (clone $users)->count()),
            $this->metric('Active accounts', (clone $users)->where('users.account_status', 'active')->count()),
            $this->metric('Inactive accounts', (clone $users)->where('users.account_status', 'inactive')->count()),
        ]);

        $members = CommunityJoinHistory::query()
            ->whereIn('community_id', $communityIds)
            ->whereBetween('joined_at', [$from, $to]);
        $activeMembers = AdminScope::applyCommunityMembers(CommunityMember::query(), $admin)
            ->whereIn('community_id', $communityIds)
            ->whereBetween('joined_at', [$from, $to])
            ->where('status', 'active');
        $add('memberships', 'Community memberships', [
            $this->metric('Memberships started', (clone $members)->count()),
            $this->metric('Active memberships', (clone $activeMembers)->count()),
            $this->metric('Left memberships', (clone $members)->whereNotNull('left_at')->count()),
            $this->metric('Free joins', (clone $members)->whereNull('payment_id')->count()),
            $this->metric('Paid joins', (clone $members)->whereNotNull('payment_id')->count()),
        ]);

        $payments = CommunityJoinPayment::query()
            ->whereIn('community_id', $communityIds)
            ->whereBetween('created_at', [$from, $to]);
        $add('payments', 'Community payments', [
            $this->metric('Payment submissions', (clone $payments)->count()),
            $this->metric('Approved submissions', (clone $payments)->where('status', 'approved')->count()),
            $this->metric('Pending submissions', (clone $payments)->where('status', 'pending')->count()),
            $this->metric('Rejected submissions', (clone $payments)->where('status', 'rejected')->count()),
            $this->metric('Approved amount', (float) (clone $payments)->where('status', 'approved')->sum('amount')),
        ]);

        $issues = AdminScope::applyIssues(CivicIssue::query(), $admin)
            ->when($admin->role?->slug === 'community-coordinator', fn (Builder $query) => $query->whereRaw('1 = 0'))
            ->when($filters['state_id'] ?? null, fn (Builder $query, $id) => $query->where('state_id', $id))
            ->when($filters['district_id'] ?? null, fn (Builder $query, $id) => $query->where('district_id', $id))
            ->when($filters['community_id'] ?? null, fn (Builder $query) => $query->whereRaw('1 = 0'))
            ->whereBetween('civic_issues.created_at', [$from, $to]);
        $add('issues', 'People’s Voice and suggestions', [
            $this->metric('Issues submitted', (clone $issues)->count()),
            $this->metric('Suggestions received', Suggestion::query()
                ->whereIn('civic_issue_id', (clone $issues)->select('civic_issues.id'))
                ->whereBetween('created_at', [$from, $to])
                ->count()),
        ]);
        $add('issue_resolution', 'Issue resolution', [
            $this->metric('Pending / submitted', (clone $issues)->whereRaw('LOWER(status) IN (?, ?)', ['submitted', 'pending'])->count()),
            $this->metric('In progress / under review', (clone $issues)->whereRaw('LOWER(status) IN (?, ?)', ['in progress', 'under review'])->count()),
            $this->metric('Resolved', (clone $issues)->whereRaw('LOWER(status) = ?', ['resolved'])->count()),
        ]);

        $events = AdminScope::applyEvents(Event::query(), $admin)
            ->whereIn('community_id', $communityIds)
            ->whereBetween('events.created_at', [$from, $to]);
        $registrationEvents = AdminScope::applyEvents(Event::query(), $admin)
            ->whereIn('community_id', $communityIds);
        $registrations = EventRegistration::query()
            ->whereHas('event', fn (Builder $query) => $query
                ->whereIn('events.id', (clone $registrationEvents)->select('events.id')))
            ->whereBetween('registered_at', [$from, $to]);
        $add('events', 'Events and participation', [
            $this->metric('Events created', (clone $events)->count()),
            $this->metric('Published events', (clone $events)->where('status', 'published')->count()),
            $this->metric('Draft events', (clone $events)->where('status', 'draft')->count()),
            $this->metric('Event registrations', (clone $registrations)->count()),
        ]);

        $announcements = AdminScope::applyAnnouncements(Announcement::query(), $admin)
            ->whereIn('community_id', $communityIds)
            ->whereBetween('created_at', [$from, $to]);
        $add('announcements', 'Community announcements', [
            $this->metric('Announcements created', (clone $announcements)->count()),
            $this->metric('Published announcements', (clone $announcements)->where('status', 'published')->count()),
            $this->metric('Draft announcements', (clone $announcements)->where('status', 'draft')->count()),
        ]);

        $admins = Admin::query()
            ->when($admin->role?->slug === 'state-administrator', fn (Builder $query) => $query->where('state_id', $admin->state_id ?: -1))
            ->when($admin->role?->slug === 'district-administrator', fn (Builder $query) => $query->where('district_id', $admin->district_id ?: -1))
            ->when($admin->role?->slug === 'community-coordinator', fn (Builder $query) => $query->where('community_id', $admin->community_id ?: -1))
            ->when($filters['state_id'] ?? null, fn (Builder $query, $id) => $query->where('state_id', $id))
            ->when($filters['district_id'] ?? null, fn (Builder $query, $id) => $query->where('district_id', $id))
            ->when($filters['community_id'] ?? null, fn (Builder $query, $id) => $query->where('community_id', $id));
        $createdAdmins = (clone $admins)->whereBetween('created_at', [$from, $to]);
        $adminIds = (clone $admins)->select('admins.id');
        $adminActions = DB::table('audit_logs')
            ->whereIn('admin_id', $adminIds)
            ->whereBetween('created_at', [$from, $to]);
        $add('administrators', 'Administrator performance', [
            $this->metric('Accounts created', (clone $createdAdmins)->count()),
            $this->metric('Active administrators', (clone $createdAdmins)->where('status', 'active')->count()),
            $this->metric('Inactive administrators', (clone $createdAdmins)->where('status', 'inactive')->count()),
            $this->metric('Actions completed', (clone $adminActions)->count()),
            $this->metric('Administrators with activity', (clone $adminActions)->distinct('admin_id')->count('admin_id')),
        ]);

        if (AdminPermissions::allows($admin->role?->slug, AdminPermissions::CONTENT_MANAGE)) {
            $articles = Article::query()->whereBetween('created_at', [$from, $to]);
            $add('content', 'Leadership & Ideas moderation', [
                $this->metric('Submissions received', (clone $articles)->whereIn('status', ['submitted', 'under_review', 'approved', 'rejected', 'published'])->count()),
                $this->metric('Awaiting review', (clone $articles)->whereIn('status', ['submitted', 'under_review'])->count()),
                $this->metric('Approved', (clone $articles)->where('status', 'approved')->count()),
                $this->metric('Rejected', (clone $articles)->where('status', 'rejected')->count()),
                $this->metric('Published', (clone $articles)->where('status', 'published')->count()),
            ]);
        }

        $publishedReports = AdminScope::applyReports(Report::query(), $admin)
            ->when($filters['state_id'] ?? null, fn (Builder $query, $id) => $query->where('reports.state_id', $id))
            ->when($filters['district_id'] ?? null, fn (Builder $query, $id) => $query->where('reports.district_id', $id))
            ->when($filters['community_id'] ?? null, fn (Builder $query, $id) => $query->where('reports.community_id', $id))
            ->whereBetween('reports.created_at', [$from, $to]);
        $add('published_reports', 'Published report records', [
            $this->metric('Reports created', (clone $publishedReports)->count()),
            $this->metric('Published', (clone $publishedReports)->where('status', 'published')->count()),
            $this->metric('Draft', (clone $publishedReports)->where('status', 'draft')->count()),
        ]);

        return $reports;
    }

    private function scopedCommunities(Admin $admin, array $filters): Builder
    {
        return AdminScope::applyCommunities(Community::query(), $admin)
            ->when($filters['state_id'] ?? null, fn (Builder $query, $id) => $query->where('state_id', $id))
            ->when($filters['district_id'] ?? null, fn (Builder $query, $id) => $query->where('district_id', $id))
            ->when($filters['community_id'] ?? null, fn (Builder $query, $id) => $query->whereKey($id));
    }

    private function scopedUsers(Admin $admin, array $filters): Builder
    {
        return AdminScope::applyUsers(User::query(), $admin)
            ->when($filters['state_id'] ?? null, fn (Builder $query, $id) => $query->whereHas('profile', fn (Builder $profile) => $profile->where('state_id', $id)))
            ->when($filters['district_id'] ?? null, fn (Builder $query, $id) => $query->whereHas('profile', fn (Builder $profile) => $profile->where('district_id', $id)))
            ->when($filters['community_id'] ?? null, fn (Builder $query, $id) => $query->whereHas('communityMemberships', fn (Builder $membership) => $membership->where('community_id', $id)));
    }

    private function metric(string $label, int|float $value): array
    {
        return ['label' => $label, 'value' => $value];
    }
}
