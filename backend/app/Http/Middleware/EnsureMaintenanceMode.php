<?php

namespace App\Http\Middleware;

use App\Models\Admin;
use App\Models\SystemSetting;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Illuminate\Support\Facades\Schema;

class EnsureMaintenanceMode
{
    public function handle(Request $request, Closure $next): Response
    {
        $path = $request->path();
        $allowed =
            str_starts_with($path, 'api/admin') ||
            str_starts_with($path, 'api/login') ||
            str_starts_with($path, 'api/register') ||
            str_starts_with($path, 'api/forgot-password') ||
            str_starts_with($path, 'api/reset-password') ||
            str_starts_with($path, 'api/maintenance-status');

        if ($allowed) {
            return $next($request);
        }

        $admin = $request->user();
        if ($admin instanceof Admin) {
            return $next($request);
        }

        if (! Schema::hasTable('system_settings')) {
            return $next($request);
        }

        $settings = SystemSetting::first();
        if ($settings?->maintenance_mode) {
            return response()->json([
                'message' => 'JODO is temporarily under maintenance.',
                'maintenance_mode' => true,
            ], 503);
        }

        return $next($request);
    }
}
