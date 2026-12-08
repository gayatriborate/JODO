<?php

namespace App\Http\Controllers;

use App\Models\Admin;
use App\Models\Profile;
use App\Models\Role;
use App\Models\User;
use App\Support\AdminPermissions;
use App\Support\AdminScope;
use App\Support\NotificationDispatcher;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AdminUserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        if ($denied = $this->userManagementAccessDenied($request)) {
            return $denied;
        }

        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'role' => ['nullable', 'string', 'exists:roles,slug'],
            'status' => ['nullable', Rule::in(['active', 'inactive'])],
            'verified' => ['nullable', 'boolean'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $usersQuery = User::query()
            ->with(['role:id,name,slug', 'profile.state:id,name', 'profile.district:id,name']);

        /** @var Admin $admin */
        $admin = $request->user();
        $usersQuery = AdminScope::applyUsers($usersQuery, $admin);

        if (!empty($filters['search'])) {
            $search = trim($filters['search']);
            $usersQuery->where(function (Builder $query) use ($search) {
                $query->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('mobile', 'like', "%{$search}%");
            });
        }

        if (!empty($filters['role'])) {
            $usersQuery->whereHas('role', fn (Builder $query) =>
                $query->where('slug', $filters['role']));
        }

        if (!empty($filters['status'])) {
            $usersQuery->where('account_status', $filters['status']);
        }

        if (array_key_exists('verified', $filters) && $filters['verified'] !== null) {
            $verified = filter_var($filters['verified'], FILTER_VALIDATE_BOOLEAN);
            if ($verified) {
                $usersQuery->whereNotNull('admin_verified_at');
            } else {
                $usersQuery->whereNull('admin_verified_at');
            }
        }

        $paginator = $usersQuery
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($filters['per_page'] ?? 6, ['*'], 'page', $filters['page'] ?? 1);

        return response()->json([
            'data' => $paginator->getCollection()
                ->map(fn (User $user) => $this->userPayload($user)),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'summary' => [
                'total' => (clone $usersQuery)->count(),
                'active' => (clone $usersQuery)->where('account_status', 'active')->count(),
                'inactive' => (clone $usersQuery)->where('account_status', 'inactive')->count(),
            ],
            'roles' => Role::query()->orderBy('name')->get(['id', 'name', 'slug']),
        ]);
    }

    public function show(Request $request, User $user): JsonResponse
    {
        if ($denied = $this->userManagementAccessDenied($request)) {
            return $denied;
        }
        if (!AdminScope::canManageUser($request->user(), $user)) {
            return response()->json(['message' => 'You cannot access this user outside your assigned scope.'], 403);
        }

        $user->load(['role:id,name,slug', 'profile.state:id,name', 'profile.district:id,name']);

        return response()->json(['data' => $this->userPayload($user)]);
    }

    public function updateStatus(Request $request, User $user): JsonResponse
    {
        if ($denied = $this->userManagementAccessDenied($request)) {
            return $denied;
        }
        if (!AdminScope::canManageUser($request->user(), $user)) {
            return response()->json(['message' => 'You cannot access this user outside your assigned scope.'], 403);
        }

        $data = $request->validate([
            'status' => ['required', Rule::in(['active', 'inactive'])],
        ]);

        /** @var Admin $admin */
        $admin = $request->user();
        if (
            $data['status'] === 'inactive' &&
            strcasecmp($user->email, $admin->email) === 0
        ) {
            return response()->json([
                'message' => 'You cannot deactivate your own user account.',
            ], 403);
        }

        $user->account_status = $data['status'];
        $user->save();
        $user->load(['role:id,name,slug', 'profile.state:id,name', 'profile.district:id,name']);

        NotificationDispatcher::userAccountUpdated(
            $user,
            'Account Status Updated',
            sprintf('Your account status was updated to %s.', $data['status']),
            $request->user() instanceof Admin ? $request->user() : null
        );

        return response()->json([
            'message' => 'User status updated successfully.',
            'data' => $this->userPayload($user),
        ]);
    }

    public function updateVerification(Request $request, User $user): JsonResponse
    {
        if ($denied = $this->userManagementAccessDenied($request)) {
            return $denied;
        }
        if (!AdminScope::canManageUser($request->user(), $user)) {
            return response()->json(['message' => 'You cannot access this user outside your assigned scope.'], 403);
        }

        $data = $request->validate([
            'verified' => ['required', 'boolean'],
        ]);

        $verified = filter_var($data['verified'], FILTER_VALIDATE_BOOLEAN);
        if ($verified && $user->admin_verified_at === null) {
            $user->admin_verified_at = now();
        } elseif (!$verified) {
            $user->admin_verified_at = null;
        }
        $user->save();

        NotificationDispatcher::userAccountUpdated(
            $user,
            $verified ? 'Account Verified' : 'Account Verification Removed',
            $verified
                ? 'Your citizen account has been verified by an administrator.'
                : 'Administrator verification was removed from your account.',
            $request->user() instanceof Admin ? $request->user() : null
        );

        return response()->json([
            'message' => $verified
                ? 'User verified by an administrator.'
                : 'Administrator verification removed.',
            'data' => [
                'id' => $user->id,
                'admin_verified_at' => $user->admin_verified_at?->toISOString(),
                'email_verified_at' => $user->email_verified_at?->toISOString(),
                'mobile_verified_at' => $user->mobile_verified_at?->toISOString(),
            ],
        ]);
    }

    public function update(Request $request, User $user): JsonResponse
    {
        if ($denied = $this->userManagementAccessDenied($request)) {
            return $denied;
        }
        if (!AdminScope::canManageUser($request->user(), $user)) {
            return response()->json(['message' => 'You cannot access this user outside your assigned scope.'], 403);
        }

        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => [
                'sometimes',
                'required',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($user->id),
            ],
            'mobile' => [
                'sometimes',
                'required',
                'string',
                'regex:/^\d{10}$/',
                Rule::unique('users', 'mobile')->ignore($user->id),
            ],
            'city' => ['sometimes', 'nullable', 'string', 'max:255'],
            'profession' => ['sometimes', 'nullable', 'string', 'max:255'],
            'age_range' => ['sometimes', 'nullable', 'string', 'max:30'],
            'preferred_language' => ['sometimes', 'nullable', 'string', 'max:30'],
        ]);

        if ($data === []) {
            throw ValidationException::withMessages([
                'user' => ['At least one editable user field is required.'],
            ]);
        }

        $userFields = array_intersect_key($data, array_flip(['name', 'email', 'mobile']));
        $profileFields = array_intersect_key($data, array_flip([
            'city',
            'profession',
            'age_range',
            'preferred_language',
        ]));

        DB::transaction(function () use ($user, $userFields, $profileFields): void {
            if (isset($userFields['email'])) {
                $userFields['email'] = strtolower($userFields['email']);
                if ($userFields['email'] !== $user->email) {
                    $user->email_verified_at = null;
                }
            }

            $user->fill($userFields)->save();

            if ($profileFields !== []) {
                $profile = Profile::withTrashed()->firstOrNew(['user_id' => $user->id]);
                if ($profile->exists && $profile->trashed()) {
                    $profile->restore();
                }
                $profile->fill($profileFields)->save();
            }
        });

        $user->load(['role:id,name,slug', 'profile.state:id,name', 'profile.district:id,name']);

        NotificationDispatcher::userAccountUpdated(
            $user,
            'Account Details Updated',
            'Your account details were updated by an administrator.',
            $request->user() instanceof Admin ? $request->user() : null
        );

        return response()->json([
            'message' => 'User details updated successfully.',
            'data' => $this->userPayload($user),
        ]);
    }

    private function userPayload(User $user): array
{
    $user->loadMissing([
        'role',
        'profile.state',
        'profile.district',
        'communities',
    ]);

    return [
        'id' => $user->id,
        'name' => $user->name,
        'email' => $user->email,
        'mobile' => $user->mobile,
        'account_status' => $user->account_status,

        'email_verified_at' => $user->email_verified_at,
        'mobile_verified_at' => $user->mobile_verified_at,
        'admin_verified_at' => $user->admin_verified_at,
        'created_at' => $user->created_at,
        'updated_at' => $user->updated_at,

        'role' => $user->role ? [
            'id' => $user->role->id,
            'name' => $user->role->name,
            'slug' => $user->role->slug,
        ] : null,

        'profile' => $user->profile ? [
            'city' => $user->profile->city,
            'state_id' => $user->profile->state_id,
            'state' => $user->profile->state?->name,
            'district_id' => $user->profile->district_id,
            'district' => $user->profile->district?->name,
            'profession' => $user->profile->profession,
            'age_range' => $user->profile->age_range,
            'preferred_language' => $user->profile->preferred_language,
            'profile_photo' => $user->profile->profile_photo,
        ] : null,

        'communities' => $user->communities->map(fn ($community) => [
            'id' => $community->id,
            'name' => $community->name,
        ])->values(),

        'activity' => [
            'community_memberships' => $user->communityMemberships()->count(),
            'community_messages' => $user->communityMessages()->count(),
            'community_join_history' => $user->communityJoinHistory()->count(),
            'community_join_payments' => $user->communityJoinPayments()->count(),
            'event_registrations' => $user->eventRegistrations()->count(),
            'issues' => $user->issues()->count(),
        ],
    ];
}
    public function destroy(Request $request, User $user): JsonResponse
{
    if ($denied = $this->userManagementAccessDenied($request)) {
        return $denied;
    }
    if (!AdminScope::canManageUser($request->user(), $user)) {
        return response()->json([
            'message' => 'You cannot access this user outside your assigned scope.',
        ], 404);
    }

    // Do not allow deleting admin accounts.
    if ($user->role?->slug === 'admin') {
        return response()->json([
            'message' => 'Admin accounts cannot be deleted here.',
        ], 403);
    }

    // Revoke the user's active API tokens.
    $user->tokens()->delete();

    // Soft delete. Related history remains in the database.
    $user->delete();

    return response()->json([
        'message' => 'User deleted successfully.',
    ]);
}
    private function userManagementAccessDenied(Request $request): ?JsonResponse
    {
        if (! AdminPermissions::allows(
            $request->user()->role?->slug,
            AdminPermissions::USERS_MANAGE
        )) {
            return response()->json([
                'message' => 'Your admin role cannot manage users.',
            ], 403);
        }

        return null;
    }
}
