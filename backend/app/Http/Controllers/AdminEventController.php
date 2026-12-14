<?php

namespace App\Http\Controllers;

use App\Models\Community;
use App\Models\Event;
use App\Support\AdminPermissions;
use App\Support\AdminScope;
use App\Support\NotificationDispatcher;
use App\Models\Admin;
use App\Models\District;
use App\Models\SystemSetting;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AdminEventController extends Controller
{
    private const STATUSES = ['draft', 'published'];

    public function index(Request $request): JsonResponse
    {
        if ($denied = $this->eventManagementAccessDenied($request)) {
            return $denied;
        }

        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', Rule::in(self::STATUSES)],
            'community_id' => ['nullable', 'integer', Rule::exists('communities', 'id')],
            'category' => ['nullable', 'string', 'max:100'],
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $this->validateDateRange(
            $filters['date_from'] ?? null,
            $filters['date_to'] ?? null,
            'date_to'
        );

        $admin = $request->user();
        $scopedEvents = AdminScope::applyEvents(Event::query(), $admin);
        $eventsQuery = (clone $scopedEvents)
            ->with(['community:id,name', 'creator:id,name,email'])
            ->withCount('registrations');

        if (! empty($filters['search'])) {
            $search = trim($filters['search']);
            $eventsQuery->where(function (Builder $query) use ($search): void {
                $query->where('title', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%")
                    ->orWhereHas('community', fn (Builder $communityQuery) => $communityQuery->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('creator', function (Builder $creatorQuery) use ($search): void {
                        $creatorQuery->where('name', 'like', "%{$search}%")
                            ->orWhere('email', 'like', "%{$search}%");
                    });
            });
        }

        if (! empty($filters['status'])) {
            $eventsQuery->where('status', $filters['status']);
        }

        if (! empty($filters['community_id'])) {
            $eventsQuery->where('community_id', $filters['community_id']);
        }

        if (! empty($filters['date_from'])) {
            $eventsQuery->whereDate('starts_at', '>=', $filters['date_from']);
        }

        if (! empty($filters['date_to'])) {
            $eventsQuery->whereDate('starts_at', '<=', $filters['date_to']);
        }

        $paginator = $eventsQuery
            ->orderBy('starts_at')
            ->orderBy('id')
            ->paginate($filters['per_page'] ?? 6, ['*'], 'page', $filters['page'] ?? 1);

        return response()->json([
            'data' => $paginator->getCollection()
                ->map(fn (Event $event): array => $this->eventPayload($event)),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'summary' => [
                'total' => (clone $scopedEvents)->count(),
                'published' => (clone $scopedEvents)->where('status', 'published')->count(),
                'draft' => (clone $scopedEvents)->where('status', 'draft')->count(),
            ],
            'statuses' => ['Published', 'Unpublished'],
            'categories' => ['Community', 'Education', 'Health', 'Environment', 'Social', 'Cultural', 'Political Awareness', 'Other'],
            'communities' => AdminScope::applyCommunities(Community::query(), $admin)
                ->orderBy('name')
                ->get(['id', 'name']),
        ]);
    }

    public function show(Request $request, Event $event): JsonResponse
    {
        if ($denied = $this->eventManagementAccessDenied($request)) {
            return $denied;
        }
        if (! AdminScope::canManageEvent($request->user(), $event)) {
            return response()->json(['message' => 'This event is outside your assigned scope.'], 403);
        }

        $event->load([
            'community:id,name',
            'creator:id,name,email',
            'reviewer:id,name',
            'registrations.user:id,name,email,mobile',
        ])->loadCount('registrations');

        return response()->json([
            'event' => $this->eventPayload($event, true),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        if ($denied = $this->eventManagementAccessDenied($request)) {
            return $denied;
        }
        $settings = SystemSetting::first();
        if ($settings && ! $settings->allow_event_creation) {
            return response()->json(['message' => 'Event creation is currently disabled.'], 403);
        }
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:60000'],
            'category' => ['nullable', 'string', 'max:100'],
            'state_id' => ['nullable', 'integer', Rule::exists('states', 'id')],
            'district_id' => ['nullable', 'integer', Rule::exists('districts', 'id')],
            'venue' => ['nullable', 'string', 'max:255'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'starts_at' => ['required', 'date'],
            'ends_at' => ['nullable', 'date'],
            'community_id' => ['nullable', 'integer', Rule::exists('communities', 'id')],
        ]);
        $admin = $request->user();
        $isPlatformAdmin = in_array($admin->role?->slug, ['super-admin', 'national-administrator'], true);
        if (empty($data['community_id'])) {
            if (! $isPlatformAdmin) {
                return response()->json(['message' => 'A community within your assigned scope is required.'], 403);
            }
        } elseif (! AdminScope::canManageCommunity($admin, Community::findOrFail($data['community_id']))) {
            return response()->json(['message' => 'The selected community is outside your assigned scope.'], 403);
        }

        $community = !empty($data['community_id'])
            ? Community::find($data['community_id'])
            : null;
        $this->validateGeographicAssignment($admin, $data, $community);

        $this->validateDateRange(
            isset($data['starts_at']) ? (string) $data['starts_at'] : null,
            isset($data['ends_at']) ? (string) $data['ends_at'] : null
        );

        $imagePath = $request->hasFile('image')
            ? $request->file('image')->store('events', 'public')
            : null;

        $event = Event::create([
            'title' => $data['title'],
            'description' => $data['description'] ?? null,
            'category' => $data['category'] ?? null,
            'state_id' => $data['state_id'] ?? null,
            'district_id' => $data['district_id'] ?? null,
            'venue' => $data['venue'] ?? null,
            'image' => $imagePath,
            'starts_at' => $data['starts_at'],
            'ends_at' => $data['ends_at'] ?? null,
            'community_id' => $data['community_id'] ?? null,
            'status' => 'draft',
            'created_by' => null,
            'created_by_admin_id' => $admin->id,
        ]);
        $event->load(['community:id,name', 'creator:id,name,email'])
            ->loadCount('registrations');

        return response()->json([
            'message' => 'Event created as a draft.',
            'event' => $this->eventPayload($event, true),
        ], 201);
    }

    public function update(Request $request, Event $event): JsonResponse
    {
        if ($denied = $this->eventManagementAccessDenied($request)) {
            return $denied;
        }
        $admin = $request->user();
        if (! AdminScope::canManageEvent($admin, $event)) {
            return response()->json(['message' => 'This event is outside your assigned scope.'], 403);
        }

        $data = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string', 'max:60000'],
            'category' => ['sometimes', 'nullable', 'string', 'max:100'],
            'state_id' => ['sometimes', 'nullable', 'integer', Rule::exists('states', 'id')],
            'district_id' => ['sometimes', 'nullable', 'integer', Rule::exists('districts', 'id')],
            'venue' => ['sometimes', 'nullable', 'string', 'max:255'],
            'image' => ['sometimes', 'nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'starts_at' => ['sometimes', 'required', 'date'],
            'ends_at' => ['sometimes', 'nullable', 'date'],
            'community_id' => ['sometimes', 'nullable', 'integer', Rule::exists('communities', 'id')],
        ]);

        if ($data === []) {
            throw ValidationException::withMessages([
                'event' => ['At least one editable event field is required.'],
            ]);
        }
        if (array_key_exists('community_id', $data)) {
            $isPlatformAdmin = in_array($admin->role?->slug, ['super-admin', 'national-administrator'], true);
            if ($data['community_id'] === null) {
                if (! $isPlatformAdmin) {
                    return response()->json(['message' => 'A community within your assigned scope is required.'], 403);
                }
            } elseif (! AdminScope::canManageCommunity($admin, Community::findOrFail($data['community_id']))) {
                return response()->json(['message' => 'The selected community is outside your assigned scope.'], 403);
            }
        }

        $communityId = array_key_exists('community_id', $data)
            ? $data['community_id']
            : $event->community_id;
        $community = $communityId ? Community::find($communityId) : null;
        $this->validateGeographicAssignment($admin, $data, $community, $event);

        $startsAt = $data['starts_at'] ?? $event->starts_at?->toISOString();
        $endsAt = array_key_exists('ends_at', $data)
            ? ($data['ends_at'] !== null ? (string) $data['ends_at'] : null)
            : $event->ends_at?->toISOString();
        $this->validateDateRange($startsAt, $endsAt);

        unset($data['image']);
        if ($request->hasFile('image')) {
            $oldImage = $event->image;
            if ($oldImage && ! preg_match('/^https?:\\/\\//i', $oldImage)) {
                Storage::disk('public')->delete($oldImage);
            }
            $data['image'] = $request->file('image')->store('events', 'public');
        }
        $event->fill($data)->save();
        $event->load(['community:id,name', 'creator:id,name,email'])
            ->loadCount('registrations');

        NotificationDispatcher::eventUpdated($event);

        return response()->json([
            'message' => 'Event updated successfully.',
            'event' => $this->eventPayload($event, true),
        ]);
    }

    public function updateStatus(Request $request, Event $event): JsonResponse
    {
        if ($denied = $this->eventManagementAccessDenied($request)) {
            return $denied;
        }
        $admin = $request->user();
        if (! AdminScope::canManageEvent($admin, $event)) {
            return response()->json(['message' => 'This event is outside your assigned scope.'], 403);
        }

        $data = $request->validate([
            'status' => ['required', Rule::in(self::STATUSES)],
        ]);

        if (
            $data['status'] === 'published'
            && in_array($event->approval_status, ['pending', 'changes_requested', 'rejected'], true)
        ) {
            return response()->json([
                'message' => 'Citizen-submitted event proposals must be approved through the event approval queue before publishing.',
            ], 403);
        }

        $changed = $event->status !== $data['status'];
        if ($changed) {
            $event->status = $data['status'];
            $event->save();

            if ($event->status === 'published') {
                NotificationDispatcher::eventPublished(
                    $event,
                    $request->user() instanceof Admin ? $request->user() : null
                );
            }
        }

        $event->load(['community:id,name', 'creator:id,name,email'])
            ->loadCount('registrations');

        return response()->json([
            'message' => $changed
                ? 'Event status updated successfully.'
                : 'The event already has that status.',
            'event' => $this->eventPayload($event),
        ]);
    }

    public function destroy(Request $request, Event $event): JsonResponse
    {
        if ($denied = $this->eventManagementAccessDenied($request)) {
            return $denied;
        }

        if (! AdminScope::canManageEvent($request->user(), $event)) {
            return response()->json(['message' => 'This event is outside your assigned scope.'], 403);
        }

        $event->delete();

        return response()->json(['message' => 'Event deleted successfully.']);
    }

    private function eventPayload(Event $event, bool $includeDescription = false): array
    {
        $payload = [
            'id' => $event->id,
            'title' => $event->title,
            'category' => $event->category,
            'state_id' => $event->state_id,
            'district_id' => $event->district_id,
            'venue' => $event->venue,
            'image' => $this->imageUrl($event->image),
            'starts_at' => $event->starts_at?->toISOString(),
            'ends_at' => $event->ends_at?->toISOString(),
            'status' => $event->status,
            'approval_status' => $event->approval_status ?? 'not_required',
            'approval_feedback' => $event->approval_feedback,
            'submitted_at' => $event->submitted_at?->toISOString(),
            'reviewed_at' => $event->reviewed_at?->toISOString(),
            'community_id' => $event->community_id,
            'community' => $event->community ? [
                'id' => $event->community->id,
                'name' => $event->community->name,
            ] : null,
            'creator' => $event->creator ? [
                'id' => $event->creator->id,
                'name' => $event->creator->name,
                'email' => $event->creator->email,
            ] : null,
            'registrations_count' => (int) ($event->registrations_count ?? 0),
            'created_at' => $event->created_at?->toISOString(),
            'updated_at' => $event->updated_at?->toISOString(),
        ];

        if ($includeDescription) {
            $payload['description'] = $event->description;
            $payload['reviewer'] = $event->reviewer ? [
                'id' => $event->reviewer->id,
                'name' => $event->reviewer->name,
            ] : null;
            $payload['registrations'] = $event->registrations
                ->map(function ($registration): array {
                    return [
                        'id' => $registration->id,
                        'full_name' => $registration->full_name ?: $registration->user?->name,
                        'email' => $registration->email ?: $registration->user?->email,
                        'mobile' => $registration->mobile ?: $registration->user?->mobile,
                        'city' => $registration->city,
                        'notes' => $registration->notes,
                        'registered_at' => $registration->registered_at?->toISOString(),
                    ];
                })
                ->values()
                ->all();
        }

        return $payload;
    }

    private function imageUrl(?string $image): ?string
    {
        if (! $image) return null;
        return preg_match('/^https?:\\/\\//i', $image)
            ? $image
            : Storage::disk('public')->url($image);
    }

    private function validateDateRange(
        ?string $startsAt,
        ?string $endsAt,
        string $errorField = 'ends_at'
    ): void {
        if ($startsAt !== null && $endsAt !== null && strtotime($endsAt) < strtotime($startsAt)) {
            throw ValidationException::withMessages([
                $errorField => ['The end date must be on or after the start date.'],
            ]);
        }
    }

    private function validateGeographicAssignment(
        Admin $admin,
        array $data,
        ?Community $community = null,
        ?Event $event = null
    ): void {
        $stateId = array_key_exists('state_id', $data)
            ? $data['state_id']
            : ($event?->state_id ?? $community?->state_id);
        $districtId = array_key_exists('district_id', $data)
            ? $data['district_id']
            : ($event?->district_id ?? $community?->district_id);

        if ($districtId) {
            $district = District::findOrFail($districtId);
            if ($stateId && (int) $district->state_id !== (int) $stateId) {
                throw ValidationException::withMessages([
                    'district_id' => ['The district does not belong to the selected state.'],
                ]);
            }
        }

        if ($community) {
            if ($community->district_id && $districtId && (int) $community->district_id !== (int) $districtId) {
                throw ValidationException::withMessages([
                    'district_id' => ['The event district must match the selected community district.'],
                ]);
            }
            if ($community->state_id && $stateId && (int) $community->state_id !== (int) $stateId) {
                throw ValidationException::withMessages([
                    'state_id' => ['The event state must match the selected community state.'],
                ]);
            }
        }

        if ($admin->role?->slug === 'state-administrator') {
            if (!$admin->state_id || ($stateId && (int) $stateId !== (int) $admin->state_id)) {
                throw ValidationException::withMessages([
                    'state_id' => ['The event must belong to your assigned state.'],
                ]);
            }
        }

        if ($admin->role?->slug === 'district-administrator') {
            if (!$admin->district_id || ($districtId && (int) $districtId !== (int) $admin->district_id)) {
                throw ValidationException::withMessages([
                    'district_id' => ['The event must belong to your assigned district.'],
                ]);
            }
        }
    }

    private function eventManagementAccessDenied(Request $request): ?JsonResponse
    {
        if (! AdminPermissions::allows(
            $request->user()->role?->slug,
            AdminPermissions::EVENTS_MANAGE
        )) {
            return response()->json([
                'message' => 'Your admin role cannot manage events.',
            ], 403);
        }

        return null;
    }
}
