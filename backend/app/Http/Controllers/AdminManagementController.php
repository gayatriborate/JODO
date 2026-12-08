<?php

namespace App\Http\Controllers;

use App\Models\Admin;
use App\Models\Role;
use App\Support\AdminPermissions;
use App\Support\AdminScope;
use App\Support\AdminRoleHierarchy;
use App\Support\NotificationDispatcher;
use App\Models\State;
use App\Models\District;
use App\Models\Community;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminManagementController extends Controller
{
    /**
     * List admins visible to the logged-in admin.
     */
    public function index(Request $request)
    {
        $currentAdmin = $request->user();

        if (! $currentAdmin instanceof Admin) {
            return response()->json([
                'message' => 'Admin authentication required.',
            ], 403);
        }

        $query = Admin::with([
            'role:id,name,slug',
            'state:id,name',
            'district:id,name,state_id',
            'district.state:id,name',
            'community:id,name,state_id,district_id',
            'community.state:id,name',
            'community.district:id,name,state_id',
            'community.district.state:id,name',
            'creator:id,name',
        ])
            ->whereKeyNot($currentAdmin->id)
            ->latest();

        // Geographic visibility
        switch ($currentAdmin->role?->slug) {
            case 'state-administrator':
                if (! $currentAdmin->state_id) {
                    return response()->json([
                        'data' => [],
                        'message' => 'No state assigned to this admin.',
                    ]);
                }

                $query->where('state_id', $currentAdmin->state_id);
                break;

            case 'district-administrator':
                if (! $currentAdmin->district_id) {
                    return response()->json([
                        'data' => [],
                        'message' => 'No district assigned to this admin.',
                    ]);
                }

                $query->where('district_id', $currentAdmin->district_id);
                break;

            case 'community-coordinator':
                if (! $currentAdmin->community_id) {
                    return response()->json([
                        'data' => [],
                        'message' => 'No community assigned to this admin.',
                    ]);
                }

                $query->where('community_id', $currentAdmin->community_id);
                break;
        }

        if ($request->filled('role_id')) {
            $query->where('role_id', $request->integer('role_id'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }
        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('username', 'like', "%{$search}%");
            });
        }
        if ($currentAdmin->role?->slug !== 'super-admin') {
            $query->whereHas('role', fn ($q) => $q->where('slug', '!=', 'super-admin'));
        }

        $paginator = $query->paginate(20);
        $paginator->getCollection()->transform(function (Admin $record): Admin {
            $record->setAttribute('assigned_scope', AdminScope::describe($record));
            return $record;
        });

        return response()->json([
            ...$paginator->toArray(),
            'roles' => Role::query()
                ->whereIn('slug', AdminRoleHierarchy::creatableRoles($currentAdmin->role?->slug))
                ->orderBy('id')
                ->get(['id', 'name', 'slug']),
        ]);
    }

    /**
     * Create a new admin with a temporary password.
     */
    
    
