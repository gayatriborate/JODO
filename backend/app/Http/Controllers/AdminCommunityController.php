<?php

namespace App\Http\Controllers;

use App\Models\Community;
use App\Models\Admin;
use App\Models\CommunityMessage;
use App\Models\District;
use App\Support\AdminPermissions;
use App\Support\AdminScope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Throwable;

class AdminCommunityController extends Controller
{
    /**
     * List communities with filters, pagination and summary.
     */
    public function index(Request $request): JsonResponse
    {
        if ($denied = $this->communityManagementAccessDenied($request)) {
            return $denied;
        }

        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', Rule::in(['active', 'inactive'])],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $scopedCommunities = AdminScope::applyCommunities(
            Community::query(),
            $request->user()
        );

        $communitiesQuery = (clone $scopedCommunities)
            ->withCount(['memberships', 'coordinators']);

        if (!empty($filters['search'])) {
            $search = trim($filters['search']);

            $communitiesQuery->where(function (Builder $query) use ($search): void {
                $query->where('name', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%")
                    ->orWhere('category', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        if (!empty($filters['category'])) {
            $communitiesQuery->where('category', $filters['category']);
        }

        if (!empty($filters['status'])) {
            $communitiesQuery->where('status', $filters['status']);
        }

        $paginator = $communitiesQuery
            ->orderBy('name')
            ->orderBy('id')
            ->paginate(
                $filters['per_page'] ?? 6,
                ['*'],
                'page',
                $filters['page'] ?? 1
            );

        return response()->json([
            'data' => $paginator->getCollection()
                ->map(fn (Community $community): array =>
                    $this->communityPayload($community)
                ),

            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],

            'summary' => [
                'total' => (clone $scopedCommunities)->count(),
                'active' => (clone $scopedCommunities)
                    ->where('status', 'active')
                    ->count(),
                'inactive' => (clone $scopedCommunities)
                    ->where('status', 'inactive')
                    ->count(),
            ],

            'categories' => (clone $scopedCommunities)
                ->whereNotNull('category')
                ->where('category', '<>', '')
                ->distinct()
                ->orderBy('category')
                ->pluck('category'),
        ]);
    }

    /**
     * Show a single community.
     */
    public function show(Request $request, Community $community): JsonResponse
    {
        if ($denied = $this->communityManagementAccessDenied($request)) {
            return $denied;
        }

        if (!AdminScope::canManageCommunity($request->user(), $community)) {
            return response()->json([
                'message' => 'You cannot access this community outside your assigned scope.',
            ], 403);
        }

        $community->load([
            'coordinators.user:id,name,email',
        ])->loadCount([
            'memberships',
            'coordinators',
        ]);

        return response()->json([
            'community' => $this->communityPayload($community, true),
        ]);
    }

    /**
     * Create a new community.
     */
    public function store(Request $request): JsonResponse
    {
        if ($denied = $this->communityManagementAccessDenied($request)) {
            return $denied;
        }

        $creator = $request->user();

        if (!$creator instanceof Admin) {
            return response()->json([
                'message' => 'Admin authentication required.',
            ], 403);
        }

        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:255',
                Rule::unique('communities', 'name'),
            ],

            'description' => [
                'nullable',
                'string',
                'max:10000',
            ],

            'icon' => [
                'nullable',
                'string',
                'max:20',
            ],

            'category' => [
                'nullable',
                'string',
                'max:255',
            ],

            'featured' => [
                'sometimes',
                'boolean',
            ],

            'state_id' => [
                'nullable',
                'integer',
                'exists:states,id',
            ],

            'district_id' => [
                'nullable',
                'integer',
                'exists:districts,id',
            ],

            'image' => [
                'sometimes',
                'nullable',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:5120',
            ],
        ]);

        $roleSlug = $creator->role?->slug;

        // State Admin: only assigned state.
        if ($roleSlug === 'state-administrator') {
            if (!$creator->state_id) {
                return response()->json([
                    'message' => 'Your account has no assigned state.',
                ], 403);
            }

            if (
                !empty($validated['state_id']) &&
                (int) $validated['state_id'] !== (int) $creator->state_id
            ) {
                return response()->json([
                    'message' => 'You can create communities only in your assigned state.',
                ], 403);
            }

            $validated['state_id'] = $creator->state_id;
        }

        // District Admin: only assigned district.
        if ($roleSlug === 'district-administrator') {
            if (!$creator->district_id) {
                return response()->json([
                    'message' => 'Your account has no assigned district.',
                ], 403);
            }

            if (
                !empty($validated['district_id']) &&
                (int) $validated['district_id'] !== (int) $creator->district_id
            ) {
                return response()->json([
                    'message' => 'You can create communities only in your assigned district.',
                ], 403);
            }

            $district = District::findOrFail($creator->district_id);

            if (
                !empty($validated['state_id']) &&
                (int) $validated['state_id'] !== (int) $district->state_id
            ) {
                return response()->json([
                    'message' => 'The selected state does not match your assigned district.',
                ], 422);
            }

            $validated['district_id'] = $district->id;
            $validated['state_id'] = $district->state_id;
        }

        // Verify that the district belongs to the selected state.
        if (!empty($validated['district_id'])) {
            $district = District::findOrFail($validated['district_id']);

            if (
                !empty($validated['state_id']) &&
                (int) $district->state_id !== (int) $validated['state_id']
            ) {
                return response()->json([
                    'message' => 'The district does not belong to the selected state.',
                ], 422);
            }

            if (empty($validated['state_id'])) {
                $validated['state_id'] = $district->state_id;
            }
        }

        $imagePath = null;

        if ($request->hasFile('image')) {
            $imagePath = $request->file('image')->store(
                'communities',
                'public'
            );
        }

        try {
            $community = Community::create([
                'name' => $validated['name'],
                'slug' => $this->uniqueSlug($validated['name']),
                'description' => $validated['description'] ?? null,
                'icon' => $validated['icon'] ?? null,
                'category' => $validated['category'] ?? null,
                'featured' => $validated['featured'] ?? false,
                'status' => 'active',
                'state_id' => $validated['state_id'] ?? null,
                'district_id' => $validated['district_id'] ?? null,
                'image' => $imagePath,
            ]);
        } catch (Throwable $exception) {
            if ($imagePath) {
                Storage::disk('public')->delete($imagePath);
            }

            throw $exception;
        }

        $community->loadCount([
            'memberships',
            'coordinators',
        ]);

        return response()->json([
            'message' => 'Community created successfully.',
            'community' => $this->communityPayload($community, true),
        ], 201);
    }

