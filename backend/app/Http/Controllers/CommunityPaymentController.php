<?php

namespace App\Http\Controllers;

use App\Models\Admin;
use App\Models\Community;
use App\Models\CommunityJoinPayment;
use App\Models\CommunityPaymentSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;
use App\Models\CommunityMember;
use App\Models\CommunityJoinHistory;
use App\Models\SystemSetting;
use App\Support\NotificationDispatcher;
use Illuminate\Support\Facades\Storage;

class CommunityPaymentController extends Controller
{
    public function history(Request $request): JsonResponse
    {
        $payments = CommunityJoinPayment::query()
            ->where('user_id', $request->user()->id)
            ->with('community:id,name')
            ->latest()
            ->paginate(20)
            ->through(fn (CommunityJoinPayment $payment) => [
                'id' => $payment->id,
                'community' => $payment->community?->only(['id', 'name']),
                'amount' => $payment->amount,
                'status' => $payment->status,
                'transaction_reference' => $payment->transaction_reference,
                'rejection_reason' => $payment->rejection_reason,
                'created_at' => $payment->created_at?->toISOString(),
                'reviewed_at' => $payment->reviewed_at?->toISOString(),
                'has_screenshot' => (bool) $payment->payment_screenshot_path,
            ]);

        return response()->json($payments);
    }
    /**
     * User: View current joining fee and QR availability.
     */
    public function settings(): JsonResponse
    {
        $settings = CommunityPaymentSetting::first();

        return response()->json([
            'joining_fee' => $settings?->joining_fee ?? '1000.00',
            'qr_available' => !empty($settings?->upi_qr_path),
        ]);
    }

    /**
     * User: View UPI QR image.
     */
  public function showQr(): StreamedResponse|JsonResponse
{
    $settings = CommunityPaymentSetting::first();

    if (!$settings || !$settings->upi_qr_path) {
        return response()->json([
            'message' => 'UPI QR code is not available.',
        ], 404);
    }

    $disk = Storage::disk('local');
    $path = $settings->upi_qr_path;

    if (!$disk->exists($path)) {
        return response()->json([
            'message' => 'UPI QR image not found.',
        ], 404);
    }

    $fullPath = $disk->path($path);

    return response()->stream(function () use ($fullPath) {
        // Clear unwanted output before sending image
        if (ob_get_level() > 0 && ob_get_length() !== false) {
            ob_clean();
        }

        readfile($fullPath);
    }, 200, [
        'Content-Type' => mime_content_type($fullPath),
        'Content-Length' => filesize($fullPath),
        'Content-Disposition' => 'inline',
        'Cache-Control' => 'no-store, no-cache, must-revalidate',
    ]);
}

    /**
     * User: Submit payment screenshot.
     */
    public function submitPayment(Request $request): JsonResponse
    {
        $platformSettings = SystemSetting::first();
        if ($platformSettings && ! $platformSettings->paid_community_joining_enabled) {
            return response()->json([
                'message' => 'Paid community joining is currently disabled.',
            ], 403);
        }

        $validated = $request->validate([
            'community_id' => [
                'required',
                'integer',
                Rule::exists('communities', 'id')
                    ->where('status', 'active'),
            ],
            'payment_screenshot' => [
                'required',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:5120',
            ],
            'transaction_reference' => [
                'nullable',
                'string',
                'max:150',
            ],
        ]);

        $user = $request->user();

        // First-ever community join is free.
        $hasJoinedBefore = $user->communityJoinHistory()->exists();

        if (!$hasJoinedBefore) {
            return response()->json([
                'message' => 'Your first community join is free. No payment is required.',
            ], 422);
        }

        $settings = CommunityPaymentSetting::first();

        if (!$settings || !$settings->upi_qr_path) {
            return response()->json([
                'message' => 'Community payment is not configured yet. Please contact the administrator.',
            ], 422);
        }

        $community = Community::findOrFail($validated['community_id']);

        // Prevent multiple pending submissions for the same community.
        $pendingExists = CommunityJoinPayment::where('user_id', $user->id)
            ->where('community_id', $community->id)
            ->where('status', 'pending')
            ->exists();

        if ($pendingExists) {
            return response()->json([
                'message' => 'You already have a pending payment for this community. Wait for admin approval or rejection.',
            ], 422);
        }

        $path = $request->file('payment_screenshot')
            ->store('community-payments/screenshots', 'local');

        try {
            $payment = CommunityJoinPayment::create([
                'user_id' => $user->id,
                'community_id' => $community->id,
                'amount' => $settings->joining_fee,
                'payment_screenshot_path' => $path,
                'status' => 'pending',
                'transaction_reference' => $validated['transaction_reference'] ?? null,
            ]);
        } catch (\Throwable $e) {
            Storage::disk('local')->delete($path);
            throw $e;
        }

        NotificationDispatcher::communityPaymentSubmitted($payment);

        return response()->json([
            'message' => 'Payment screenshot submitted successfully. Waiting for admin approval.',
            'payment' => $payment,
        ], 201);
    }

