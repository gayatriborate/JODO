<?php

namespace App\Http\Middleware;

use App\Models\Admin;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class RecordAdminActivity
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);
        $admin = $request->user();

        if (
            $admin instanceof Admin
            && $request->isMethod('GET') === false
            && $response->getStatusCode() < 400
        ) {
            DB::table('audit_logs')->insert([
                'user_id' => null,
                'admin_id' => $admin->id,
                'action' => strtoupper($request->method()).' '.$request->route()?->uri(),
                'entity_type' => 'admin_action',
                'entity_id' => null,
                'metadata' => json_encode([
                    'role_slug' => $admin->role?->slug,
                    'response_status' => $response->getStatusCode(),
                ]),
                'ip_address' => $request->ip(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        return $response;
    }
}