    /**
     * Update an existing community.
     */
    public function update(Request $request, Community $community): JsonResponse
    {
        if ($denied = $this->communityManagementAccessDenied($request)) {
            return $denied;
        }

        if (!AdminScope::canManageCommunity($request->user(), $community)) {
            return response()->json([
                'message' => 'You cannot access this community outside your assigned scope.',
            ], 403);
        }

        $data = $request->validate([
            'name' => [
                'sometimes',
                'required',
                'string',
                'max:255',
                Rule::unique('communities', 'name')->ignore($community->id),
            ],

            'description' => [
                'sometimes',
                'nullable',
                'string',
                'max:10000',
            ],

            'icon' => [
                'sometimes',
                'nullable',
                'string',
                'max:20',
            ],

            'category' => [
                'sometimes',
                'nullable',
                'string',
                'max:255',
            ],

            'featured' => [
                'sometimes',
                'boolean',
            ],

            'state_id' => [
                'sometimes',
                'nullable',
                'integer',
                'exists:states,id',
            ],

            'district_id' => [
                'sometimes',
                'nullable',
                'integer',
                'exists:districts,id',
            ],

            'image' => [
                'sometimes',
                'nullable',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:5120',
            ],
        ]);

        if ($data === []) {
            throw ValidationException::withMessages([
                'community' => [
                    'At least one editable community field is required.',
                ],
            ]);
        }

        $geographicData = [
            'state_id' => array_key_exists('state_id', $data)
                ? $data['state_id']
                : $community->state_id,

            'district_id' => array_key_exists('district_id', $data)
                ? $data['district_id']
                : $community->district_id,
        ];

        $this->validateGeographicAssignment(
            $request->user(),
            $geographicData
        );

        $hasNewImage = $request->hasFile('image');
        $oldImagePath = $community->image;
        $newImagePath = null;

        unset($data['image']);

        if ($hasNewImage) {
            $newImagePath = $request->file('image')->store(
                'communities',
                'public'
            );

            $data['image'] = $newImagePath;
        }

        try {
            DB::transaction(function () use ($community, $data): void {
                $community->fill($data)->save();
            });
        } catch (Throwable $exception) {
            if ($newImagePath) {
                Storage::disk('public')->delete($newImagePath);
            }

            throw $exception;
        }

        if (
            $newImagePath &&
            $oldImagePath &&
            $oldImagePath !== $newImagePath
        ) {
            Storage::disk('public')->delete($oldImagePath);
        }

        $community->refresh();

        $community->loadCount([
            'memberships',
            'coordinators',
        ]);

        return response()->json([
            'message' => 'Community updated successfully.',
            'community' => $this->communityPayload($community),
        ]);
    }

    /**
     * Activate or deactivate a community.
     */
    public function updateStatus(
        Request $request,
        Community $community
    ): JsonResponse {
        if ($denied = $this->communityManagementAccessDenied($request)) {
            return $denied;
        }

        if (!AdminScope::canManageCommunity($request->user(), $community)) {
            return response()->json([
                'message' => 'You cannot access this community outside your assigned scope.',
            ], 403);
        }

        $data = $request->validate([
            'status' => [
                'required',
                Rule::in(['active', 'inactive']),
            ],
        ]);

        $community->status = $data['status'];
        $community->save();

        $community->loadCount([
            'memberships',
            'coordinators',
        ]);

        return response()->json([
            'message' => 'Community status updated successfully.',
            'community' => $this->communityPayload($community),
        ]);
    }

