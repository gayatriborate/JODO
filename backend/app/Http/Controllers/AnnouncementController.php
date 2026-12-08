<?php

namespace App\Http\Controllers;

use App\Models\Announcement;
use App\Models\Community;
use App\Models\CommunityMember;
use App\Models\Admin;
use App\Models\User;
use App\Support\AdminPermissions;
use App\Support\AdminScope;
use App\Support\NotificationDispatcher;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use App\Models\CommunityJoinPayment;
use App\Models\SystemSetting;
use App\Models\District;
use App\Models\State;
use Illuminate\Support\Str;


class AnnouncementController extends Controller
{
    /**
     * List announcements for a community.
     */
    public function index(Request $request, Community $community): JsonResponse
    {
        $user = $request->user();

        abort_unless($this->canView($user, $community->id), 403);

        $query = Announcement::where('community_id', $community->id)
            ->with('creator:id,name');
        $query->where(function ($query) {
            $query->whereNull('expires_at')
                ->orWhere('expires_at', '>', now());
        });

        // Members can only see published announcements.
        // Authorized managers can also see drafts.
        if (!$this->canManage($user, $community->id)) {
            $query->where('status', 'published');
        }

        $announcements = $query
            ->orderByDesc('is_pinned')
            ->orderByDesc('published_at')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn ($announcement) => $this->payload($announcement));