    /**
     * Admin: View current payment settings.
     */
    public function adminSettings(): JsonResponse
    {
        $settings = CommunityPaymentSetting::first();

        return response()->json([
            'settings' => $settings,
        ]);
    }

    /**
     * Admin: Update joining fee and UPI QR.
     */
    public function updateSettings(Request $request): JsonResponse
{
    $validated = $request->validate([
        'joining_fee' => ['required', 'numeric', 'min:1', 'max:1000000'],
        'upi_qr' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
    ]);

    $admin = $request->user();

    if (! $admin instanceof Admin || $admin->role?->slug !== 'super-admin') {
        return response()->json([
            'message' => 'Only Super Admin can change community payment settings.',
        ], 403);
    }

    $settings = CommunityPaymentSetting::firstOrNew([]);

    $oldQrPath = $settings->upi_qr_path;
    $newQrPath = null;

    if ($request->hasFile('upi_qr')) {
        $newQrPath = $request->file('upi_qr')
            ->store('community-payments/qr', 'local');

        if (!$newQrPath) {
            return response()->json([
                'message' => 'Unable to upload UPI QR image.',
            ], 500);
        }

        $settings->upi_qr_path = $newQrPath;
    }

    $settings->joining_fee = $validated['joining_fee'];
    $settings->updated_by_admin_id = $admin->id;

    try {
        $settings->save();
    } catch (\Throwable $e) {
        if ($newQrPath) {
            Storage::disk('local')->delete($newQrPath);
        }

        throw $e;
    }

    // Delete old QR only after successful database save.
    if (
        $newQrPath &&
        $oldQrPath &&
        $oldQrPath !== $newQrPath
    ) {
        Storage::disk('local')->delete($oldQrPath);
    }

    return response()->json([
        'message' => 'Community payment settings updated successfully.',
        'settings' => $settings->fresh(),
    ]);
}

