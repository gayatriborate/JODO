<?php

namespace App\Http\Controllers;

use App\Models\CivicIssue;
use App\Models\IssueUpdate;
use App\Models\State;
use App\Models\Suggestion;
use App\Support\NotificationDispatcher;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class UserIssueController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['sometimes', 'nullable', 'string', 'max:150'],
            'category' => ['sometimes', 'nullable', 'string', 'max:100'],
            'status' => ['sometimes', 'nullable', 'string', 'max:40'],
            'state_id' => ['sometimes', 'nullable', 'integer', 'exists:states,id'],
            'district_id' => ['sometimes', 'nullable', 'integer', 'exists:districts,id'],
            'date_from' => ['sometimes', 'nullable', 'date'],
            'date_to' => ['sometimes', 'nullable', 'date', 'after_or_equal:date_from'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $issues = CivicIssue::query()
            ->where('visibility', 'public')
            ->with(['state:id,name', 'district:id,name'])
            ->withCount('suggestions')
            ->when($filters['search'] ?? null, fn ($query, $search) => $query
                ->where(fn ($query) => $query
                    ->where('title', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%")
                    ->orWhere('tracking_id', 'like', "%{$search}%")))
            ->when($filters['category'] ?? null, fn ($query, $category) =>
                $query->where('category', $category))
            ->when($filters['status'] ?? null, fn ($query, $status) =>
                $query->where('status', $status))
            ->when($filters['state_id'] ?? null, fn ($query, $stateId) =>
                $query->where('state_id', $stateId))
            ->when($filters['district_id'] ?? null, fn ($query, $districtId) =>
                $query->where('district_id', $districtId))
            ->when($filters['date_from'] ?? null, fn ($query, $date) =>
                $query->whereDate('created_at', '>=', $date))
            ->when($filters['date_to'] ?? null, fn ($query, $date) =>
                $query->whereDate('created_at', '<=', $date))
            ->latest()
            ->paginate($filters['per_page'] ?? 20);

        $issues->getCollection()->transform(fn (CivicIssue $issue) => $this->issuePayload($issue, false));

        return response()->json([
            ...$issues->toArray(),
            'categories' => CivicIssue::query()
                ->where('visibility', 'public')
                ->whereNotNull('category')
                ->distinct()
                ->orderBy('category')
                ->pluck('category'),
            'statuses' => CivicIssue::query()
                ->where('visibility', 'public')
                ->whereNotNull('status')
                ->distinct()
                ->orderBy('status')
                ->pluck('status'),
        ]);
    }

    public function show(Request $request, CivicIssue $issue): JsonResponse
    {
        $this->authorizeIssueVisibility($request, $issue);

        return response()->json([
            'issue' => $this->issuePayload($issue, true),
        ]);
    }

    public function mine(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['sometimes', 'nullable', 'string', 'max:100'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $issues = CivicIssue::query()
            ->where('user_id', $request->user()->id)
            ->with(['state:id,name', 'district:id,name'])
            ->withCount('suggestions')
            ->when($filters['search'] ?? null, fn ($query, $search) =>
                $query->where('tracking_id', $search))
            ->latest()
            ->paginate($filters['per_page'] ?? 20);

        $issues->getCollection()->transform(fn (CivicIssue $issue) => $this->issuePayload($issue, false));

        return response()->json($issues);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'category' => ['required', 'string', 'max:100'],
            'description' => ['required', 'string', 'max:10000'],
            'state_id' => ['required', 'integer', 'exists:states,id'],
            'district_id' => [
                'required',
                'integer',
                Rule::exists('districts', 'id')->where(fn ($query) =>
                    $query->where('state_id', $request->input('state_id'))),
            ],
            'visibility' => ['required', Rule::in(['public', 'private'])],
        ]);

        $issue = DB::transaction(function () use ($data, $request) {
            $issue = new CivicIssue;
            $issue->forceFill([
                ...$data,
                'tracking_id' => $this->newTrackingId(),
                'user_id' => $request->user()->id,
                'status' => 'Submitted',
            ])->save();

            IssueUpdate::create([
                'civic_issue_id' => $issue->id,
                'user_id' => $request->user()->id,
                'status' => 'Submitted',
                'note' => 'Issue submitted.',
            ]);

            return $issue;
        });

        NotificationDispatcher::issueSubmitted($issue);

        return response()->json([
            'message' => 'Issue submitted successfully.',
            'issue' => $this->issuePayload($issue, true),
        ], 201);
    }

    public function storeSuggestion(Request $request, CivicIssue $issue): JsonResponse
    {
        $this->authorizeIssueVisibility($request, $issue);

        $data = $request->validate([
            'message' => ['required', 'string', 'max:5000'],
            'is_anonymous' => ['sometimes', 'boolean'],
        ]);

        $suggestion = (new Suggestion)->forceFill([
            'civic_issue_id' => $issue->id,
            'user_id' => $request->user()->id,
            'message' => $data['message'],
            'is_anonymous' => $data['is_anonymous'] ?? false,
        ]);
        $suggestion->save();

        NotificationDispatcher::issueSuggestionAdded($issue, $request->user());

        return response()->json([
            'message' => 'Suggestion submitted successfully.',
            'suggestion' => [
                'id' => $suggestion->id,
                'message' => $suggestion->message,
                'is_anonymous' => $suggestion->is_anonymous,
                'created_at' => $suggestion->created_at,
            ],
        ], 201);
    }

    private function authorizeIssueVisibility(Request $request, CivicIssue $issue): void
    {
        if ($issue->visibility !== 'public' && $issue->user_id !== $request->user()?->id) {
            abort(404);
        }
    }

    private function issuePayload(CivicIssue $issue, bool $includeHistory): array
    {
        $issue->loadMissing(['state:id,name', 'district:id,name']);

        $payload = [
            'id' => $issue->id,
            'tracking_id' => $issue->tracking_id,
            'title' => $issue->title,
            'category' => $issue->category,
            'description' => $issue->description,
            'visibility' => $issue->visibility,
            'status' => $issue->status,
            'state' => $issue->state?->only(['id', 'name']),
            'district' => $issue->district?->only(['id', 'name']),
            'suggestions_count' => $issue->suggestions_count ?? $issue->suggestions()->count(),
            'created_at' => $issue->created_at,
            'updated_at' => $issue->updated_at,
        ];

        if ($includeHistory) {
            $payload['history'] = $issue->updates()
                ->orderBy('created_at')
                ->get(['status', 'note', 'created_at'])
                ->map(fn (IssueUpdate $update) => [
                    'status' => $update->status,
                    'note' => $update->note,
                    'created_at' => $update->created_at,
                ]);
            $payload['suggestions'] = $issue->suggestions()
                ->with('user:id,name')
                ->latest()
                ->get()
                ->map(fn (Suggestion $suggestion) => [
                    'id' => $suggestion->id,
                    'message' => $suggestion->message,
                    'is_anonymous' => (bool) $suggestion->is_anonymous,
                    'name' => $suggestion->is_anonymous ? null : $suggestion->user?->name,
                    'created_at' => $suggestion->created_at,
                ]);
        }

        return $payload;
    }

    private function newTrackingId(): string
    {
        do {
            $trackingId = 'JD-' . Str::upper(Str::random(10));
        } while (CivicIssue::where('tracking_id', $trackingId)->exists());

        return $trackingId;
    }
}
