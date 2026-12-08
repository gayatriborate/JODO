<?php

namespace App\Http\Controllers;

use App\Models\Admin;
use App\Models\Notification;
use Illuminate\Http\Request;

class AdminNotificationController extends Controller
{
    public function index(Request $request)
    {
        $admin = $request->user();
        if (!$admin instanceof Admin) {
            return response()->json(['message' => 'Admin authentication required.'], 403);
        }

        $perPage = min(max((int) $request->integer('per_page', 15), 1), 50);

        $paginator = $admin->notifications()
            ->paginate($perPage);

        $items = $paginator->getCollection()
            ->map(fn (Notification $notification) => $this->payload($notification))
            ->values();

        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'unread_count' => $admin->unreadNotifications()->count(),
        ]);
    }

    public function markRead(Request $request, int $notification)
    {
        $admin = $request->user();
        if (!$admin instanceof Admin) {
            return response()->json(['message' => 'Admin authentication required.'], 403);
        }

        $record = $admin->notifications()->whereKey($notification)->first();
        if (!$record) {
            return response()->json(['message' => 'Notification not found.'], 404);
        }

        if ($record->read_at === null) {
            $record->markAsRead();
        }

        return response()->json([
            'message' => 'Notification marked as read.',
            'notification' => $this->payload($record->fresh()),
            'unread_count' => $admin->unreadNotifications()->count(),
        ]);
    }

    public function markAllRead(Request $request)
    {
        $admin = $request->user();
        if (!$admin instanceof Admin) {
            return response()->json(['message' => 'Admin authentication required.'], 403);
        }

        $admin->unreadNotifications()->update(['read_at' => now()]);

        return response()->json([
            'message' => 'All notifications marked as read.',
            'unread_count' => 0,
        ]);
    }

    private function payload(Notification $notification): array
    {
        $data = is_array($notification->data) ? $notification->data : [];

        return [
            'id' => $notification->id,
            'uuid' => $notification->uuid,
            'type' => $notification->type,
            'title' => $data['title'] ?? 'Notification',
            'message' => $data['message'] ?? '',
            'category' => $data['category'] ?? 'general',
            'data' => $data,
            'read_at' => $notification->read_at?->toISOString(),
            'created_at' => $notification->created_at?->toISOString(),
        ];
    }
}