    /**
     * Admin: List payment submissions.
     */
    public function adminPayments(Request $request): JsonResponse
    {
        $admin = $request->user();
        if (! $admin instanceof Admin || $admin->role?->slug !== 'super-admin') {
            return response()->json([
                'message' => 'Only Super Admin can review community payments.',
            ], 403);
        }

        $filters = $request->validate([
            'status' => ['nullable', Rule::in(['pending', 'approved', 'rejected'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $payments = CommunityJoinPayment::with([
            'user:id,name,email,mobile',
            'community:id,name',
            'reviewedByAdmin:id,name',
        ])
            ->when(
                $filters['status'] ?? null,
                fn ($query, $status) => $query->where('status', $status)
            )
            ->latest()
            ->paginate($filters['per_page'] ?? 20);

        return response()->json($payments);
    }

    /**
     * Admin: View a submitted payment screenshot.
     */
    /**
 * Admin: View a submitted payment screenshot.
 */
public function showScreenshot(
    CommunityJoinPayment $payment
): StreamedResponse|JsonResponse {
    $admin = request()->user();
    if (! $admin instanceof Admin || $admin->role?->slug !== 'super-admin') {
        return response()->json([
            'message' => 'Only Super Admin can preview community payment screenshots.',
        ], 403);
    }
    $path = $payment->payment_screenshot_path;
    $disk = Storage::disk('local');

    if (!$path || !$disk->exists($path)) {
        return response()->json([
            'message' => 'Payment screenshot not found.',
        ], 404);
    }

    $fullPath = $disk->path($path);

    $mimeType = mime_content_type($fullPath);

    if (!$mimeType || !str_starts_with($mimeType, 'image/')) {
        return response()->json([
            'message' => 'Invalid payment screenshot file.',
        ], 422);
    }

    return response()->stream(function () use ($fullPath) {
        if (ob_get_level() > 0 && ob_get_length() !== false) {
            ob_clean();
        }

        readfile($fullPath);
    }, 200, [
        'Content-Type' => $mimeType,
        'Content-Length' => filesize($fullPath),
        'Content-Disposition' => 'inline',
        'Cache-Control' => 'no-store, no-cache, must-revalidate',
    ]);
}

    /**
     * Admin: Approve payment.
     */
    /**
 * Admin: Approve payment and activate community membership.
 */
public function approvePayment(
    Request $request,
    CommunityJoinPayment $payment
): JsonResponse {
    $admin = $request->user();

    if (!$admin instanceof Admin || $admin->role?->slug !== 'super-admin') {
        return response()->json([
            'message' => 'Only Super Admin can review community payments.',
        ], 403);
    }

    $result = DB::transaction(function () use ($payment, $admin) {

        $lockedPayment = CommunityJoinPayment::whereKey($payment->id)
            ->lockForUpdate()
            ->firstOrFail();

        if ($lockedPayment->status !== 'pending') {
            return 'already_reviewed';
        }

        $user = \App\Models\User::whereKey($lockedPayment->user_id)
            ->lockForUpdate()
            ->firstOrFail();

        $community = Community::whereKey($lockedPayment->community_id)
            ->lockForUpdate()
            ->firstOrFail();

        if ($community->status !== 'active') {
            return 'inactive';
        }

        // Approve payment
        $lockedPayment->update([
            'status' => 'approved',
            'reviewed_by_admin_id' => $admin->id,
            'reviewed_at' => now(),
            'rejection_reason' => null,
        ]);

        $joinedAt = now();

        // Create membership if it does not already exist
        $membership = CommunityMember::firstOrCreate(
            [
                'user_id' => $user->id,
                'community_id' => $community->id,
            ],
            [
                'joined_at' => $joinedAt,
            ]
        );

        // Always ensure payment has a join history record
        $history = CommunityJoinHistory::where(
            'payment_id',
            $lockedPayment->id
        )->first();

        if (!$history) {
            CommunityJoinHistory::create([
                'user_id' => $user->id,
                'community_id' => $community->id,
                'payment_id' => $lockedPayment->id,
                'joined_at' => $joinedAt,
                'left_at' => null,
            ]);
        }

        return 'approved';
    });

    if ($result === 'already_reviewed') {
        return response()->json([
            'message' => 'This payment has already been reviewed.',
        ], 422);
    }

    if ($result === 'inactive') {
        return response()->json([
            'message' => 'This community is inactive.',
        ], 422);
    }

    $lockedPayment = CommunityJoinPayment::find($payment->id);
    $citizen = $lockedPayment?->user;
    $settings = SystemSetting::first();
    if ($citizen && (!$settings || $settings->user_notifications)) {
        $citizen->notify(new \App\Notifications\PaymentStatusNotification(
            $lockedPayment,
            'approved'
        ));
    }

    if ($lockedPayment) {
        NotificationDispatcher::communityPaymentReviewed(
            $lockedPayment,
            'approved',
            $request->user() instanceof Admin ? $request->user() : null
        );
    }

    return response()->json([
        'message' => 'Payment approved and community membership activated successfully.',
        'payment_id' => $payment->id,
        'community_id' => $payment->community_id,
    ]);
}

    /**
     * Admin: Reject payment.
     */
    public function rejectPayment(
        Request $request,
        CommunityJoinPayment $payment
    ): JsonResponse {
        $validated = $request->validate([
            'rejection_reason' => ['required', 'string', 'max:1000'],
        ]);

        $admin = $request->user();

        if (! $admin instanceof Admin || $admin->role?->slug !== 'super-admin') {
            return response()->json([
                'message' => 'Only Super Admin can review community payments.',
            ], 403);
        }

        $result = DB::transaction(function () use ($payment, $admin, $validated) {
            $lockedPayment = CommunityJoinPayment::whereKey($payment->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedPayment->status !== 'pending') {
                return false;
            }

            $lockedPayment->update([
                'status' => 'rejected',
                'reviewed_by_admin_id' => $admin->id,
                'reviewed_at' => now(),
                'rejection_reason' => $validated['rejection_reason'],
            ]);

            return true;
        });

        if (!$result) {
            return response()->json([
                'message' => 'This payment has already been reviewed.',
            ], 422);
        }

        $lockedPayment = CommunityJoinPayment::find($payment->id);
        $citizen = $lockedPayment?->user;
        $settings = SystemSetting::first();
        if ($citizen && (!$settings || $settings->user_notifications)) {
            $citizen->notify(new \App\Notifications\PaymentStatusNotification(
                $lockedPayment,
                'rejected'
            ));
        }

        if ($lockedPayment) {
            NotificationDispatcher::communityPaymentReviewed(
                $lockedPayment,
                'rejected',
                $request->user() instanceof Admin ? $request->user() : null
            );
        }

        return response()->json([
            'message' => 'Payment rejected successfully.',
        ]);
    }
}
