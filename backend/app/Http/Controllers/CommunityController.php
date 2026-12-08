<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\Community;
use App\Models\CommunityMember;
use App\Models\CommunityMessage;
use App\Models\CommunityJoinHistory;
use App\Models\CommunityJoinPayment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Support\NotificationDispatcher;

class CommunityController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['sometimes', 'nullable', 'string', 'max:150'],
            'category' => ['sometimes', 'nullable', 'string', 'max:100'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $communities = Community::query()
            ->where('status', 'active')
            ->withCount('memberships')
            ->when($filters['search'] ?? null, fn ($q, $s) =>
                $q->where('name', 'like', "%{$s}%"))
            ->when($filters['category'] ?? null, fn ($q, $c) =>
                $q->where('category', $c))
            ->orderBy('name')
            ->paginate($filters['per_page'] ?? 100);

        return response()->json([
            ...$communities->toArray(),
            'categories' => Community::where('status', 'active')
                ->whereNotNull('category')
                ->distinct()
                ->orderBy('category')
                ->pluck('category'),
        ]);
    }

    // Public page: only basic community information.
    public function show(Community $community): JsonResponse
    {
        abort_unless($community->status === 'active', 404);

        $community->loadCount('memberships');

        return response()->json(['community' => $community]);
    }

    // Users can join multiple communities. First successful join is free.
    // Every later community join requires an approved payment for that community.
    public function join(Request $request, Community $community): JsonResponse
    {
        $result = DB::transaction(function () use ($request, $community) {
            $user = User::whereKey($request->user()->id)
                ->lockForUpdate()
                ->firstOrFail();

            $target = Community::whereKey($community->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($target->status !== 'active') {
                return 'inactive';
            }

            $alreadyMember = CommunityMember::where('user_id', $user->id)
                ->where('community_id', $target->id)
                ->exists();

            if ($alreadyMember) {
                return 'already_member';
            }

            $hasJoinedBefore = CommunityJoinHistory::where('user_id', $user->id)
                ->exists();

            $paymentId = null;

            if ($hasJoinedBefore) {
                $payment = CommunityJoinPayment::where('user_id', $user->id)
                    ->where('community_id', $target->id)
                    ->where('status', 'approved')
                    ->whereDoesntHave('joinHistory')
                    ->lockForUpdate()
                    ->first();

                if (!$payment) {
                    return 'payment_required';
                }

                $paymentId = $payment->id;
            }

            CommunityMember::create([
                'user_id' => $user->id,
                'community_id' => $target->id,
                'joined_at' => now(),
                'status' => 'active',
            ]);

            CommunityJoinHistory::create([
                'user_id' => $user->id,
                'community_id' => $target->id,
                'payment_id' => $paymentId,
                'joined_at' => now(),
            ]);

            return 'joined';
        });

        if ($result === 'inactive') {
            return response()->json(['message' => 'This community is inactive.'], 422);
        }

        if ($result === 'already_member') {
            return response()->json(['message' => 'You have already joined this community.'], 422);
        }

        if ($result === 'payment_required') {
            return response()->json([
                'message' => 'Payment approval is required before joining this community.',
                'payment_required' => true,
            ], 403);
        }

        NotificationDispatcher::communityJoined($community, $request->user());

        return response()->json([
            'message' => 'Community joined successfully.',
            'community' => $community->fresh()->loadCount('memberships'),
        ], 200);
    }

    // Leave only the selected community.
    public function leave(Request $request, ?Community $community = null): JsonResponse
    {
        $userId = $request->user()->id;

        $result = DB::transaction(function () use ($userId, $community) {
            $membershipQuery = CommunityMember::where('user_id', $userId);
            if ($community) {
                $membershipQuery->where('community_id', $community->id);
            }
            $membership = $membershipQuery
                ->lockForUpdate()
                ->first();

            if (!$membership) {
                return false;
            }

            CommunityJoinHistory::where('user_id', $userId)
                ->where('community_id', $membership->community_id)
                ->whereNull('left_at')
                ->latest('joined_at')
                ->first()
                ?->update(['left_at' => now()]);

            $membership->delete();

            return true;
        });

        if (!$result) {
            return response()->json(['message' => 'You are not a member of this community.'], 404);
        }

        return response()->json(['message' => 'Community left successfully.']);
    }

    // Return ALL communities joined by the logged-in user.
  public function mine(Request $request): JsonResponse
{
    $memberships = CommunityMember::with([
        'community' => function ($query) {
            $query->withCount('memberships');
        },
    ])
        ->where('user_id', $request->user()->id)
        ->latest('joined_at')
        ->get();

    $communities = $memberships
        ->filter(fn ($membership) => $membership->community !== null)
        ->map(fn ($membership) => [
            ...$membership->community->toArray(),
            'membership_id' => $membership->id,
            'joined_at' => $membership->joined_at,
            'membership_status' => $membership->status,
        ])
        ->values();

    return response()->json([
        'communities' => $communities,
        'community' => $communities->first(),
    ]);
}

    public function members(Request $request, Community $community): JsonResponse
    {
        $admin = $request->user();
        $isAdmin = $admin instanceof \App\Models\Admin;

        if ($isAdmin) {
            if (!\App\Support\AdminScope::canManageCommunity($admin, $community)) {
                return response()->json(['message' => 'You cannot access this community outside your assigned scope.'], 403);
            }
        } else {
        $isMember = CommunityMember::where('community_id', $community->id)
            ->where('user_id', $request->user()->id)
            ->where('status', 'active')
            ->exists();

        if (!$isMember) {
            return response()->json(['message' => 'Join this community to view its members.'], 403);
        }
        }

        $search = trim((string) $request->input('search', ''));
        $query = $community->members()
            ->select('users.id', 'users.name', 'users.email')
            ->with('profile:id,user_id,city,state_id,district_id,profession');
        if ($search !== '') {
            $query->where(function ($builder) use ($search) {
                $builder->where('users.name', 'like', "%{$search}%")
                    ->orWhere('users.email', 'like', "%{$search}%");
            });
        }

        $paginator = $query->paginate((int) $request->integer('per_page', 20));
        $paginator->getCollection()->transform(function (User $user) use ($request) {
            $payload = ['id' => $user->id, 'name' => $user->name];
            if ($request->user() instanceof \App\Models\Admin) {
                $payload['email'] = $user->email;
                $payload['profile'] = $user->profile;
            }
            return $payload;
        });
        return response()->json($paginator);
    }

    public function messages(Request $request, Community $community): JsonResponse
    {
        $isMember = CommunityMember::where('community_id', $community->id)
            ->where('user_id', $request->user()->id)
            ->where('status', 'active')
            ->exists();

        if (!$isMember) {
            return response()->json(['message' => 'Join this community to view its discussions.'], 403);
        }

        return response()->json(
            CommunityMessage::where('community_id', $community->id)
                ->with('user:id,name')
                ->where('is_hidden', false)
                ->latest('created_at')
                ->paginate(50)
        );
    }

    public function sendMessage(Request $request, Community $community): JsonResponse
    {
        $isMember = CommunityMember::where('community_id', $community->id)
            ->where('user_id', $request->user()->id)
            ->exists();

        if (!$isMember) {
            return response()->json(['message' => 'Join this community to send messages.'], 403);
        }

        $validated = $request->validate([
            'message' => ['required', 'string', 'max:5000'],
            'client_key' => ['sometimes', 'nullable', 'string', 'max:100'],
        ]);

        $trimmed = trim($validated['message']);
        if ($trimmed === '') {
            return response()->json(['message' => 'Message cannot be empty.'], 422);
        }

        if (!empty($validated['client_key'])) {
            $existing = CommunityMessage::where('community_id', $community->id)
                ->where('user_id', $request->user()->id)
                ->where('client_key', $validated['client_key'])
                ->first();
            if ($existing) {
                $existing->load('user:id,name');
                return response()->json([
                    'message' => 'Message sent successfully.',
                    'data' => $existing,
                ], 200);
            }
        }

        $message = CommunityMessage::create([
            'community_id' => $community->id,
            'user_id' => $request->user()->id,
            'message' => $trimmed,
            'client_key' => $validated['client_key'] ?? null,
        ]);

        $message->load('user:id,name');

        return response()->json([
            'message' => 'Message sent successfully.',
            'data' => $message,
        ], 201);
    }
}
