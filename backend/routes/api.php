<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Password;

use App\Http\Controllers\AuthController;
use App\Http\Controllers\AdminDashboardController;
use App\Http\Controllers\AdminUserController;
use App\Http\Controllers\AdminCommunityController;
use App\Http\Controllers\AdminContentController;
use App\Http\Controllers\AdminEventController;
use App\Http\Controllers\AdminIssueController;
use App\Http\Controllers\AdminReportController;
use App\Http\Controllers\AdminManagementController;
use App\Http\Controllers\CommunityController;
use App\Http\Controllers\PublicContentController;
use App\Http\Controllers\UserAccountController;
use App\Http\Controllers\UserEventController;
use App\Http\Controllers\UserEventProposalController;
use App\Http\Controllers\AdminEventProposalController;
use App\Http\Controllers\UserIssueController;
use App\Http\Controllers\CommunityPaymentController;
use App\Http\Controllers\AnnouncementController;
use App\Http\Controllers\SystemSettingController;
use App\Http\Controllers\AdminAnalyticsController;
use App\Http\Controllers\UserIdeaController;
use App\Http\Controllers\WebsitePageController;
use App\Http\Controllers\OperationalReportController;
use App\Http\Controllers\AdminNotificationController;
use App\Http\Controllers\ContactController;


// --------------------------------------------------
// Authentication Routes
// --------------------------------------------------

Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);

Route::post('/register/send-otp', [AuthController::class, 'sendRegistrationOtp'])
    ->middleware('throttle:5,1');

Route::post('/register/verify-otp', [AuthController::class, 'verifyRegistrationOtp'])
    ->middleware('throttle:10,1');

Route::post('/login/send-otp', [AuthController::class, 'sendLoginOtp'])
    ->middleware('throttle:5,1');

Route::post('/login/verify-otp', [AuthController::class, 'verifyLoginOtp'])
    ->middleware('throttle:10,1');

Route::post('/admin/login', [AuthController::class, 'adminLogin'])
    ->middleware('throttle:5,1');

Route::get('/maintenance-status', function () {
    $settings = \App\Models\SystemSetting::first();

    return response()->json([
        'maintenance_mode' => (bool) ($settings?->maintenance_mode ?? false),
    ]);
});

Route::get('/site-branding', [SystemSettingController::class, 'publicBranding']);


// --------------------------------------------------
// Admin Temporary Password Change
// --------------------------------------------------

Route::middleware(['auth:sanctum', 'admin.active'])
    ->post(
        '/admin/change-password',
        [AdminManagementController::class, 'changePassword']
    );

Route::middleware(['auth:sanctum', 'admin.active', 'admin.permission:admin.profile'])
    ->get('/admin/me', [AuthController::class, 'adminMe']);


// --------------------------------------------------
// Password Reset Routes
// --------------------------------------------------

Route::post('/forgot-password', function (Request $request) {

    $request->validate([
        'email' => ['required', 'email'],
    ]);

    $status = Password::sendResetLink([
        'email' => $request->email,
    ]);

    return $status === Password::RESET_LINK_SENT
        ? response()->json(['message' => 'Password reset link sent.'])
        : response()->json(['message' => 'Unable to send password reset link.'], 422);
});


Route::post('/reset-password', function (Request $request) {

    $data = $request->validate([
        'email' => ['required', 'email'],
        'token' => ['required', 'string'],
        'password' => ['required', 'string', 'min:8', 'confirmed'],
    ]);

    $status = Password::reset($data, function ($user, $password) {

        $user->forceFill([
            'password' => \Illuminate\Support\Facades\Hash::make($password),
        ])->setRememberToken(\Illuminate\Support\Str::random(60));

        $user->save();
    });

    return $status === Password::PASSWORD_RESET
        ? response()->json(['message' => 'Password reset successful.'])
        : response()->json(['message' => 'Unable to reset password.'], 422);
});


// --------------------------------------------------
// Public APIs
// --------------------------------------------------

// Communities
Route::get('/communities', [CommunityController::class, 'index']);
Route::get('/communities/{community}', [CommunityController::class, 'show']);

// Events
Route::get('/events', [UserEventController::class, 'index']);
Route::get('/events/{event}', [UserEventController::class, 'show']);

// Issues
Route::get('/issues', [UserIssueController::class, 'index']);
Route::get('/issues/{issue}', [UserIssueController::class, 'show']);

// Content
Route::get('/content', [PublicContentController::class, 'articles']);
Route::get('/content/{article}', [PublicContentController::class, 'article']);

// Website Reports
Route::get('/reports', [PublicContentController::class, 'reports']);

