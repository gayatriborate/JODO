<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\CommunityMember;
use App\Support\NotificationDispatcher;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Database\QueryException;

class UserEventController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['sometimes', 'nullable', 'string', 'max:150'],
            'community_id' => ['sometimes', 'nullable', 'integer', 'exists:communities,id'],
            'date_from' => ['sometimes', 'nullable', 'date'],
            'date_to' => ['sometimes', 'nullable', 'date', 'after_or_equal:date_from'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
            
        ]);

        if (!empty($filters['community_id'])) {
    // Sanctum user authentication even though this route is public
    $user = Auth::guard('sanctum')->user() ?? $request->user();

    if (!$user) {
        return response()->json([
            'message' => 'Please login to view community activities.',
        ], 401);
    }

    $isMember = CommunityMember::where('user_id', $user->id)
        ->where('community_id', $filters['community_id'])
        ->where('status', 'active')
        ->exists();

    if (!$isMember) {
        return response()->json([
            'message' => 'Join this community to view its activities.',
        ], 403);
    }
}

        $events = Event::query()
            ->where('status', 'published')
            ->with('community:id,name,slug')
            ->withCount('registrations')
            ->when($filters['search'] ?? null, fn ($query, $search) => $query
                ->where(fn ($query) => $query
                    ->where('title', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%")))
            ->when($filters['community_id'] ?? null, fn ($query, $communityId) =>
                $query->where('community_id', $communityId))
            ->when($filters['date_from'] ?? null, fn ($query, $date) =>
                $query->whereDate('starts_at', '>=', $date))
            ->when($filters['date_to'] ?? null, fn ($query, $date) =>
                $query->whereDate('starts_at', '<=', $date))
            ->orderBy('starts_at')
            ->paginate($filters['per_page'] ?? 20);

        $events->getCollection()->transform(fn (Event $event) => $this->eventPayload($event));

        return response()->json($events);
    }

    public function show(Request $request, Event $event): JsonResponse
    {
        abort_unless($event->status === 'published', 404);

        if ($event->community_id) {
            $user = Auth::guard('sanctum')->user() ?? $request->user();
            $isMember = $user && CommunityMember::where('user_id', $user->id)
                ->where('community_id', $event->community_id)
                ->where('status', 'active')
                ->exists();

            if (!$isMember) {
                return response()->json([
                    'message' => 'Join this community to view its activities.',
                ], 403);
            }
        }

        return response()->json([
            'event' => $this->eventPayload($event->load('community:id,name,slug')->loadCount('registrations')),
        ]);
    }

  public function register(Request $request, Event $event): JsonResponse
{
    // Event must be published.
    abort_unless($event->status === 'published', 404);

    $user = $request->user();

    // Community events: only active community members can register.
    if ($event->community_id) {
        $isMember = \App\Models\CommunityMember::where(
            'community_id',
            $event->community_id
        )
            ->where('user_id', $user->id)
            ->where('status', 'active')
            ->exists();

        if (! $isMember) {
            return response()->json([
                'message' => 'You must be an active member of this community to register for this event.',
            ], 403);
        }
    }

    $alreadyRegistered = EventRegistration::where('event_id', $event->id)
        ->where('user_id', $user->id)
        ->exists();

    if ($alreadyRegistered) {
        return response()->json([
            'message' => 'You are already registered for this event.',
        ], 409);
    }

    try {
        $registration = DB::transaction(function () use ($event, $user) {
            return EventRegistration::create([
                'event_id' => $event->id,
                'user_id' => $user->id,
                'registered_at' => now(),
            ]);
        });
    } catch (UniqueConstraintViolationException) {
        return response()->json([
            'message' => 'You are already registered for this event.',
        ], 409);
    } catch (QueryException $exception) {
        if (in_array((string) $exception->getCode(), ['23000', '23505'], true)) {
            return response()->json([
                'message' => 'You are already registered for this event.',
            ], 409);
        }

        throw $exception;
    }

    NotificationDispatcher::eventRegistered($event, $request->user());

    return response()->json([
        'message' => 'Event registration successful.',
        'registration' => $registration,
    ], 201);
}

    public function mine(Request $request): JsonResponse
    {
        $registrations = EventRegistration::query()
            ->where('user_id', $request->user()->id)
            ->with(['event' => fn ($query) => $query->withTrashed()->with('community:id,name,slug')])
            ->latest('registered_at')
            ->paginate(20);
        $registrations->getCollection()->transform(fn (EventRegistration $registration) => [
            'id' => $registration->id,
            'registered_at' => $registration->registered_at,
            'event' => $registration->event
                ? $this->eventPayload($registration->event->loadCount('registrations'))
                : null,
        ]);

        return response()->json($registrations);
    }

    private function eventPayload(Event $event): array
    {
        return [
            'id' => $event->id,
            'title' => $event->title,
            'description' => $event->description,
            'category' => $event->category,
            'venue' => $event->venue,
            'starts_at' => $event->starts_at,
            'ends_at' => $event->ends_at,
            'status' => $event->status,
            'image' => $event->image
                ? (preg_match('/^https?:\\/\\//i', $event->image) ? $event->image : Storage::disk('public')->url($event->image))
                : null,
            'community' => $event->community?->only(['id', 'name', 'slug']),
            'registrations_count' => $event->registrations_count ?? $event->registrations()->count(),
        ];
    }
}
