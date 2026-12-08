<?php

use Illuminate\Foundation\Application;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\PostTooLargeException;

use App\Http\Middleware\EnsureAdminIsActive;
use App\Http\Middleware\EnsureAdminHasPermission;
use App\Http\Middleware\EnsureAdminPasswordChanged;
use App\Http\Middleware\EnsureUserIsActive;
use App\Http\Middleware\EnsureMaintenanceMode;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->append(EnsureMaintenanceMode::class);

        $middleware->alias([
            'admin.active' => EnsureAdminIsActive::class,
            'admin.permission' => EnsureAdminHasPermission::class,
            'admin.password.changed' => EnsureAdminPasswordChanged::class,
            'user.active' => EnsureUserIsActive::class,
        ]);

        // API guests should receive JSON instead of web redirects.
        $middleware->redirectGuestsTo(function ($request) {

            if ($request->is('api/*')) {
                return null;
            }

            return route('login');
        });
    })
    ->withExceptions(function (Exceptions $exceptions) {

        $exceptions->render(function (
            AuthenticationException $e,
            $request
        ) {
            if ($request->is('api/*')) {
                return response()->json([
                    'message' => 'Unauthenticated.',
                ], 401);
            }
        });

        $exceptions->render(function (
            PostTooLargeException $e,
            $request
        ) {
            if ($request->is('api/*')) {
                $message = str_contains($request->path(), 'announcements')
                    ? 'Image size exceeds 5 MB. Please upload a smaller image.'
                    : 'Uploaded file is too large. Please upload a smaller file.';

                return response()->json([
                    'message' => $message,
                    'errors' => [
                        'image' => [$message],
                    ],
                ], 413);
            }
        });

        $exceptions->shouldRenderJsonWhen(
            fn ($request, $e) =>
                $request->is('api/*') ||
                $request->expectsJson()
        );
    })
    ->create();