public function store(Request $request)
{
    $creator = $request->user();

    if (! $creator instanceof Admin) {
        return response()->json([
            'message' => 'Admin authentication required.',
        ], 403);
    }

    if (! AdminPermissions::allows(
        $creator->role?->slug,
        AdminPermissions::ADMINS_MANAGE
    )) {
        return response()->json([
            'message' => 'You are not allowed to create admin accounts.',
        ], 403);
    }

    $validated = $request->validate([
        'name' => ['required', 'string', 'max:255'],
        'email' => ['required', 'email', 'max:255', 'unique:admins,email'],
        'username' => ['required', 'string', 'max:100', 'unique:admins,username'],
        'password' => ['sometimes', 'required', 'string', 'min:8', 'confirmed'],
        'password_confirmation' => ['sometimes', 'required_with:password', 'string'],
        'role_id' => ['required', 'integer', 'exists:roles,id'],
        'state_id' => ['nullable', 'integer', 'exists:states,id'],
        'district_id' => ['nullable', 'integer', 'exists:districts,id'],
        'community_id' => ['nullable', 'integer', 'exists:communities,id'],
    ]);

    $role = Role::findOrFail($validated['role_id']);
    $roleSlug = $role->slug;

    if (in_array($roleSlug, ['registered-citizen', 'super-admin'], true)) {
        return response()->json([
            'message' => 'This role cannot be assigned through admin management.',
        ], 422);
    }

    if (! AdminRoleHierarchy::canCreate($creator->role?->slug, $roleSlug)) {
        return response()->json([
            'message' => 'Your role cannot create an account with this admin role.',
        ], 403);
    }

   

if ($creator->role?->slug === 'district-administrator') {

    if (empty($creator->district_id)) {
        return response()->json([
            'message' => 'Your account does not have a valid assigned district.',
        ], 403);
    }

    $creatorDistrict = District::find($creator->district_id);

    if (!$creatorDistrict) {
        return response()->json([
            'message' => 'Your assigned district was not found.',
        ], 403);
    }

    // Always enforce the logged-in admin's assigned district.
    // Ignore any different district_id submitted by the frontend.
    $validated['district_id'] = $creatorDistrict->id;
    $validated['state_id'] = $creatorDistrict->state_id;
}


    if ($roleSlug === 'state-administrator' && empty($validated['state_id'])) {
        return response()->json([
            'message' => 'State is required for a State Administrator.',
        ], 422);
    }

    if ($roleSlug === 'district-administrator' && empty($validated['district_id'])) {
        return response()->json([
            'message' => 'District is required for a District Administrator.',
        ], 422);
    }

    if ($roleSlug === 'community-coordinator' && empty($validated['community_id'])) {
        return response()->json([
            'message' => 'Community is required for a Community Coordinator.',
        ], 422);
    }

    if (!empty($validated['district_id'])) {
        $district = District::find($validated['district_id']);

        if (!$district) {
            return response()->json(['message' => 'District not found.'], 422);
        }

        if (
            !empty($validated['state_id']) &&
            (int) $district->state_id !== (int) $validated['state_id']
        ) {
            return response()->json([
                'message' => 'The district does not belong to the selected state.',
            ], 422);
        }
    }

    if (!empty($validated['community_id'])) {
        $community = Community::find($validated['community_id']);

        if (!$community) {
            return response()->json(['message' => 'Community not found.'], 422);
        }

        if (
            $roleSlug === 'community-coordinator' &&
            in_array($creator->role?->slug, ['state-administrator', 'district-administrator'], true) &&
            ! AdminScope::canManageCommunity($creator, $community)
        ) {
            return response()->json([
                'message' => 'You can assign coordinators only to communities within your scope.',
            ], 403);
        }
    }

    $temporaryPassword = null;

    if (isset($validated['password'])) {
        $password = $validated['password'];
        $mustChangePassword = false;
        $passwordChangedAt = now();
    } else {
        $temporaryPassword = Str::random(12);
        $password = $temporaryPassword;
        $mustChangePassword = true;
        $passwordChangedAt = null;
    }

    $admin = Admin::create([
        'name' => $validated['name'],
        'email' => $validated['email'],
        'username' => strtolower(trim($validated['username'])),
        'password' => $password,
        'role_id' => $role->id,
        'state_id' => $validated['state_id'] ?? null,
        'district_id' => $validated['district_id'] ?? null,
        'community_id' => $validated['community_id'] ?? null,
        'status' => 'active',
        'must_change_password' => $mustChangePassword,
        'password_changed_at' => $passwordChangedAt,
        'created_by_admin_id' => $creator->id,
    ]);

    NotificationDispatcher::adminChanged($admin, 'created', $creator);

    $admin->setAttribute('assigned_scope', AdminScope::describe($admin));

    $response = [
        'message' => 'Admin account created successfully.',
        'admin' => $admin,
    ];

    if ($temporaryPassword !== null) {
        $response['temporary_password'] = $temporaryPassword;
    }

    return response()->json($response, 201);
}


    public function show(Request $request, Admin $admin)
    {
        $currentAdmin = $request->user();
        if (!$currentAdmin instanceof Admin) {
            return response()->json(['message' => 'Admin authentication required.'], 403);
        }

        if ((int) $currentAdmin->id === (int) $admin->id) {
            return response()->json([
                'message' => 'You cannot manage your own administrator account through this endpoint.',
            ], 403);
        }

        $denied = $this->canViewOrManage($currentAdmin, $admin);
        if ($denied) {
            return $denied;
        }

        $admin->setAttribute('assigned_scope', AdminScope::describe($admin));
        $admin->load('creator:id,name');

        return response()->json([
            'admin' => $admin,
        ]);
    }

    public function update(Request $request, Admin $admin)
    {
        $currentAdmin = $request->user();
        if (!$currentAdmin instanceof Admin) {
            return response()->json(['message' => 'Admin authentication required.'], 403);
        }

        if ((int) $currentAdmin->id === (int) $admin->id) {
            return response()->json([
                'message' => 'You cannot edit your own administrator account here.',
            ], 403);
        }

        $denied = $this->canViewOrManage($currentAdmin, $admin);
        if ($denied) {
            return $denied;
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => ['sometimes', 'required', 'email', 'max:255', Rule::unique('admins', 'email')->ignore($admin->id)],
            'username' => ['sometimes', 'required', 'string', 'max:100', Rule::unique('admins', 'username')->ignore($admin->id)],
            'role_id' => ['sometimes', 'required', 'integer', 'exists:roles,id'],
            'state_id' => ['sometimes', 'nullable', 'integer', 'exists:states,id'],
            'district_id' => ['sometimes', 'nullable', 'integer', 'exists:districts,id'],
            'community_id' => ['sometimes', 'nullable', 'integer', 'exists:communities,id'],
        ]);

        $roleSlug = $admin->role?->slug;
        if (array_key_exists('role_id', $validated)) {
            $newRole = Role::findOrFail($validated['role_id']);
            $roleSlug = $newRole->slug;

            if (in_array($roleSlug, ['registered-citizen', 'super-admin'], true)) {
                return response()->json([
                    'message' => 'This role cannot be assigned through admin management.',
                ], 422);
            }
            if (! AdminRoleHierarchy::canCreate($currentAdmin->role?->slug, $roleSlug)) {
                return response()->json([
                    'message' => 'Your role cannot assign this administrator role.',
                ], 403);
            }
        }
        $stateId = array_key_exists('state_id', $validated)
            ? $validated['state_id']
            : $admin->state_id;
        $districtId = array_key_exists('district_id', $validated)
            ? $validated['district_id']
            : $admin->district_id;
        $communityId = array_key_exists('community_id', $validated)
            ? $validated['community_id']
            : $admin->community_id;

        if (
            $currentAdmin->role?->slug === 'state-administrator' &&
            (int) $stateId !== (int) $currentAdmin->state_id
        ) {
            return response()->json(['message' => 'You can assign admins only within your state.'], 403);
        }
        if (
            $currentAdmin->role?->slug === 'district-administrator' &&
            (int) $districtId !== (int) $currentAdmin->district_id
        ) {
            return response()->json(['message' => 'You can assign admins only within your district.'], 403);
        }

        if ($roleSlug === 'state-administrator' && empty($stateId)) {
            return response()->json(['message' => 'State is required for a State Administrator.'], 422);
        }
        if ($roleSlug === 'district-administrator') {
            if (empty($districtId)) {
                return response()->json(['message' => 'District is required for a District Administrator.'], 422);
            }
            $district = District::findOrFail($districtId);
            if ($stateId && (int) $district->state_id !== (int) $stateId) {
                return response()->json(['message' => 'The district does not belong to the selected state.'], 422);
            }
        }
        if ($roleSlug === 'community-coordinator') {
            if (empty($communityId)) {
                return response()->json(['message' => 'Community is required for a Community Coordinator.'], 422);
            }
            if (
                in_array($currentAdmin->role?->slug, ['state-administrator', 'district-administrator'], true) &&
                ! AdminScope::canManageCommunity($currentAdmin, Community::findOrFail($communityId))
            ) {
                return response()->json([
                    'message' => 'You can assign coordinators only to communities within your scope.',
                ], 403);
            }
        }

        $admin->fill($validated)->save();

        $freshAdmin = $admin->fresh();
        $freshAdmin->setAttribute('assigned_scope', AdminScope::describe($freshAdmin));

        NotificationDispatcher::adminChanged($freshAdmin, 'updated', $currentAdmin);

        return response()->json([
            'message' => 'Admin details updated successfully.',
            'admin' => $freshAdmin,
        ]);
    }

    /**
     * Activate or deactivate an admin account.
     */
    public function updateStatus(Request $request, Admin $admin)
    {
        $currentAdmin = $request->user();

        if (! $currentAdmin instanceof Admin) {
            return response()->json([
                'message' => 'Admin authentication required.',
            ], 403);
        }

        $validated = $request->validate([
            'status' => [
                'required',
                Rule::in(['active', 'inactive']),
            ],
        ]);

        if ($currentAdmin->id === $admin->id) {
            return response()->json([
                'message' => 'You cannot change your own admin status.',
            ], 422);
        }

        // Enforce geographic visibility.
        if (
            $currentAdmin->role?->slug === 'state-administrator' &&
            (int) $admin->state_id !== (int) $currentAdmin->state_id
        ) {
            return response()->json([
                'message' => 'This admin is outside your state.',
            ], 403);
        }

        if (
            $currentAdmin->role?->slug === 'district-administrator' &&
            (int) $admin->district_id !== (int) $currentAdmin->district_id
        ) {
            return response()->json([
                'message' => 'This admin is outside your district.',
            ], 403);
        }

        if (
            $currentAdmin->role?->slug === 'community-coordinator' &&
            (int) $admin->community_id !== (int) $currentAdmin->community_id
        ) {
            return response()->json([
                'message' => 'This admin is outside your community.',
            ], 403);
        }

        // Do not deactivate the last active Super Admin.
        if (
            $validated['status'] === 'inactive' &&
            $admin->role?->slug === 'super-admin'
        ) {
            $activeSuperAdmins = Admin::whereHas('role', function ($query) {
                $query->where('slug', 'super-admin');
            })->where('status', 'active')->count();

            if ($activeSuperAdmins <= 1) {
                return response()->json([
                    'message' => 'The last active Super Admin cannot be deactivated.',
                ], 422);
            }
        }

        $admin->update([
            'status' => $validated['status'],
        ]);

        // Revoke existing sessions when account is deactivated.
        if ($validated['status'] === 'inactive') {
            $admin->tokens()->delete();
        }

        NotificationDispatcher::adminChanged(
            $admin->fresh(),
            $validated['status'] === 'active' ? 'activated' : 'deactivated',
            $currentAdmin
        );

        $freshAdmin = $admin->fresh();
        $freshAdmin->setAttribute('assigned_scope', AdminScope::describe($freshAdmin));

        return response()->json([
            'message' => 'Admin status updated successfully.',
            'admin' => $freshAdmin,
        ]);
    }

    /**
     * Safely delete an authorized administrator account while preserving audit logs and related records.
     */
    public function destroy(Request $request, Admin $admin)
    {
        $currentAdmin = $request->user();

        if (! $currentAdmin instanceof Admin) {
            return response()->json([
                'message' => 'Admin authentication required.',
            ], 403);
        }

        if ((int) $currentAdmin->id === (int) $admin->id) {
            return response()->json([
                'message' => 'You cannot delete your own administrator account.',
            ], 422);
        }

        $admin->loadMissing('role:id,name,slug');

        if ($admin->role?->slug === 'super-admin') {
            return response()->json([
                'message' => 'The primary Super Admin account cannot be deleted.',
            ], 403);
        }

        $denied = $this->canViewOrManage($currentAdmin, $admin);
        if ($denied) {
            return $denied;
        }

        if (! AdminRoleHierarchy::canCreate($currentAdmin->role?->slug, (string) $admin->role?->slug)) {
            return response()->json([
                'message' => 'Your role cannot delete an account with this administrator role.',
            ], 403);
        }

        $deletedSnapshot = clone $admin;

        DB::transaction(function () use ($admin): void {
            $admin->tokens()->delete();
            $admin->notifications()->delete();

            // Preserve historical audit logs and platform content owned/reviewed by this admin.
            DB::table('audit_logs')->where('admin_id', $admin->id)->update(['admin_id' => null]);
            Admin::where('created_by_admin_id', $admin->id)->update(['created_by_admin_id' => null]);
            DB::table('events')->where('created_by_admin_id', $admin->id)->update(['created_by_admin_id' => null]);
            DB::table('articles')->where('reviewed_by_admin_id', $admin->id)->update(['reviewed_by_admin_id' => null]);
            DB::table('community_join_payments')->where('reviewed_by_admin_id', $admin->id)->update(['reviewed_by_admin_id' => null]);
            DB::table('community_payment_settings')->where('updated_by_admin_id', $admin->id)->update(['updated_by_admin_id' => null]);
            DB::table('system_settings')->where('updated_by_admin_id', $admin->id)->update(['updated_by_admin_id' => null]);
            DB::table('website_pages')->where('updated_by_admin_id', $admin->id)->update(['updated_by_admin_id' => null]);

            $admin->delete();
        });

        NotificationDispatcher::adminChanged($deletedSnapshot, 'deleted', $currentAdmin);

        return response()->json([
            'message' => 'Administrator deleted successfully.',
        ]);
    }

    private function canViewOrManage(Admin $currentAdmin, Admin $targetAdmin)
    {
        if (!AdminPermissions::allows($currentAdmin->role?->slug, AdminPermissions::ADMINS_MANAGE)) {
            return response()->json(['message' => 'You are not allowed to manage admin accounts.'], 403);
        }
        if ($targetAdmin->role?->slug === 'super-admin' && $currentAdmin->role?->slug !== 'super-admin') {
            return response()->json(['message' => 'This admin is outside your scope.'], 403);
        }

        return match ($currentAdmin->role?->slug) {
            'state-administrator' => (int) $targetAdmin->state_id === (int) $currentAdmin->state_id
                ? null
                : response()->json(['message' => 'This admin is outside your state.'], 403),
            'district-administrator' => (int) $targetAdmin->district_id === (int) $currentAdmin->district_id
                ? null
                : response()->json(['message' => 'This admin is outside your district.'], 403),
            'community-coordinator' => (int) $targetAdmin->community_id === (int) $currentAdmin->community_id
                ? null
                : response()->json(['message' => 'This admin is outside your community.'], 403),
            default => null,
        };
    }

    /**
     * Change the logged-in admin's temporary/current password.
     */
    public function changePassword(Request $request)
    {
        $admin = $request->user();

        if (! $admin instanceof Admin) {
            return response()->json([
                'message' => 'Admin authentication required.',
            ], 403);
        }

        $validated = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => [
                'required',
                'string',
                'min:8',
                'confirmed',
                'different:current_password',
            ],
        ]);

        if (! Hash::check(
            $validated['current_password'],
            $admin->password
        )) {
            return response()->json([
                'message' => 'Current password is incorrect.',
            ], 422);
        }

        $admin->password = $validated['password'];
        $admin->must_change_password = false;
        $admin->password_changed_at = now();
        $admin->save();

        return response()->json([
            'message' => 'Password changed successfully. You can now access the admin dashboard.',
            'must_change_password' => false,
        ]);
    }
}