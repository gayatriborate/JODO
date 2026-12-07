<?php

namespace App\Http\Controllers;

use App\Models\Report;
use App\Models\Admin;
use App\Support\AdminPermissions;
use App\Support\AdminScope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class AdminReportController extends Controller
{
    private const STATUSES = ['draft', 'published'];
    private const SCOPES = ['national', 'state', 'district'];

    public function index(Request $request): JsonResponse
    {
        if ($denied = $this->reportManagementAccessDenied($request)) {
            return $denied;
        }

        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', Rule::in(self::STATUSES)],
            'scope' => ['nullable', Rule::in(self::SCOPES)],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $scoped = AdminScope::applyReports(
            Report::query(),
            $request->user()
        );

        $query = clone $scoped;

        if (!empty($filters['search'])) {
            $search = trim($filters['search']);

            $query->where(function (Builder $q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%")
                    ->orWhere('scope', 'like', "%{$search}%");
            });
        }

        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (!empty($filters['scope'])) {
            $query->where('scope', $filters['scope']);
        }

        $paginator = $query
            ->latest('created_at')
            ->paginate(
                $filters['per_page'] ?? 6,
                ['*'],
                'page',
                $filters['page'] ?? 1
            );

        return response()->json([
            'data' => $paginator->getCollection()->map(
                fn (Report $report) => $this->payload($report)
            ),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'summary' => [
                'total' => (clone $scoped)->count(),
                'published' => (clone $scoped)
                    ->where('status', 'published')->count(),
                'draft' => (clone $scoped)
                    ->where('status', 'draft')->count(),
            ],
            'statuses' => ['Published', 'Unpublished'],
            'scopes' => (clone $scoped)
                ->select('scope')
                ->distinct()
                ->orderBy('scope')
                ->pluck('scope'),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        if ($denied = $this->reportManagementAccessDenied($request)) {
            return $denied;
        }

        if (!$this->canCreateOrPublish($request->user())) {
            return response()->json([
                'message' => 'You are not allowed to create reports.',
            ], 403);
        }

        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:10000'],
            'scope' => ['required', Rule::in(self::SCOPES)],
            'methodology' => ['nullable', 'string', 'max:20000'],
            'data_sources' => ['nullable', 'string', 'max:20000'],
            'state_id' => ['nullable', 'integer', 'exists:states,id'],
            'district_id' => ['nullable', 'integer', 'exists:districts,id'],
            'file' => ['nullable', 'file', 'mimes:pdf', 'max:20480'],
            'status' => ['nullable', Rule::in(self::STATUSES)],
        ]);

        $this->validateGeographicScope($data);

        $status = $data['status'] ?? 'draft';

        $filePath = null;

        if ($request->hasFile('file')) {
            $filePath = $request->file('file')->store(
                'private/reports',
                'local'
            );
        }

        $report = Report::create([
            'title' => $data['title'],
            'description' => $data['description'] ?? null,
            'scope' => $data['scope'],
            'methodology' => $data['methodology'] ?? null,
            'data_sources' => $data['data_sources'] ?? null,
            'state_id' => $data['state_id'] ?? null,
            'district_id' => $data['district_id'] ?? null,
            'file_path' => $filePath,
            'status' => $status,
            'published_at' => $status === 'published' ? now() : null,
        ]);

        return response()->json([
            'message' => 'Report created successfully.',
            'report' => $this->payload($report, true),
        ], 201);
    }

    public function show(Request $request, string $report): JsonResponse
    {
        if ($denied = $this->reportManagementAccessDenied($request)) {
            return $denied;
        }

        $record = AdminScope::applyReports(
            Report::query(),
            $request->user()
        )->findOrFail($report);

        return response()->json([
            'report' => $this->payload($record, true),
        ]);
    }

    public function update(
        Request $request,
        string $report
    ): JsonResponse {
        if ($denied = $this->reportManagementAccessDenied($request)) {
            return $denied;
        }

        if (!$this->canCreateOrPublish($request->user())) {
            return response()->json([
                'message' => 'You are not allowed to edit reports.',
            ], 403);
        }

        $record = AdminScope::applyReports(
            Report::query(),
            $request->user()
        )->findOrFail($report);

        $data = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:10000'],
            'scope' => ['sometimes', 'required', Rule::in(self::SCOPES)],
            'methodology' => ['nullable', 'string', 'max:20000'],
            'data_sources' => ['nullable', 'string', 'max:20000'],
            'state_id' => ['nullable', 'integer', 'exists:states,id'],
            'district_id' => ['nullable', 'integer', 'exists:districts,id'],
            'file' => ['nullable', 'file', 'mimes:pdf', 'max:20480'],
            'remove_file' => ['nullable', 'boolean'],
        ]);

        $merged = array_merge($record->toArray(), $data);
        $this->validateGeographicScope($merged);

        $record->fill([
            'title' => $data['title'] ?? $record->title,
            'description' => $data['description'] ?? null,
            'scope' => $data['scope'] ?? $record->scope,
            'methodology' => $data['methodology'] ?? null,
            'data_sources' => $data['data_sources'] ?? null,
            'state_id' => $data['state_id'] ?? null,
            'district_id' => $data['district_id'] ?? null,
        ]);

        if ($request->boolean('remove_file') && $record->file_path) {
            Storage::disk('local')->delete($record->file_path);
            $record->file_path = null;
        }

        if ($request->hasFile('file')) {
            if ($record->file_path) {
                Storage::disk('local')->delete($record->file_path);
            }

            $record->file_path = $request->file('file')->store(
                'private/reports',
                'local'
            );
        }

        $record->save();

        return response()->json([
            'message' => 'Report updated successfully.',
            'report' => $this->payload($record, true),
        ]);
    }

    public function destroy(Request $request, string $report): JsonResponse
    {
        if ($denied = $this->reportManagementAccessDenied($request)) {
            return $denied;
        }

        if (!$this->canCreateOrPublish($request->user())) {
            return response()->json([
                'message' => 'You are not allowed to delete reports.',
            ], 403);
        }

        $record = AdminScope::applyReports(
            Report::query(),
            $request->user()
        )->findOrFail($report);

        if ($record->file_path) {
            Storage::disk('local')->delete($record->file_path);
        }

        // Soft delete: database record is not permanently removed.
        $record->delete();

        return response()->json([
            'message' => 'Report deleted successfully.',
        ]);
    }

    public function updateStatus(
        Request $request,
        string $report
    ): JsonResponse {
        if ($denied = $this->reportManagementAccessDenied($request)) {
            return $denied;
        }

        if (!$this->canCreateOrPublish($request->user())) {
            return response()->json([
                'message' => 'You are not allowed to publish reports.',
            ], 403);
        }

        $record = AdminScope::applyReports(
            Report::query(),
            $request->user()
        )->findOrFail($report);

        $data = $request->validate([
            'status' => ['required', Rule::in(self::STATUSES)],
        ]);

       
        $record->status = $data['status'];

// Preserve the original publication date even after unpublishing.
        if ($data['status'] === 'published' && !$record->published_at) {
            $record->published_at = now();
        }

        $record->save();


        return response()->json([
            'message' => 'Report status updated successfully.',
            'report' => $this->payload($record),
        ]);
    }

    public function download(string $report)
    {
        $record = Report::query()
            ->where('status', 'published')
            ->findOrFail($report);

        abort_unless(
            $record->file_path &&
            Storage::disk('local')->exists($record->file_path),
            404,
            'Report PDF not found.'
        );

        return Storage::disk('local')->download(
            $record->file_path,
            'jodo-report-' . $record->id . '.pdf',
            ['Content-Type' => 'application/pdf']
        );
    }

    private function validateGeographicScope(array $data): void
    {
        if (($data['scope'] ?? null) === 'national') {
            if (!empty($data['state_id']) || !empty($data['district_id'])) {
                abort(422, 'National reports cannot have a state or district.');
            }
        }

        if (($data['scope'] ?? null) === 'state') {
            if (empty($data['state_id'])) {
                abort(422, 'Select a state for a state-level report.');
            }

            if (!empty($data['district_id'])) {
                abort(422, 'State reports cannot have a district.');
            }
        }

        if (($data['scope'] ?? null) === 'district') {
            if (empty($data['state_id']) || empty($data['district_id'])) {
                abort(422, 'Select both state and district.');
            }

            $districtBelongsToState = \App\Models\District::query()
                ->where('id', $data['district_id'])
                ->where('state_id', $data['state_id'])
                ->exists();

            if (!$districtBelongsToState) {
                abort(422, 'The selected district does not belong to the selected state.');
            }
        }
    }

    private function payload(
        Report $report,
        bool $details = false
    ): array {
        $data = [
            'id' => $report->id,
            'title' => $report->title,
            'description' => $report->description,
            'scope' => $report->scope,
            'status' => $report->status,
            'state_id' => $report->state_id,
            'district_id' => $report->district_id,
            'has_file' => filled($report->file_path),
            'download_url' => $report->status === 'published' && $report->file_path
                ? url('/api/reports/' . $report->id . '/download')
                : null,
            'published_at' => $report->published_at?->toISOString(),
            'created_at' => $report->created_at?->toISOString(),
            'updated_at' => $report->updated_at?->toISOString(),
        ];

        if ($details) {
            $data['methodology'] = $report->methodology;
            $data['data_sources'] = $report->data_sources;
        }

        return $data;
    }

    private function reportManagementAccessDenied(
        Request $request
    ): ?JsonResponse {
        if (!AdminPermissions::allows(
            $request->user()->role?->slug,
            AdminPermissions::REPORTS_MANAGE
        )) {
            return response()->json([
                'message' => 'Your admin role cannot manage reports.',
            ], 403);
        }

        return null;
    }

    private function canCreateOrPublish(Admin $admin): bool
    {
        return in_array(
            $admin->role?->slug,
            ['super-admin', 'national-administrator'],
            true
        );
    }
}
