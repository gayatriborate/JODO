<?php

namespace App\Http\Middleware;

use App\Models\Admin;
use App\Support\AdminPermissions;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAdminHasPermission
{
    public function handle(Request $request, Closure $next, string $permission): Response
    {
        $admin = $request->user();
        if (! $admin instanceof Admin) {
            return response()->json(['message' => 'Admin authentication required.'], 403);
        }

        if (! AdminPermissions::allows($admin->role?->slug, $permission)) {
            return response()->json([
                'message' => 'Your admin role is not permitted to access this resource.',
            ], 403);
        }

        return $next($request);
    }
}
