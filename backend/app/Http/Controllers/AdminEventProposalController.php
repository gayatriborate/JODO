<?php

namespace App\Http\Controllers;

use App\Models\Admin;
use App\Models\Event;
use App\Support\AdminPermissions;
use App\Support\AdminScope;
use App\Support\NotificationDispatcher;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class AdminEventProposalController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $admin = $request->user();

        if (! AdminPermissions::allows($admin->role?->slug, AdminPermissions::EVENTS_MANAGE)) {
            return response()->json(['message' => 'Your admin role cannot review event proposals.'], 403);
        }

        $proposals = AdminScope::applyEventProposals(Event::query(), $admin)
            ->where('approval_status', 'pending')
            ->with([
                'creator:id,name,email,mobile',
                'community:id,name',
                'state:id,name',
                'district:id,name',
            ])
            ->latest('submitted_at')
            ->paginate(30);

        $proposals->getCollection()->transform(
            fn (Event $event): array => $this->proposalPayload($event)
        );

        return response()->json($proposals);
    }

    public function review(Request $request, Event $event): JsonResponse
    {
        $admin = $request->user();

        if (! AdminPermissions::allows($admin->role?->slug, AdminPermissions::EVENTS_MANAGE)) {
            return response()->json(['message' => 'Your admin role cannot review event proposals.'], 403);
        }

        if (! AdminScope::canReviewEventProposal($admin, $event)) {
            return response()->json([
                'message' => 'This proposal is outside your assigned event approval scope.',
            ], 403);
        }

        if ($event->approval_status !== 'pending') {
            return response()->json(['message' => 'This event proposal is no longer awaiting review.'], 409);
        }

        $data = $request->validate([
            'action' => ['required', 'in:approved,rejected,changes_requested'],
            'feedback' => ['nullable', 'string', 'max:2000'],
        ]);

        $feedback = isset($data['feedback']) ? trim($data['feedback']) : null;
        if ($data['action'] !== 'approved' && ($feedback === null || $feedback === '')) {
            throw ValidationException::withMessages([
                'feedback' => ['Please provide a reason or instructions for this decision.'],
            ]);
        }

        $event->approval_status = $data['action'];
        $event->approval_feedback = $feedback;
        $event->reviewed_by_admin_id = $admin->id;
        $event->reviewed_at = now();

        if ($data['action'] === 'approved') {
            $event->status = 'published';
        } else {
            $event->status = 'draft';
        }

        $event->save();
        $event->load(['creator', 'community:id,name', 'state:id,name', 'district:id,name']);

        if ($data['action'] === 'approved') {
            NotificationDispatcher::eventPublished($event, $admin instanceof Admin ? $admin : null);
        }

        if ($event->creator) {
            NotificationDispatcher::eventProposalReviewed(
                $event,
                $event->creator,
                $event->approval_status,
                $event->approval_feedback
            );
        }

        return response()->json([
            'message' => match ($data['action']) {
                'approved' => 'Event proposal approved and published successfully.',
                'rejected' => 'Event proposal rejected successfully.',
                'changes_requested' => 'Changes requested successfully.',
            },
            'proposal' => $this->proposalPayload($event),
        ]);
    }

    private function proposalPayload(Event $event): array
    {
        $scope = $event->community_id
            ? 'Community'
            : ($event->district_id ? 'District' : ($event->state_id ? 'State' : 'National'));

        return [
            'id' => $event->id,
            'title' => $event->title,
            'description' => $event->description,
            'category' => $event->category,
            'venue' => $event->venue,
            'image' => $event->image,
            'starts_at' => $event->starts_at?->toISOString(),
            'ends_at' => $event->ends_at?->toISOString(),
            'status' => $event->status,
            'approval_status' => $event->approval_status,
            'approval_feedback' => $event->approval_feedback,
            'submitted_at' => $event->submitted_at?->toISOString(),
            'state_id' => $event->state_id,
            'state' => $event->state?->name,
            'district_id' => $event->district_id,
            'district' => $event->district?->name,
            'community_id' => $event->community_id,
            'community' => $event->community?->only(['id', 'name']),
            'approval_scope' => $scope,
            'creator' => $event->creator ? [
                'id' => $event->creator->id,
                'name' => $event->creator->name,
                'email' => $event->creator->email,
                'mobile' => $event->creator->mobile,
            ] : null,
        ];
    }
}
