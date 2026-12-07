<?php

namespace App\Http\Controllers;

use App\Models\Admin;
use App\Models\Article;
use App\Models\CivicIssue;
use App\Models\Community;
use App\Models\CommunityMember;
use App\Models\District;
use App\Models\Event;
use App\Models\Report;
use App\Models\State;
use App\Models\User;
use App\Support\AdminScope;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class AdminAnalyticsController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        /** @var Admin $admin */
        $admin = $request->user();
        $data = $request->validate([
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d'],
            'group' => ['nullable', 'in:monthly,yearly'],
        ]);

        $from = isset($data['date_from'])
            ? Carbon::parse($data['date_from'])->startOfDay()
            : now()->subMonths(11)->startOfMonth();
        $to = isset($data['date_to'])
            ? Carbon::parse($data['date_to'])->endOfDay()
            : now()->endOfDay();

        $role = $admin->role?->slug;
        $users = AdminScope::applyUsers(User::query(), $admin)
            ->whereBetween('users.created_at', [$from, $to]);
        $issues = AdminScope::applyIssues(CivicIssue::query(), $admin)
            ->whereBetween('civic_issues.created_at', [$from, $to]);
        $communities = AdminScope::applyCommunities(Community::query(), $admin)
            ->whereBetween('communities.created_at', [$from, $to]);
        $events = AdminScope::applyEvents(Event::query(), $admin)
            ->whereBetween('events.created_at', [$from, $to]);
        $reports = AdminScope::applyReports(Report::query(), $admin)
            ->whereBetween('reports.created_at', [$from, $to]);

        $statistics = match ($role) {
            'super-admin' => [
                'total_administrators' => Admin::count(),
                'total_citizens' => User::query()->whereHas('role', fn ($q) => $q->where('slug', 'registered-citizen'))->count(),
                'total_states' => State::count(),
                'total_districts' => District::count(),
                'total_communities' => Community::count(),
                'total_community_members' => CommunityMember::count(),
                'total_issues' => CivicIssue::count(),
                'pending_issues' => CivicIssue::query()->whereRaw('LOWER(status) IN (?, ?, ?)', ['submitted', 'pending', 'under review'])->count(),
                'resolved_issues' => CivicIssue::whereRaw('LOWER(status) = ?', ['resolved'])->count(),
                'total_events' => Event::count(),
                'total_reports' => Report::count(),
            ],
            'national-administrator' => [
                'total_states' => State::count(),
                'total_districts' => District::count(),
                'total_citizens' => (clone $users)->count(),
                'total_communities' => Community::count(),
                'total_issues' => CivicIssue::count(),
                'pending_issues' => CivicIssue::query()->whereRaw('LOWER(status) IN (?, ?, ?)', ['submitted', 'pending', 'under review'])->count(),
                'resolved_issues' => CivicIssue::whereRaw('LOWER(status) = ?', ['resolved'])->count(),
                'total_events' => Event::count(),
                'total_reports' => Report::count(),
            ],
            'state-administrator' => [
                'total_districts' => $admin->state_id ? District::where('state_id', $admin->state_id)->count() : 0,
                'total_citizens' => (clone $users)->count(),
                'total_communities' => (clone $communities)->count(),
                'total_issues' => (clone $issues)->count(),
                'pending_issues' => (clone $issues)->whereRaw('LOWER(status) IN (?, ?, ?)', ['submitted', 'pending', 'under review'])->count(),
                'resolved_issues' => (clone $issues)->whereRaw('LOWER(status) = ?', ['resolved'])->count(),
                'total_events' => (clone $events)->count(),
                'total_reports' => (clone $reports)->count(),
            ],
            'district-administrator' => [
                'total_citizens' => (clone $users)->count(),
                'total_communities' => (clone $communities)->count(),
                'total_community_members' => AdminScope::applyCommunityMembers(CommunityMember::query(), $admin)->count(),
                'total_issues' => (clone $issues)->count(),
                'pending_issues' => (clone $issues)->whereRaw('LOWER(status) IN (?, ?, ?)', ['submitted', 'pending', 'under review'])->count(),
                'resolved_issues' => (clone $issues)->whereRaw('LOWER(status) = ?', ['resolved'])->count(),
                'total_events' => (clone $events)->count(),
                'total_reports' => (clone $reports)->count(),
            ],
            'community-coordinator' => [
                'total_members' => $admin->community_id ? CommunityMember::where('community_id', $admin->community_id)->count() : 0,
                'active_members' => $admin->community_id ? CommunityMember::where('community_id', $admin->community_id)->count() : 0,
                'total_events' => (clone $events)->count(),
                'upcoming_events' => (clone $events)->where('starts_at', '>=', now())->count(),
                'total_announcements' => $admin->community_id ? \App\Models\Announcement::where('community_id', $admin->community_id)->count() : 0,
                'community_reports' => (clone $reports)->count(),
            ],
            'content-moderator' => [
                'submitted_content' => Article::count(),
                'pending_review' => Article::whereIn('status', ['draft', 'submitted', 'under_review'])->count(),
                'approved_content' => Article::where('status', 'published')->count(),
                'rejected_content' => Article::where('status', 'rejected')->count(),
                'published_content' => Article::where('status', 'published')->count(),
            ],
            default => [],
        };

        $trendSource = match ($role) {
            'content-moderator' => Article::query()->whereBetween('created_at', [$from, $to]),
            default => (clone $users),
        };

        $trend = $this->buildTrend(
            $trendSource,
            ($data['group'] ?? 'monthly') === 'yearly'
        );

        $breakdowns = [];
        if (in_array($role, ['national-administrator', 'state-administrator'], true) && $role !== 'community-coordinator') {
            $breakdowns['states'] = State::query()
                ->withCount(['districts'])
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn (State $state) => [
                    'label' => $state->name,
                    'districts' => $state->districts_count,
                    'citizens' => AdminScope::applyUsers(User::query(), $admin)
                        ->whereHas('profile', fn ($q) => $q->where('state_id', $state->id))
                        ->count(),
                    'communities' => AdminScope::applyCommunities(Community::query(), $admin)
                        ->where('state_id', $state->id)
                        ->count(),
                ]);
        }

        if ($role === 'district-administrator') {
            $breakdowns['communities'] = (clone $communities)
                ->withCount('memberships')
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn (Community $community) => [
                    'label' => $community->name,
                    'members' => $community->memberships_count,
                ]);
        }

        return response()->json([
            'data' => [
                'statistics' => $statistics,
                'trend' => $trend,
                'breakdowns' => $breakdowns,
                'filters' => [
                    'date_from' => $from->toDateString(),
                    'date_to' => $to->toDateString(),
                    'group' => $data['group'] ?? 'monthly',
                ],
            ],
        ]);
    }

    private function buildTrend($query, bool $yearly): array
    {
        $rows = $query->get(['created_at']);
        $result = [];
        foreach ($rows as $row) {
            $date = Carbon::parse($row->created_at);
            $key = $yearly ? $date->format('Y') : $date->format('Y-m');
            $result[$key] = ($result[$key] ?? 0) + 1;
        }
        ksort($result);
        return collect($result)->map(fn ($count, $label) => [
            'label' => $label,
            'count' => $count,
        ])->values()->all();
    }
}