Route::get(
    '/reports/{report}/download',
    [AdminReportController::class, 'download']
);

// Website Pages
Route::get('/website-pages/{slug}', [WebsitePageController::class, 'publicPage']);

// Public Contact Info & Visitor Message Submission
Route::get('/contact-info', [ContactController::class, 'publicInfo']);
Route::post('/contact-messages', [ContactController::class, 'storeMessage'])
    ->middleware('throttle:10,1');

// Locations
Route::get('/locations/states', [PublicContentController::class, 'states']);

Route::get(
    '/locations/states/{state}/districts',
    [PublicContentController::class, 'districts']
);


// --------------------------------------------------
// Normal User APIs
// --------------------------------------------------

Route::middleware(['auth:sanctum', 'user.active'])->group(function () {

    // Authentication
    Route::get('/user', [AuthController::class, 'user']);
    Route::post('/logout', [AuthController::class, 'logout']);

    // Ideas
    Route::get('/my-ideas', [UserIdeaController::class, 'index']);
    Route::post('/ideas', [UserIdeaController::class, 'store']);


    // Community APIs
    Route::post('/communities/{community}/join', [CommunityController::class, 'join']);

    Route::delete(
        '/communities/{community}/leave',
        [CommunityController::class, 'leave']
    );

    Route::delete(
        '/communities/leave',
        [CommunityController::class, 'leave']
    );

    Route::get('/my-community', [CommunityController::class, 'mine']);

    // Members
    Route::get('/communities/{community}/members', [CommunityController::class, 'members']);


    // Community Discussions / Chat
    Route::get(
        '/communities/{community}/messages',
        [CommunityController::class, 'messages']
    );

    Route::post(
        '/communities/{community}/messages',
        [CommunityController::class, 'sendMessage']
    );


    // Community Announcements
    Route::get(
        '/communities/{community}/announcements',
        [AnnouncementController::class, 'index']
    );

    Route::post(
        '/communities/{community}/announcements',
        [AnnouncementController::class, 'store']
    );

    Route::patch(
        '/communities/{community}/announcements/{announcement}',
        [AnnouncementController::class, 'update']
    );

    Route::patch(
        '/communities/{community}/announcements/{announcement}/status',
        [AnnouncementController::class, 'updateStatus']
    );

    Route::patch(
        '/communities/{community}/announcements/{announcement}/pin',
        [AnnouncementController::class, 'updatePin']
    );

    Route::delete(
        '/communities/{community}/announcements/{announcement}',
        [AnnouncementController::class, 'destroy']
    );


    // Profile
    Route::patch('/profile', [UserAccountController::class, 'updateProfile']);


    // Notifications
    Route::get('/notifications', [UserAccountController::class, 'notifications']);

    Route::patch(
        '/notifications/read-all',
        [UserAccountController::class, 'markAllNotificationsRead']
    );

    Route::patch(
        '/notifications/{notification}/read',
        [UserAccountController::class, 'markNotificationRead']
    );


    // User Events
    Route::get(
        '/my-event-registrations',
        [UserEventController::class, 'mine']
    );

    Route::get('/my-event-proposals', [UserEventProposalController::class, 'index']);
    Route::post('/event-proposals', [UserEventProposalController::class, 'store']);
    Route::patch('/event-proposals/{event}', [UserEventProposalController::class, 'update']);

    Route::post(
        '/events/{event}/register',
        [UserEventController::class, 'register']
    );


    // User Issues
    Route::get('/my-issues', [UserIssueController::class, 'mine']);

    Route::post('/issues', [UserIssueController::class, 'store']);

    Route::post(
        '/issues/{issue}/suggestions',
        [UserIssueController::class, 'storeSuggestion']
    );


    // Community Payment APIs
    Route::get(
        '/community-payment/settings',
        [CommunityPaymentController::class, 'settings']
    );

    Route::post(
        '/community-payment/submit',
        [CommunityPaymentController::class, 'submitPayment']
    );

    Route::get(
        '/community-payment/qr',
        [CommunityPaymentController::class, 'showQr']
    );

    Route::get(
        '/community-payment/history',
        [CommunityPaymentController::class, 'history']
    );

});


// --------------------------------------------------
// Admin APIs
// --------------------------------------------------