        return response()->json([
            'data' => $announcements,
            'can_manage' => $this->canManage($user, $community->id),
        ]);
    }

    /**
     * Create an announcement.
     */
    public function store(Request $request, Community $community): JsonResponse
    {
        $this->authorizeManager($request, $community->id);

        $this->ensureValidAnnouncementImageUpload($request);

        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['required', 'string'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'attachment' => [
                'nullable',
                'file',
                'mimes:pdf',
                'max:10240',
            ],
            'status' => ['sometimes', Rule::in(['draft', 'published'])],
            'is_pinned' => ['sometimes', 'boolean'],
            'state_id' => ['sometimes', 'nullable', 'integer', 'exists:states,id'],
            'district_id' => ['sometimes', 'nullable', 'integer', 'exists:districts,id'],
            'expires_at' => ['sometimes', 'nullable', 'date'],
        ], $this->announcementValidationMessages());

        $this->validateAnnouncementScope($request->user(), $community, $data);

        $image = $request->file('image');
        $attachment = $request->file('attachment');

        unset($data['image'], $data['attachment']);

        if ($image) {
            $storedImage = $image->store(
                'announcements/images',
                'public'
            );
            if ($storedImage === false) {
                throw ValidationException::withMessages([
                    'image' => ['Image upload failed. Please try again.'],
                ]);
            }
            $data['image'] = $storedImage;
        }

        if ($attachment) {
            $data['attachment'] = $attachment->store(
                'announcements/attachments',
                'public'
            );
        }

        $data['community_id'] = $community->id;
        $data['created_by'] = $request->user() instanceof User
            ? $request->user()->id
            : null;
        $data['status'] = $data['status'] ?? 'draft';
        $data['is_pinned'] = $data['is_pinned'] ?? false;
        $data['published_at'] =
            $data['status'] === 'published' ? now() : null;

        $announcement = Announcement::create($data);

        $actor = $request->user() instanceof Admin ? $request->user() : null;
        if ($announcement->status === 'published') {
            $this->notifyPublishedAnnouncement($community, $announcement);
        }

        NotificationDispatcher::announcementNotified(
            $announcement,
            $community,
            $announcement->status === 'published',
            $actor,
            true
        );

        return response()->json([
            'message' => 'Announcement created successfully.',
            'data' => $this->payload($announcement->load('creator')),
        ], 201);
    }

    /**
     * Update an announcement.
     */
    public function update(
        Request $request,
        Community $community,
        Announcement $announcement
    ): JsonResponse {
        $this->authorizeManager($request, $community->id);

        abort_unless(
            $announcement->community_id === $community->id,
            404
        );

        $this->ensureValidAnnouncementImageUpload($request);

        $data = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['sometimes', 'required', 'string'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'attachment' => [
                'nullable',
                'file',
                'mimes:pdf',
                'max:10240',
            ],
            'status' => ['sometimes', Rule::in(['draft', 'published'])],
            'state_id' => ['sometimes', 'nullable', 'integer', 'exists:states,id'],
            'district_id' => ['sometimes', 'nullable', 'integer', 'exists:districts,id'],
            'expires_at' => ['sometimes', 'nullable', 'date'],
        ], $this->announcementValidationMessages());

        $this->validateAnnouncementScope($request->user(), $community, $data);

        if ($request->hasFile('image')) {
            $storedImage = $request->file('image')->store(
                'announcements/images',
                'public'
            );
            if ($storedImage === false) {
                throw ValidationException::withMessages([
                    'image' => ['Image upload failed. Please try again.'],
                ]);
            }
            if ($announcement->image) {
                Storage::disk('public')->delete($announcement->image);
            }

            $data['image'] = $storedImage;
        } else {
            unset($data['image']);
        }

        if ($request->hasFile('attachment')) {
            if ($announcement->attachment) {
                Storage::disk('public')->delete($announcement->attachment);
            }

            $data['attachment'] = $request->file('attachment')->store(
                'announcements/attachments',
                'public'
            );
        } else {
            unset($data['attachment']);
        }

        if (isset($data['status'])) {
            $data['published_at'] = $data['status'] === 'published'
                ? ($announcement->published_at ?? now())
                : null;
        }

        $wasPublished = $announcement->status === 'published';
        $announcement->update($data);
        $isNowPublished = $announcement->status === 'published';

        if (! $wasPublished && $isNowPublished) {
            $this->notifyPublishedAnnouncement($community, $announcement);
            NotificationDispatcher::announcementNotified(
                $announcement,
                $community,
                true,
                $request->user() instanceof Admin ? $request->user() : null,
                false
            );
        }

        return response()->json([
            'message' => 'Announcement updated successfully.',
            'data' => $this->payload($announcement->fresh()->load('creator')),
        ]);
    }

    /**
     * Publish or move an announcement to draft.
     */
    public function updateStatus(
        Request $request,
        Community $community,
        Announcement $announcement
    ): JsonResponse {
        $this->authorizeManager($request, $community->id);

        abort_unless(
            $announcement->community_id === $community->id,
            404
        );

        $data = $request->validate([
            'status' => ['required', Rule::in(['draft', 'published'])],
        ]);

        $wasPublished = $announcement->status === 'published';
        $announcement->status = $data['status'];
        $announcement->published_at = $data['status'] === 'published'
            ? ($announcement->published_at ?? now())
            : null;

        $announcement->save();

        if (! $wasPublished && $announcement->status === 'published') {
            $this->notifyPublishedAnnouncement($community, $announcement);
            NotificationDispatcher::announcementNotified(
                $announcement,
                $community,
                true,
                $request->user() instanceof Admin ? $request->user() : null,
                false
            );
        }

        return response()->json([
            'message' => 'Announcement status updated.',
            'data' => $this->payload($announcement->fresh()->load('creator')),
        ]);
    }

    /**
     * Pin or unpin an announcement.
     */
    public function updatePin(
        Request $request,
        Community $community,
        Announcement $announcement
    ): JsonResponse {
        $this->authorizeManager($request, $community->id);

        abort_unless(
            $announcement->community_id === $community->id,
            404
        );

        $data = $request->validate([
            'is_pinned' => ['required', 'boolean'],
        ]);

        $announcement->update([
            'is_pinned' => $data['is_pinned'],
        ]);

        return response()->json([
            'message' => 'Announcement pin status updated.',
            'data' => $this->payload($announcement->fresh()->load('creator')),
        ]);
    }

    /**
     * Delete an announcement.
     */
    public function destroy(
        Request $request,
        Community $community,
        Announcement $announcement
    ): JsonResponse {
        $this->authorizeManager($request, $community->id);

        abort_unless(
            $announcement->community_id === $community->id,
            404
        );

        if ($announcement->image) {
            Storage::disk('public')->delete($announcement->image);
        }

        if ($announcement->attachment) {
            Storage::disk('public')->delete($announcement->attachment);
        }

        $announcement->delete();

        return response()->json([
            'message' => 'Announcement deleted successfully.',
        ]);
    }

    /**
     * Check whether the user can view announcements.
     */
    private function canView($user, int $communityId): bool
    {
        return $this->canManage($user, $communityId)
            || CommunityMember::where('user_id', $user->id)
                ->where('community_id', $communityId)
                ->where('status', 'active')
                ->exists();
    }

    /**
     * Check admin permission or active coordinator assignment.
     */
    private function canManage($user, int $communityId): bool
    {
        $roleSlug = $user->role?->slug;

        if (! $user instanceof Admin || ! AdminPermissions::allows(
            $roleSlug,
            AdminPermissions::ANNOUNCEMENTS_MANAGE
        )) {
            return false;
        }

        $community = Community::find($communityId);

        return $community !== null && AdminScope::canManageCommunity($user, $community);
    }

    /**
     * Ensure the user is allowed to manage this community's announcements.
     */
    private function authorizeManager(Request $request, int $communityId): void
    {
        abort_unless(
            $this->canManage($request->user(), $communityId),
            403,
            'You are not authorized to manage announcements.'
        );
    }

    private function validateAnnouncementScope($admin, Community $community, array $data): void
    {
        $stateId = array_key_exists('state_id', $data)
            ? $data['state_id']
            : $community->state_id;
        $districtId = array_key_exists('district_id', $data)
            ? $data['district_id']
            : $community->district_id;

        if ($districtId) {
            $district = District::findOrFail($districtId);
            if ($stateId && (int) $district->state_id !== (int) $stateId) {
                abort(422, 'The district does not belong to the selected state.');
            }
        }

        if ($community->district_id && $districtId && (int) $community->district_id !== (int) $districtId) {
            abort(422, 'The announcement district must match the community district.');
        }
        if ($community->state_id && $stateId && (int) $community->state_id !== (int) $stateId) {
            abort(422, 'The announcement state must match the community state.');
        }

        if ($admin instanceof Admin) {
            $role = $admin->role?->slug;
            if ($role === 'state-administrator' && (!$admin->state_id || ($stateId && (int) $stateId !== (int) $admin->state_id))) {
                abort(403, 'The announcement is outside your assigned state.');
            }
            if ($role === 'district-administrator' && (!$admin->district_id || ($districtId && (int) $districtId !== (int) $admin->district_id))) {
                abort(403, 'The announcement is outside your assigned district.');
            }
            if ($role === 'community-coordinator' && (!$admin->community_id || (int) $admin->community_id !== (int) $community->id)) {
                abort(403, 'The announcement is outside your assigned community.');
            }
        }
    }

    private function notifyPublishedAnnouncement(
        Community $community,
        Announcement $announcement
    ): void {
        if ($announcement->expires_at && $announcement->expires_at->lte(now())) {
            return;
        }

        $settings = SystemSetting::first();
        if ($settings && (! $settings->user_notifications || ! $settings->community_announcements_notifications)) {
            return;
        }

        CommunityMember::where('community_id', $community->id)
            ->where('status', 'active')
            ->with('user')
            ->whereHas('user', fn ($query) => $query->where('account_status', 'active'))
            ->get()
            ->each(function (CommunityMember $member) use ($announcement): void {
                if ($member->user && $member->user->account_status !== 'inactive') {
                    $member->user->notify(
                        new \App\Notifications\CommunityAnnouncementNotification($announcement)
                    );
                }
            });
    }

    /**
     * Standard announcement response.
     */
    private function ensureValidAnnouncementImageUpload(Request $request): void
    {
        $uploadedFile = $request->file('image');
        $rawError = $_FILES['image']['error'] ?? ($uploadedFile ? $uploadedFile->getError() : null);

        if ($rawError === null || $rawError === UPLOAD_ERR_OK || $rawError === UPLOAD_ERR_NO_FILE) {
            return;
        }

        if (in_array($rawError, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true)) {
            throw ValidationException::withMessages([
                'image' => ['Image size exceeds 5 MB. Please upload a smaller image.'],
            ]);
        }

        throw ValidationException::withMessages([
            'image' => ['Image upload failed. Please try again.'],
        ]);
    }

    private function announcementValidationMessages(): array
    {
        return [
            'image.max' => 'Image size exceeds 5 MB. Please upload a smaller image.',
            'image.image' => 'Unsupported image format. Please upload JPG, PNG, or WEBP.',
            'image.mimes' => 'Unsupported image format. Please upload JPG, PNG, or WEBP.',
            'image.uploaded' => 'Image upload failed. Please try again.',
        ];
    }

    private function payload(Announcement $announcement): array
    {
        return [
            'id' => $announcement->id,
            'community_id' => $announcement->community_id,
            'title' => $announcement->title,
            'description' => $announcement->description,
            'image_url' => $announcement->image
                ? Storage::disk('public')->url($announcement->image)
                : null,
            'attachment_url' => $announcement->attachment
                ? Storage::disk('public')->url($announcement->attachment)
                : null,
            'status' => $announcement->status,
            'is_pinned' => $announcement->is_pinned,
            'created_by' => $announcement->created_by,
            'creator' => $announcement->creator?->name,
            'published_at' => $announcement->published_at,
            'created_at' => $announcement->created_at,
            'updated_at' => $announcement->updated_at,
        ];
    }
}
