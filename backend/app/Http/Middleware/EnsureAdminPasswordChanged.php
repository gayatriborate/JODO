<?php

namespace App\Http\Middleware;

use App\Models\Admin;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAdminPasswordChanged
{
    public function handle(Request $request, Closure $next): Response
    {
        $admin = $request->user();

        if (
            $admin instanceof Admin &&
            $admin->must_change_password
        ) {
            return response()->json([
                'message' => 'You must change your temporary password before continuing.',
                'must_change_password' => true,
            ], 428);
        }

        return $next($request);
    }
}
