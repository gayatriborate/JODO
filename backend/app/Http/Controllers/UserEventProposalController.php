<?php

namespace App\Http\Controllers;

use App\Models\Community;
use App\Models\CommunityMember;
use App\Models\District;
use App\Models\Event;
use App\Models\State;
use App\Models\SystemSetting;
use App\Support\NotificationDispatcher;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class UserEventProposalController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $proposals = Event::query()
            ->where('created_by', $request->user()->id)
            ->whereIn('approval_status', ['pending', 'changes_requested', 'approved', 'rejected'])
            ->with(['community:id,name', 'state:id,name', 'district:id,name'])
            ->latest('submitted_at')
            ->paginate(20);

        $proposals->getCollection()->transform(
            fn (Event $event): array => $this->proposalPayload($event)
        );

        return response()->json($proposals);
    }

    public function store(Request $request): JsonResponse
    {
        $settings = SystemSetting::query()->first();
        if ($settings && ! $settings->allow_event_creation) {
            return response()->json(['message' => 'Event creation is currently disabled.'], 403);
        }

        $data = $this->validatedProposal($request);
        [$stateId, $districtId, $community] = $this->resolveGeography($data, $request);

        $imagePath = $request->hasFile('image')
            ? $request->file('image')->store('events', 'public')
            : null;

        $event = Event::create([
            'title' => $data['title'],
            'description' => $data['description'],
            'category' => $data['category'] ?? null,
            'state_id' => $stateId,
            'district_id' => $districtId,
            'community_id' => $community?->id,
            'venue' => $data['venue'] ?? null,
            'image' => $imagePath,
            'starts_at' => $data['starts_at'],
            'ends_at' => $data['ends_at'] ?? null,
            'status' => 'draft',
            'approval_status' => 'pending',
            'approval_feedback' => null,
            'submitted_at' => now(),
            'reviewed_at' => null,
            'reviewed_by_admin_id' => null,
            'created_by' => $request->user()->id,
            'created_by_admin_id' => null,
        ]);

        $event->load(['community:id,name', 'state:id,name', 'district:id,name']);
        NotificationDispatcher::eventProposalSubmitted($event, $request->user());

        return response()->json([
            'message' => 'Event proposal submitted successfully. It will be visible after approval.',
            'proposal' => $this->proposalPayload($event),
        ], 201);
    }

    public function update(Request $request, Event $event): JsonResponse
    {
        abort_unless((int) $event->created_by === (int) $request->user()->id, 404);

        if ($event->approval_status !== 'changes_requested') {
            return response()->json([
                'message' => 'Only proposals with requested changes can be edited and resubmitted.',
            ], 409);
        }

        $data = $this->validatedProposal($request);
        [$stateId, $districtId, $community] = $this->resolveGeography($data, $request);

        if ($request->hasFile('image')) {
            if ($event->image && ! preg_match('/^https?:\/\//i', $event->image)) {
                Storage::disk('public')->delete($event->image);
            }
            $event->image = $request->file('image')->store('events', 'public');
        }

        $event->fill([
            'title' => $data['title'],
            'description' => $data['description'],
            'category' => $data['category'] ?? null,
            'state_id' => $stateId,
            'district_id' => $districtId,
            'community_id' => $community?->id,
            'venue' => $data['venue'] ?? null,
            'starts_at' => $data['starts_at'],
            'ends_at' => $data['ends_at'] ?? null,
            'status' => 'draft',
            'approval_status' => 'pending',
            'approval_feedback' => null,
            'submitted_at' => now(),
            'reviewed_at' => null,
            'reviewed_by_admin_id' => null,
        ])->save();

        $event->load(['community:id,name', 'state:id,name', 'district:id,name']);
        NotificationDispatcher::eventProposalSubmitted($event, $request->user());

        return response()->json([
            'message' => 'Updated event proposal resubmitted for approval.',
            'proposal' => $this->proposalPayload($event),
        ]);
    }

    private function validatedProposal(Request $request): array
    {
        return $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['required', 'string', 'max:60000'],
            'category' => ['nullable', 'string', 'max:100'],
            'state_id' => ['nullable', 'integer', 'exists:states,id'],
            'district_id' => ['nullable', 'integer', 'exists:districts,id'],
            'community_id' => ['nullable', 'integer', 'exists:communities,id'],
            'venue' => ['nullable', 'string', 'max:255'],
            'starts_at' => ['required', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);
    }

    /**
     * Resolve the review target from the narrowest selected geographic scope.
     * A community event is reviewed by that community's coordinator; otherwise
     * district, state, and national events go to their matching administrators.
     *
     * @return array{0: ?int, 1: ?int, 2: ?Community}
     */
    private function resolveGeography(array $data, Request $request): array
    {
        $stateId = isset($data['state_id']) ? (int) $data['state_id'] : null;
        $districtId = isset($data['district_id']) ? (int) $data['district_id'] : null;
        $community = null;

        if (! empty($data['community_id'])) {
            $community = Community::query()
                ->where('status', 'active')
                ->findOrFail($data['community_id']);

            $isActiveMember = CommunityMember::query()
                ->where('user_id', $request->user()->id)
                ->where('community_id', $community->id)
                ->where('status', 'active')
                ->exists();

            if (! $isActiveMember) {
                abort(403, 'You must be an active member of the selected community to propose its event.');
            }

            if ($stateId && $community->state_id && $stateId !== (int) $community->state_id) {
                throw ValidationException::withMessages([
                    'state_id' => ['The selected state must match the selected community.'],
                ]);
            }
            if ($districtId && $community->district_id && $districtId !== (int) $community->district_id) {
                throw ValidationException::withMessages([
                    'district_id' => ['The selected district must match the selected community.'],
                ]);
            }

            $stateId = $community->state_id ? (int) $community->state_id : $stateId;
            $districtId = $community->district_id ? (int) $community->district_id : $districtId;
        } elseif ($districtId) {
            $district = District::query()->findOrFail($districtId);
            if ($stateId && $stateId !== (int) $district->state_id) {
                throw ValidationException::withMessages([
                    'district_id' => ['The selected district does not belong to the selected state.'],
                ]);
            }
            $stateId = (int) $district->state_id;
        }

        if ($stateId) {
            State::query()->findOrFail($stateId);
        }

        return [$stateId, $districtId, $community];
    }

    private function proposalPayload(Event $event): array
    {
        return [
            'id' => $event->id,
            'title' => $event->title,
            'description' => $event->description,
            'category' => $event->category,
            'venue' => $event->venue,
            'image' => $event->image
                ? (preg_match('/^https?:\/\//i', $event->image)
                    ? $event->image
                    : Storage::disk('public')->url($event->image))
                : null,
            'starts_at' => $event->starts_at?->toISOString(),
            'ends_at' => $event->ends_at?->toISOString(),
            'status' => $event->status,
            'approval_status' => $event->approval_status,
            'approval_feedback' => $event->approval_feedback,
            'submitted_at' => $event->submitted_at?->toISOString(),
            'reviewed_at' => $event->reviewed_at?->toISOString(),
            'state_id' => $event->state_id,
            'state' => $event->state?->name,
            'district_id' => $event->district_id,
            'district' => $event->district?->name,
            'community_id' => $event->community_id,
            'community' => $event->community?->only(['id', 'name']),
        ];
    }
}
