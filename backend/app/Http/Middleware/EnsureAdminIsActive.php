<?php

namespace App\Http\Middleware;

use App\Models\Admin;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAdminIsActive
{
    public function handle(Request $request, Closure $next): Response
    {
        $admin = $request->user();

        if (!$admin instanceof Admin) {
            return response()->json(['message' => 'Admin authentication required.'], 403);
        }

        if ($admin->status !== 'active') {
            $admin->currentAccessToken()?->delete();

            return response()->json(['message' => 'Your admin account is inactive.'], 403);
        }

        return $next($request);
    }
}