Route::middleware([
    'auth:sanctum',
    'admin.active',
    'admin.password.changed',
    \App\Http\Middleware\RecordAdminActivity::class,
])
    ->prefix('admin')
    ->group(function () {


        // --------------------------------------------------
        // Admin Account Management
        // --------------------------------------------------

        Route::middleware('admin.permission:admins.manage')->group(function () {

            Route::get('/admins', [AdminManagementController::class, 'index']);

            Route::post('/admins', [AdminManagementController::class, 'store']);

            Route::get('/admins/{admin}', [AdminManagementController::class, 'show']);

            Route::patch('/admins/{admin}', [AdminManagementController::class, 'update']);

            Route::patch(
                '/admins/{admin}/status',
                [AdminManagementController::class, 'updateStatus']
            );

            Route::delete('/admins/{admin}', [AdminManagementController::class, 'destroy']);

        });


        // --------------------------------------------------
        // Admin Authentication
        // --------------------------------------------------

        Route::post('/logout', [AuthController::class, 'logout'])
            ->middleware('admin.permission:admin.logout');

        Route::get('/notifications', [AdminNotificationController::class, 'index'])
            ->middleware('admin.permission:admin.profile');
        Route::patch('/notifications/read-all', [AdminNotificationController::class, 'markAllRead'])
            ->middleware('admin.permission:admin.profile');
        Route::patch('/notifications/{notification}/read', [AdminNotificationController::class, 'markRead'])
            ->whereNumber('notification')
            ->middleware('admin.permission:admin.profile');


        // --------------------------------------------------
        // Dashboard
        // --------------------------------------------------

        Route::middleware('admin.permission:dashboard.view')
            ->get('/dashboard', [AdminDashboardController::class, 'index']);

        Route::middleware('admin.permission:analytics.view')
            ->get('/analytics', [AdminAnalyticsController::class, 'index']);


        // --------------------------------------------------
        // Operational Reports
        // --------------------------------------------------

        Route::get(
            '/operational-reports/export',
            [OperationalReportController::class, 'export']
        );

        Route::get(
            '/operational-reports',
            [OperationalReportController::class, 'index']
        );


        // --------------------------------------------------
        // User Management
        // --------------------------------------------------

        Route::middleware('admin.permission:users.manage')->group(function () {

            Route::get('/users', [AdminUserController::class, 'index']);

            Route::get('/users/{user}', [AdminUserController::class, 'show']);

            Route::patch('/users/{user}', [AdminUserController::class, 'update']);

            Route::delete('/users/{user}', [AdminUserController::class, 'destroy']);

            Route::patch(
                '/users/{user}/status',
                [AdminUserController::class, 'updateStatus']
            );

            Route::patch(
                '/users/{user}/verification',
                [AdminUserController::class, 'updateVerification']
            );

        });


        // --------------------------------------------------
        // Community Management
        // --------------------------------------------------

        Route::middleware('admin.permission:communities.manage')->group(function () {

            Route::get('/communities', [AdminCommunityController::class, 'index']);

            Route::get(
                '/communities/{community}',
                [AdminCommunityController::class, 'show']
            );

            Route::post('/communities', [AdminCommunityController::class, 'store']);

            Route::patch(
                '/communities/{community}',
                [AdminCommunityController::class, 'update']
            );

            Route::patch(
                '/communities/{community}/status',
                [AdminCommunityController::class, 'updateStatus']
            );

        });


        // --------------------------------------------------
        // Issue Management
        // --------------------------------------------------

        Route::middleware('admin.permission:issues.manage')->group(function () {

            Route::get('/issues', [AdminIssueController::class, 'index']);

            Route::get('/issues/{issue}', [AdminIssueController::class, 'show']);

            Route::patch(
                '/issues/{issue}/status',
                [AdminIssueController::class, 'updateStatus']
            );

        });


        // --------------------------------------------------
        // Event Management
        // --------------------------------------------------

        Route::middleware('admin.permission:events.manage')->group(function () {

            Route::get('/events', [AdminEventController::class, 'index']);
            Route::get('/event-proposals', [AdminEventProposalController::class, 'index']);
            Route::patch('/event-proposals/{event}/review', [AdminEventProposalController::class, 'review']);

            Route::get('/events/{event}', [AdminEventController::class, 'show']);

            Route::post('/events', [AdminEventController::class, 'store']);

            Route::patch('/events/{event}', [AdminEventController::class, 'update']);

            Route::patch(
                '/events/{event}/status',
                [AdminEventController::class, 'updateStatus']
            );

            Route::delete('/events/{event}', [AdminEventController::class, 'destroy']);

        });


        // --------------------------------------------------
        // Announcement Management
        // --------------------------------------------------

        Route::middleware('admin.permission:announcements.manage')
            ->prefix('communities/{community}/announcements')
            ->group(function () {

                Route::get('/', [AnnouncementController::class, 'index']);

                Route::post('/', [AnnouncementController::class, 'store']);

                Route::patch(
                    '/{announcement}',
                    [AnnouncementController::class, 'update']
                );

                Route::patch(
                    '/{announcement}/status',
                    [AnnouncementController::class, 'updateStatus']
                );

                Route::patch(
                    '/{announcement}/pin',
                    [AnnouncementController::class, 'updatePin']
                );

                Route::delete(
                    '/{announcement}',
                    [AnnouncementController::class, 'destroy']
                );

            });


        // --------------------------------------------------
        // Content Management
        // --------------------------------------------------

        Route::middleware('admin.permission:content.manage')->group(function () {

            Route::get('/content', [AdminContentController::class, 'index']);

            Route::get('/content/{content}', [AdminContentController::class, 'show']);

            Route::post('/content', [AdminContentController::class, 'store']);

            Route::patch('/content/{content}', [AdminContentController::class, 'update']);

            Route::patch(
                '/content/{content}/status',
                [AdminContentController::class, 'updateStatus']
            );

        });


        // --------------------------------------------------
        // Website Page Management
        // --------------------------------------------------

        Route::middleware('admin.permission:website.manage')->group(function () {

            Route::get(
                '/website-pages/{slug}',
                [WebsitePageController::class, 'show']
            );

            Route::put(
                '/website-pages/{slug}',
                [WebsitePageController::class, 'saveDraft']
            );

            Route::post(
                '/website-pages/{slug}/images',
                [WebsitePageController::class, 'uploadImage']
            );

            Route::post(
                '/website-pages/{slug}/publish',
                [WebsitePageController::class, 'publish']
            );

            // Official Contact Info & Contact Messages Management
            Route::get('/contact-info', [ContactController::class, 'adminInfo']);
            Route::put('/contact-info', [ContactController::class, 'updateInfo']);
            Route::get('/contact-messages', [ContactController::class, 'messagesIndex']);
            Route::get('/contact-messages/{contactMessage}', [ContactController::class, 'showMessage']);
            Route::patch('/contact-messages/{contactMessage}/read', [ContactController::class, 'markRead']);
            Route::patch('/contact-messages/{contactMessage}/status', [ContactController::class, 'updateStatus']);
            Route::delete('/contact-messages/{contactMessage}', [ContactController::class, 'destroyMessage']);

        });


        // --------------------------------------------------
        // Website Report Management
        // --------------------------------------------------

        Route::middleware('admin.permission:reports.manage')->group(function () {

            // List reports
            Route::get(
                '/reports',
                [AdminReportController::class, 'index']
            );

            // Report details
            Route::get(
                '/reports/{report}',
                [AdminReportController::class, 'show']
            );

            // Create report with optional PDF
            Route::post(
                '/reports',
                [AdminReportController::class, 'store']
            );

            // Edit report and optionally replace PDF
            Route::put(
                '/reports/{report}',
                [AdminReportController::class, 'update']
            );

            // Publish / Unpublish
            Route::patch(
                '/reports/{report}/status',
                [AdminReportController::class, 'updateStatus']
            );

            // Delete report
            Route::delete(
                '/reports/{report}',
                [AdminReportController::class, 'destroy']
            );

        });


        // --------------------------------------------------
        // Community Payment Management
        // --------------------------------------------------

        Route::middleware('admin.permission:payments.manage')->group(function () {

            Route::get(
                '/community-payment/settings',
                [CommunityPaymentController::class, 'adminSettings']
            );

            Route::post(
                '/community-payment/settings',
                [CommunityPaymentController::class, 'updateSettings']
            );

            Route::get(
                '/community-payments',
                [CommunityPaymentController::class, 'adminPayments']
            );

            Route::get(
                '/community-payments/{payment}/screenshot',
                [CommunityPaymentController::class, 'showScreenshot']
            );

            Route::patch(
                '/community-payments/{payment}/approve',
                [CommunityPaymentController::class, 'approvePayment']
            );

            Route::patch(
                '/community-payments/{payment}/reject',
                [CommunityPaymentController::class, 'rejectPayment']
            );

        });


        // --------------------------------------------------
        // System Settings
        // --------------------------------------------------

        Route::middleware('admin.permission:admin.settings')->group(function () {

            Route::get('/settings', [SystemSettingController::class, 'show']);

            Route::put('/settings', [SystemSettingController::class, 'update']);

            Route::post('/settings/logo', [SystemSettingController::class, 'uploadLogo']);

            Route::delete('/settings/logo', [SystemSettingController::class, 'resetLogo']);

        });


        // --------------------------------------------------
        // Community Chat Moderation
        // --------------------------------------------------

        Route::middleware('admin.permission:chat.moderate')
            ->patch(
                '/communities/{community}/messages/{message}/hide',
                [AdminCommunityController::class, 'hideMessage']
            );

    });
