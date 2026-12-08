<?php

namespace App\Http\Controllers;

use App\Support\NotificationDispatcher;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class UserAccountController extends Controller
{
    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();
        $currentProfile = $user->profile;
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => ['prohibited'],
            'city' => ['sometimes', 'nullable', 'string', 'max:100'],
            'profession' => ['sometimes', 'nullable', 'string', 'max:100'],
            'age_range' => ['sometimes', 'nullable', 'string', 'max:30'],
            'preferred_language' => ['sometimes', 'nullable', 'string', 'max:30'],
            'state_id' => ['sometimes', 'nullable', 'integer', 'exists:states,id'],
            'district_id' => ['sometimes', 'nullable', 'integer', Rule::exists('districts', 'id')->where(
                fn ($query) => $query->where('state_id', $request->input('state_id', $currentProfile?->state_id))
            )],
            'profile_photo' => ['sometimes', 'nullable', 'image', 'max:5120'],
        ]);

        DB::transaction(function () use ($request, $user, $data) {
            if (array_key_exists('name', $data)) {
                $user->forceFill(['name' => $data['name']])->save();
            }

            $profile = $user->profile()->firstOrNew();
            $profileFields = array_intersect_key($data, array_flip([
                'city',
                'profession',
                'age_range',
                'preferred_language',
                'state_id',
                'district_id',
            ]));

            if (array_key_exists('state_id', $profileFields)
                && $profileFields['state_id'] !== $profile->state_id
                && ! array_key_exists('district_id', $profileFields)) {
                $profileFields['district_id'] = null;
            }

            if ($request->hasFile('profile_photo')) {
                $profileFields['profile_photo'] = $request->file('profile_photo')->store('profiles', 'public');
            }

            $profile->fill($profileFields)->save();
        });

        NotificationDispatcher::userAccountUpdated(
            $user->fresh(),
            'Profile Updated',
            'Your account profile details were updated successfully.'
        );

        return response()->json(['message' => 'Profile updated successfully.']);
    }

    public function notifications(Request $request): JsonResponse
    {
        $notifications = $request->user()->notifications()->latest()->paginate(20);
        $notifications->getCollection()->transform(fn ($notification) => [
            'id' => $notification->id,
            'type' => $notification->type,
            'data' => $notification->data,
            'read_at' => $notification->read_at,
            'created_at' => $notification->created_at,
        ]);

        return response()->json([
            'data' => $notifications->items(),
            'meta' => [
                'current_page' => $notifications->currentPage(),
                'last_page' => $notifications->lastPage(),
                'per_page' => $notifications->perPage(),
                'total' => $notifications->total(),
            ],
            'unread_count' => $request->user()->unreadNotifications()->count(),
        ]);
    }

    public function markNotificationRead(Request $request, string $notification): JsonResponse
    {
        $record = $request->user()->notifications()->findOrFail($notification);
        $record->markAsRead();

        return response()->json(['message' => 'Notification marked as read.']);
    }

    public function markAllNotificationsRead(Request $request): JsonResponse
    {
        $request->user()->unreadNotifications()->update(['read_at' => now()]);

        return response()->json(['message' => 'Notifications marked as read.']);
    }
}
