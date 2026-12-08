<?php

namespace App\Http\Controllers;

use App\Models\CivicIssue;
use App\Models\Community;
use App\Models\Event;
use App\Models\User;
use App\Models\Admin;
use App\Models\Role;
use App\Models\State;
use App\Models\District;
use App\Models\CommunityMember;
use App\Models\Announcement;
use App\Models\Report;
use App\Models\Article;
use App\Models\CommunityJoinPayment;
use App\Support\AdminScope;
use App\Support\AdminPermissions;
use App\Support\AuditActivityFormatter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class AdminDashboardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        /** @var Admin $admin */
        $admin = $request->user();

        $usersQuery = AdminScope::applyUsers(User::query(), $admin);
        $issuesQuery = AdminScope::applyIssues(CivicIssue::query(), $admin);
        $communitiesQuery = AdminScope::applyCommunities(Community::query(), $admin);
        $role = $admin->role?->slug;
        $isPlatformAdmin = in_array($role, ['super-admin', 'national-administrator'], true);

        $statistics = [];
        if (AdminPermissions::allows($role, AdminPermissions::USERS_MANAGE)) {
            $statistics += [
                'total_users' => (clone $usersQuery)->count(),
                'active_users' => (clone $usersQuery)->where('account_status', 'active')->count(),
                'inactive_users' => (clone $usersQuery)->where('account_status', '!=', 'active')->count(),
                'verified_users' => (clone $usersQuery)->whereNotNull('email_verified_at')->count(),
            ];
        }

        if ($isPlatformAdmin) {
            $statistics += [
                'total_states' => State::count(),
                'total_districts' => District::count(),
                'total_community_members' => CommunityMember::count(),
                'total_events' => Event::count(),
            ];
            if ($role === 'super-admin') {
                $statistics['total_administrators'] = Admin::count();
                $statistics['pending_payments'] = CommunityJoinPayment::where('status', 'pending')->count();
            }
        } elseif ($role === 'state-administrator' && $admin->state_id) {
            $statistics['total_districts'] = District::where('state_id', $admin->state_id)->count();
        }

        if (
            AdminPermissions::allows($role, AdminPermissions::COMMUNITIES_MANAGE) ||
            $role === 'community-coordinator'
        ) {
            $statistics['total_communities'] = (clone $communitiesQuery)->count();
            $statistics['total_community_members'] = AdminScope::applyCommunityMembers(
                CommunityMember::query(),
                $admin
            )->count();
        }

        if (AdminPermissions::allows($role, AdminPermissions::EVENTS_MANAGE) && ! $isPlatformAdmin) {
            $statistics['total_events'] = AdminScope::applyEvents(Event::query(), $admin)->count();
        }

        if (AdminPermissions::allows($role, AdminPermissions::ISSUES_MANAGE)) {
            $statistics += [
                'total_issues' => (clone $issuesQuery)->count(),
                'pending_issues' => (clone $issuesQuery)->whereRaw('LOWER(status) IN (?, ?, ?)', ['submitted', 'pending', 'under review'])->count(),
                'resolved_issues' => (clone $issuesQuery)->whereRaw('LOWER(status) = ?', ['resolved'])->count(),
            ];
        }

        if (AdminPermissions::allows($role, AdminPermissions::ANNOUNCEMENTS_MANAGE)) {
            $statistics['total_announcements'] = AdminScope::applyAnnouncements(
                Announcement::query(),
                $admin
            )->count();
        }

        if (AdminPermissions::allows($role, AdminPermissions::CONTENT_MANAGE)) {
            $statistics += [
                'total_content' => Article::count(),
                'pending_content' => Article::whereIn('status', ['draft', 'submitted', 'under_review'])->count(),
                'published_content' => Article::where('status', 'published')->count(),
            ];
        }

        if (AdminPermissions::allows($role, AdminPermissions::REPORTS_MANAGE)) {
            $reportsQuery = AdminScope::applyReports(Report::query(), $admin);
            $statistics['pending_reports'] = $reportsQuery
                ->where('status', 'draft')
                ->count();
        }

        if (AdminPermissions::allows($role, AdminPermissions::PAYMENTS_MANAGE) && ! $isPlatformAdmin) {
            $statistics['pending_payments'] = CommunityJoinPayment::where('status', 'pending')->count();
        }

        $recentRegistrations = collect();
        if (AdminPermissions::allows($role, AdminPermissions::USERS_MANAGE)) {
            $recentRegistrations = (clone $usersQuery)
                ->with('profile:id,user_id,city')
                ->latest()
                ->limit(8)
                ->get(['id', 'name', 'email', 'account_status', 'email_verified_at', 'created_at'])
                ->map(fn (User $user) => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'status' => $user->account_status,
                    'verified' => $user->email_verified_at !== null,
                    'city' => $user->profile?->city,
                    'created_at' => $user->created_at?->toISOString(),
                ]);
        }

        $activitiesQuery = DB::table('audit_logs')
            ->leftJoin('users', 'users.id', '=', 'audit_logs.user_id')
            ->leftJoin('admins', 'admins.id', '=', 'audit_logs.admin_id')
            ->whereNotIn('audit_logs.action', AuditActivityFormatter::excludedActions())
            ->orderByDesc('audit_logs.created_at')
            ->orderByDesc('audit_logs.id')
            ->limit(8);

        if (! $isPlatformAdmin && AdminPermissions::allows($role, AdminPermissions::USERS_MANAGE)) {
            $activitiesQuery->whereIn(
                'audit_logs.user_id',
                (clone $usersQuery)->select('users.id')
            );
        } elseif (! $isPlatformAdmin) {
            $activitiesQuery->whereRaw('1 = 0');
        }

        $recentActivities = $activitiesQuery->get([
                'audit_logs.id',
                'audit_logs.action',
                'audit_logs.entity_type',
                'audit_logs.entity_id',
                'audit_logs.created_at',
                DB::raw('COALESCE(admins.name, users.name) as actor_name'),
            ])
            ->map(fn ($activity): array => [
                'id' => $activity->id,
                'action' => AuditActivityFormatter::describe((string) $activity->action),
                'entity_type' => $activity->entity_type,
                'entity_id' => $activity->entity_id,
                'actor_name' => $activity->actor_name,
                'created_at' => $activity->created_at
                    ? Carbon::parse($activity->created_at, config('app.timezone', 'UTC'))->toISOString()
                    : null,
            ])
            ->values();

        return response()->json([
            'data' => [
                'assigned_scope' => AdminScope::describe($admin),
                'statistics' => $statistics,
                'recent_registrations' => $recentRegistrations,
                'recent_activities' => $recentActivities,
            ],
        ]);
    }
}
