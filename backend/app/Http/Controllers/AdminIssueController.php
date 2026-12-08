<?php

namespace App\Http\Controllers;

use App\Models\CivicIssue;
use App\Models\IssueUpdate;
use App\Support\AdminPermissions;
use App\Support\AdminScope;
use App\Support\NotificationDispatcher;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AdminIssueController extends Controller
{
    private const STATUSES = [
        'Submitted',
        'Open',
        'Under Review',
        'Verified',
        'Forwarded to Relevant Authority',
        'Response Received',
        'In Progress',
        'Resolved',
        'Closed',
    ];

    public function index(Request $request): JsonResponse
    {
        if ($denied = $this->issueManagementAccessDenied($request)) {
            return $denied;
        }

        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', Rule::in($this->acceptedStatuses())],
            'category' => ['nullable', 'string', 'max:255'],
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        if (
            !empty($filters['date_from']) &&
            !empty($filters['date_to']) &&
            $filters['date_from'] > $filters['date_to']
        ) {
            throw ValidationException::withMessages([
                'date_to' => ['The end date must be on or after the start date.'],
            ]);
        }

        $issuesQuery = CivicIssue::query()
            ->with([
                'reporter:id,name,email',
                'state:id,name',
                'district:id,name',
            ])
            ->withCount(['updates', 'suggestions']);
        $issuesQuery = AdminScope::applyIssues($issuesQuery, $request->user());

        if (!empty($filters['search'])) {
            $search = trim($filters['search']);
            $issuesQuery->where(function (Builder $query) use ($search): void {
                $query->where('tracking_id', 'like', "%{$search}%")
                    ->orWhere('title', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%")
                    ->orWhereHas('reporter', function (Builder $reporterQuery) use ($search): void {
                        $reporterQuery->where('name', 'like', "%{$search}%")
                            ->orWhere('email', 'like', "%{$search}%");
                    });
            });
        }

        if (!empty($filters['status'])) {
            $issuesQuery->whereRaw('LOWER(status) = ?', [strtolower($filters['status'])]);
        }

        if (!empty($filters['category'])) {
            $issuesQuery->where('category', $filters['category']);
        }

        if (!empty($filters['date_from'])) {
            $issuesQuery->whereDate('created_at', '>=', $filters['date_from']);
        }

        if (!empty($filters['date_to'])) {
            $issuesQuery->whereDate('created_at', '<=', $filters['date_to']);
        }

        $paginator = $issuesQuery
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($filters['per_page'] ?? 6, ['*'], 'page', $filters['page'] ?? 1);

        $scopedIssues = AdminScope::applyIssues(CivicIssue::query(), $request->user());
        $total = (clone $scopedIssues)->count();
        $resolved = (clone $scopedIssues)->whereRaw('LOWER(status) = ?', ['resolved'])->count();
        $closed = (clone $scopedIssues)->whereRaw('LOWER(status) = ?', ['closed'])->count();

        return response()->json([
            'data' => $paginator->getCollection()
                ->map(fn (CivicIssue $issue): array => $this->issuePayload($issue)),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'summary' => [
                'total' => $total,
                'open' => $total - $resolved - $closed,
                'resolved' => $resolved,
            ],
            'categories' => (clone $scopedIssues)
                ->whereNotNull('category')
                ->where('category', '<>', '')
                ->distinct()
                ->orderBy('category')
                ->pluck('category'),
            'statuses' => self::STATUSES,
        ]);
    }

    public function show(Request $request, CivicIssue $issue): JsonResponse
    {
        if ($denied = $this->issueManagementAccessDenied($request)) {
            return $denied;
        }
        if (!AdminScope::canManageIssue($request->user(), $issue)) {
            return response()->json(['message' => 'You cannot access this issue outside your assigned scope.'], 403);
        }

        $issue->load([
            'reporter:id,name,email',
            'reviewer:id,name,email',
            'state:id,name',
            'district:id,name',
            'updates' => fn ($query) => $query
                ->with('user:id,name,email')
                ->orderBy('created_at')
                ->orderBy('id'),
        ])->loadCount(['updates', 'suggestions']);

        return response()->json([
            'issue' => $this->issuePayload($issue, true),
        ]);
    }

    public function updateStatus(Request $request, CivicIssue $issue): JsonResponse
    {
        if ($denied = $this->issueManagementAccessDenied($request)) {
            return $denied;
        }
        if (!AdminScope::canManageIssue($request->user(), $issue)) {
            return response()->json(['message' => 'You cannot access this issue outside your assigned scope.'], 403);
        }

        $data = $request->validate([
            'status' => ['required', 'string', 'max:40', Rule::in($this->acceptedStatuses())],
        ]);
        $status = $this->canonicalStatus($data['status']);
        $admin = $request->user();

        $result = DB::transaction(function () use ($issue, $status, $admin): array {
            $lockedIssue = CivicIssue::query()
                ->lockForUpdate()
                ->findOrFail($issue->id);
            $changed = strcasecmp($lockedIssue->status, $status) !== 0;

            if ($changed) {
                $lockedIssue->status = $status;
                $lockedIssue->save();

                IssueUpdate::create([
                    'civic_issue_id' => $lockedIssue->id,
                    'user_id' => null,
                    'status' => $status,
                    'note' => "Status updated by administrator (Admin ID {$admin->id}).",
                ]);
            }

            return [
                'issue' => $lockedIssue->fresh([
                    'reporter:id,name,email',
                    'state:id,name',
                    'district:id,name',
                ])->loadCount(['updates', 'suggestions']),
                'changed' => $changed,
            ];
        });

        if ($result['changed']) {
            NotificationDispatcher::issueStatusUpdated(
                $result['issue'],
                $data['status'],
                $request->user() instanceof \App\Models\Admin ? $request->user() : null
            );
        }

        return response()->json([
            'message' => $result['changed']
                ? 'Issue status updated successfully.'
                : 'The issue already has that status.',
            'issue' => $this->issuePayload($result['issue']),
        ]);
    }

    private function issuePayload(CivicIssue $issue, bool $includeDetails = false): array
    {
        $payload = [
            'id' => $issue->id,
            'tracking_id' => $issue->tracking_id,
            'title' => $issue->title,
            'category' => $issue->category,
            'status' => $issue->status,
            'created_at' => $issue->created_at?->toISOString(),
            'state' => $issue->state ? ['id' => $issue->state->id, 'name' => $issue->state->name] : null,
            'district' => $issue->district
                ? ['id' => $issue->district->id, 'name' => $issue->district->name]
                : null,
            'reporter' => $issue->reporter ? [
                'id' => $issue->reporter->id,
                'name' => $issue->reporter->name,
                'email' => $issue->reporter->email,
            ] : null,
            'updates_count' => (int) ($issue->updates_count ?? 0),
            'suggestions_count' => (int) ($issue->suggestions_count ?? 0),
        ];

        if ($includeDetails) {
            $payload['description'] = $issue->description;
            $payload['visibility'] = $issue->visibility;
            $payload['reviewer'] = $issue->reviewer ? [
                'id' => $issue->reviewer->id,
                'name' => $issue->reviewer->name,
                'email' => $issue->reviewer->email,
            ] : null;
            $payload['updates'] = $issue->updates
                ->map(fn (IssueUpdate $update): array => [
                    'id' => $update->id,
                    'status' => $update->status,
                    'note' => $update->note,
                    'created_at' => $update->created_at?->toISOString(),
                    'user' => $update->user ? [
                        'id' => $update->user->id,
                        'name' => $update->user->name,
                        'email' => $update->user->email,
                    ] : null,
                ])
                ->values();
        }

        return $payload;
    }

    private function acceptedStatuses(): array
    {
        return array_merge(self::STATUSES, array_map('strtolower', self::STATUSES));
    }

    private function canonicalStatus(string $status): string
    {
        foreach (self::STATUSES as $knownStatus) {
            if (strcasecmp($status, $knownStatus) === 0) {
                return $knownStatus === 'Submitted' ? 'submitted' : $knownStatus;
            }
        }

        return 'submitted';
    }

    private function issueManagementAccessDenied(Request $request): ?JsonResponse
    {
        if (! AdminPermissions::allows(
            $request->user()->role?->slug,
            AdminPermissions::ISSUES_MANAGE
        )) {
            return response()->json([
                'message' => 'Your admin role cannot manage issues.',
            ], 403);
        }

        return null;
    }
}