    /**
     * Format community response.
     */
    private function communityPayload(
        Community $community,
        bool $includeCoordinators = false
    ): array {
        $payload = [
            'id' => $community->id,
            'name' => $community->name,
            'slug' => $community->slug,
            'description' => $community->description,
            'icon' => $community->icon,
            'image' => $community->image,

            'image_url' => $community->image
                ? Storage::disk('public')->url($community->image)
                : null,

            'category' => $community->category,
            'featured' => $community->featured,
            'status' => $community->status,
            'state_id' => $community->state_id,
            'district_id' => $community->district_id,

            'members_count' => (int) ($community->memberships_count ?? 0),
            'coordinators_count' => (int) ($community->coordinators_count ?? 0),

            'created_at' => $community->created_at?->toISOString(),
            'updated_at' => $community->updated_at?->toISOString(),
        ];

        if ($includeCoordinators) {
            $payload['coordinators'] = $community->coordinators
                ->map(fn ($coordinator): array => [
                    'id' => $coordinator->id,
                    'user_id' => $coordinator->user?->id,
                    'name' => $coordinator->user?->name,
                    'email' => $coordinator->user?->email,
                    'is_active' => (bool) $coordinator->is_active,
                ])
                ->values();
        }

        return $payload;
    }

    /**
     * Validate geographic assignment for admin.
     */
    private function validateGeographicAssignment(
        $admin,
        array $data
    ): void {
        $stateId = $data['state_id'] ?? null;
        $districtId = $data['district_id'] ?? null;

        if ($districtId) {
            $district = District::findOrFail($districtId);

            if (
                $stateId &&
                (int) $district->state_id !== (int) $stateId
            ) {
                throw ValidationException::withMessages([
                    'district_id' => [
                        'The district does not belong to the selected state.',
                    ],
                ]);
            }
        }

        if (
            $admin instanceof Admin &&
            $admin->role?->slug === 'state-administrator'
        ) {
            if (
                !$admin->state_id ||
                (int) $stateId !== (int) $admin->state_id
            ) {
                throw ValidationException::withMessages([
                    'state_id' => [
                        'The community must belong to your assigned state.',
                    ],
                ]);
            }
        }

        if (
            $admin instanceof Admin &&
            $admin->role?->slug === 'district-administrator'
        ) {
            if (
                !$admin->district_id ||
                (int) $districtId !== (int) $admin->district_id
            ) {
                throw ValidationException::withMessages([
                    'district_id' => [
                        'The community must belong to your assigned district.',
                    ],
                ]);
            }

            $assignedDistrict = District::findOrFail($admin->district_id);

            if (
                $stateId &&
                (int) $assignedDistrict->state_id !== (int) $stateId
            ) {
                throw ValidationException::withMessages([
                    'state_id' => [
                        'The community must belong to the state of your assigned district.',
                    ],
                ]);
            }
        }
    }

    /**
     * Generate a unique slug.
     */
    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name);

        $base = trim(
            Str::limit(
                $base !== '' ? $base : 'community',
                240,
                ''
            ),
            '-'
        );

        $slug = $base;
        $suffix = 2;

        while (DB::table('communities')->where('slug', $slug)->exists()) {
            $suffixText = "-{$suffix}";

            $slug = trim(
                Str::limit(
                    $base,
                    255 - strlen($suffixText),
                    ''
                ),
                '-'
            ) . $suffixText;

            $suffix++;
        }

        return $slug;
    }

    /**
     * Hide a community message.
     */
    public function hideMessage(
        Request $request,
        Community $community,
        CommunityMessage $message
    ): JsonResponse {
        $admin = $request->user();

        if (!$admin instanceof Admin) {
            return response()->json([
                'message' => 'Admin authentication required.',
            ], 403);
        }

        if (!AdminScope::canManageCommunity($admin, $community)) {
            return response()->json([
                'message' => 'This community is outside your assigned scope.',
            ], 403);
        }

        if ((int) $message->community_id !== (int) $community->id) {
            return response()->json([
                'message' => 'This message does not belong to the community.',
            ], 404);
        }

        $role = $admin->role?->slug;

        $allowed = AdminPermissions::allows(
            $role,
            AdminPermissions::CHAT_MODERATE
        );

        if (!$allowed) {
            return response()->json([
                'message' => 'Your role cannot moderate community messages.',
            ], 403);
        }

        $data = $request->validate([
            'reason' => ['nullable', 'string', 'max:1000'],
        ]);

        $message->update([
            'is_hidden' => true,
            'moderation_reason' => $data['reason'] ?? null,
            'hidden_by_admin_id' => $admin->id,
            'hidden_at' => now(),
        ]);

        return response()->json([
            'message' => 'Community message hidden successfully.',
            'data' => $message->fresh(),
        ]);
    }

    /**
     * Check community management permission.
     */
    private function communityManagementAccessDenied(
        Request $request
    ): ?JsonResponse {
        $admin = $request->user();

        if (
            !$admin instanceof Admin ||
            !AdminPermissions::allows(
                $admin->role?->slug,
                AdminPermissions::COMMUNITIES_MANAGE
            )
        ) {
            return response()->json([
                'message' => 'Your admin role cannot manage communities.',
            ], 403);
        }

        return null;
    }
}
