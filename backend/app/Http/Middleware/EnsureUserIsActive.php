<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserIsActive
{
    public function handle(Request $request, Closure $next): Response
    {
        $principal = $request->user();

        if (! $principal instanceof User || $principal->account_status !== 'active') {
            return response()->json(['message' => 'This account cannot access user services.'], 403);
        }

        return $next($request);
    }
}
