<?php

namespace App\Http\Controllers;

use App\Models\Admin;
use App\Models\ContactMessage;
use App\Models\SystemSetting;
use App\Models\User;
use App\Support\AdminPermissions;
use App\Support\NotificationDispatcher;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ContactController extends Controller
{
    private const PHONE_REGEX = '/^[+0-9()\s.-]{6,30}$/';

    private const PUBLIC_SCALAR_FIELDS = [
        'official_email',
        'phone',
        'whatsapp',
        'office_address',
        'website_url',
        'working_hours',
        'google_maps_url',
        'instagram_url',
        'facebook_url',
        'youtube_url',
        'linkedin_url',
        'twitter_url',
        'privacy_policy',
        'terms_conditions',
    ];

    public function publicInfo(): JsonResponse
    {
        $settings = SystemSetting::query()->first();

        return response()->json([
            'contact_info' => $this->normalizeContactInfo($settings?->contact_info ?? []),
        ]);
    }

    public function storeMessage(Request $request): JsonResponse
    {
        if ($request->filled('website')) {
            return response()->json([
                'message' => 'Invalid submission detected.',
            ], 422);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:150'],
            'email' => ['required', 'email:rfc', 'max:255'],
            'phone' => ['nullable', 'string', 'max:30', 'regex:' . self::PHONE_REGEX],
            'subject' => ['required', 'string', 'min:2', 'max:200'],
            'message' => ['required', 'string', 'min:10', 'max:5000'],
        ], [
            'name.required' => 'Full name is required.',
            'email.required' => 'Email address is required.',
            'email.email' => 'Please enter a valid email address.',
            'phone.regex' => 'Please enter a valid phone number.',
            'subject.required' => 'Subject is required.',
            'message.required' => 'Message is required.',
            'message.min' => 'Message must be at least 10 characters.',
        ]);

        $normalizedEmail = mb_strtolower(trim($validated['email']));
        $normalizedSubject = trim($validated['subject']);
        $normalizedMessage = trim($validated['message']);
        $ipAddress = $request->ip();

        $duplicateExists = ContactMessage::query()
            ->whereRaw('LOWER(email) = ?', [$normalizedEmail])
            ->where('subject', $normalizedSubject)
            ->where('message', $normalizedMessage)
            ->where('created_at', '>=', now()->subMinutes(10))
            ->exists();

        if ($duplicateExists) {
            return response()->json([
                'message' => 'A similar message was already submitted recently. Please wait a few minutes before sending again.',
            ], 429);
        }

        $rapidBurstCount = ContactMessage::query()
            ->where(function ($query) use ($normalizedEmail, $ipAddress) {
                $query->whereRaw('LOWER(email) = ?', [$normalizedEmail]);
                if ($ipAddress) {
                    $query->orWhere('ip_address', $ipAddress);
                }
            })
            ->where('created_at', '>=', now()->subMinutes(5))
            ->count();

        if ($rapidBurstCount >= 3) {
            return response()->json([
                'message' => 'Too many messages sent in a short period. Please try again later.',
            ], 429);
        }

        $authUser = $request->user('sanctum');
        $userId = $authUser instanceof User ? $authUser->id : null;

        $contactMessage = ContactMessage::create([
            'user_id' => $userId,
            'name' => trim($validated['name']),
            'email' => trim($validated['email']),
            'phone' => isset($validated['phone']) && trim((string) $validated['phone']) !== ''
                ? trim((string) $validated['phone'])
                : null,
            'subject' => $normalizedSubject,
            'message' => $normalizedMessage,
            'status' => 'new',
            'is_read' => false,
            'ip_address' => $ipAddress,
        ]);

        NotificationDispatcher::contactMessageSubmitted($contactMessage);

        return response()->json([
            'message' => 'Thank you for contacting JODO. Your message has been submitted successfully.',
            'submission_id' => $contactMessage->id,
        ], 201);
    }

    public function adminInfo(Request $request): JsonResponse
    {
        $this->authorizeWebsiteManagement($request);
        $settings = SystemSetting::query()->first();

        return response()->json([
            'contact_info' => $this->normalizeContactInfo($settings?->contact_info ?? []),
        ]);
    }

    public function updateInfo(Request $request): JsonResponse
   {
    $admin = $this->authorizeWebsiteManagement($request);

    $validated = $request->validate([
        'official_email' => ['nullable', 'email', 'max:255'],

        'phone' => [
            'nullable',
            'regex:/^[0-9]{10}$/',
        ],

        'whatsapp' => [
            'nullable',
            'string',
            'max:255',
            function (string $attribute, mixed $value, \Closure $fail): void {
                if ($value === null || trim((string) $value) === '') {
                    return;
                }

                $trimmed = trim((string) $value);

                $isTenDigitNumber = preg_match('/^[0-9]{10}$/', $trimmed);

                $isWhatsAppLink = preg_match(
                    '/^https:\/\/wa\.me\/[1-9][0-9]{7,14}(?:\?.*)?$/i',
                    $trimmed
                );

                if (! $isTenDigitNumber && ! $isWhatsAppLink) {
                    $fail('Enter a 10-digit WhatsApp number or a valid https://wa.me/ link.');
                }
            },
        ],

        'office_address' => ['nullable', 'string', 'max:1000'],
        'website_url' => ['nullable', 'url:http,https', 'max:500'],
        'working_hours' => ['nullable', 'string', 'max:255'],
        'google_maps_url' => ['nullable', 'url:http,https', 'max:1000'],
        'instagram_url' => ['nullable', 'url:http,https', 'max:500'],
        'facebook_url' => ['nullable', 'url:http,https', 'max:500'],
        'youtube_url' => ['nullable', 'url:http,https', 'max:500'],
        'linkedin_url' => ['nullable', 'url:http,https', 'max:500'],
        'twitter_url' => ['nullable', 'url:http,https', 'max:500'],
        'other_social_urls' => ['nullable', 'array', 'max:10'],
        'other_social_urls.*.label' => ['required', 'string', 'max:60'],
        'other_social_urls.*.url' => ['required', 'url:http,https', 'max:500'],
        'privacy_policy' => ['nullable', 'string', 'max:20000'],
        'terms_conditions' => ['nullable', 'string', 'max:20000'],
    ], [
        'phone.regex' => 'Contact phone number must be exactly 10 digits.',
    ]);

    $normalized = $this->normalizeContactInfo($validated);

    $settings = SystemSetting::query()->firstOrNew([]);

    if (! $settings->exists) {
        $settings->platform_name = 'JODO';
    }

    $settings->contact_info = $normalized;
    $settings->updated_by_admin_id = $admin->id;
    $settings->save();

    return response()->json([
        'message' => 'Official contact information updated successfully.',
        'contact_info' => $normalized,
    ]);

}


    public function messagesIndex(Request $request): JsonResponse
    {
        $this->authorizeWebsiteManagement($request);

        $query = ContactMessage::query()->latest();

        $status = $request->query('status');
        if ($status && in_array($status, ContactMessage::STATUSES, true)) {
            $query->where('status', $status);
        }

        if ($request->has('is_read') && $request->query('is_read') !== '' && $request->query('is_read') !== 'all') {
            $isRead = filter_var($request->query('is_read'), FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            if ($isRead !== null) {
                $query->where('is_read', $isRead);
            }
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($inner) use ($search) {
                $inner->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('subject', 'like', "%{$search}%");
            });
        }

        $perPage = min(max((int) $request->query('per_page', 15), 1), 50);
        $messages = $query->paginate($perPage);

        $counts = [
            'total' => ContactMessage::query()->count(),
            'unread' => ContactMessage::query()->where('is_read', false)->count(),
            'new' => ContactMessage::query()->where('status', 'new')->count(),
            'in_progress' => ContactMessage::query()->where('status', 'in_progress')->count(),
            'resolved' => ContactMessage::query()->where('status', 'resolved')->count(),
        ];

        return response()->json([
            'data' => $messages->items(),
            'meta' => [
                'current_page' => $messages->currentPage(),
                'last_page' => $messages->lastPage(),
                'per_page' => $messages->perPage(),
                'total' => $messages->total(),
            ],
            'counts' => $counts,
        ]);
    }

    public function showMessage(Request $request, ContactMessage $contactMessage): JsonResponse
    {
        $this->authorizeWebsiteManagement($request);

        return response()->json([
            'contact_message' => $contactMessage,
        ]);
    }

    public function markRead(Request $request, ContactMessage $contactMessage): JsonResponse
    {
        $this->authorizeWebsiteManagement($request);

        $validated = $request->validate([
            'is_read' => ['sometimes', 'boolean'],
        ]);

        $isRead = array_key_exists('is_read', $validated)
            ? (bool) $validated['is_read']
            : true;

        $contactMessage->is_read = $isRead;
        $contactMessage->read_at = $isRead ? ($contactMessage->read_at ?? now()) : null;
        $contactMessage->save();

        return response()->json([
            'message' => $isRead ? 'Message marked as read.' : 'Message marked as unread.',
            'contact_message' => $contactMessage,
        ]);
    }

    public function updateStatus(Request $request, ContactMessage $contactMessage): JsonResponse
    {
        $this->authorizeWebsiteManagement($request);

        $validated = $request->validate([
            'status' => ['required', 'string', Rule::in(ContactMessage::STATUSES)],
        ]);

        $contactMessage->status = $validated['status'];
        if (! $contactMessage->is_read) {
            $contactMessage->is_read = true;
            $contactMessage->read_at = $contactMessage->read_at ?? now();
        }
        $contactMessage->save();

        return response()->json([
            'message' => 'Contact message status updated.',
            'contact_message' => $contactMessage,
        ]);
    }

    public function destroyMessage(Request $request, ContactMessage $contactMessage): JsonResponse
    {
        $this->authorizeWebsiteManagement($request);
        $contactMessage->delete();

        return response()->json([
            'message' => 'Contact message deleted successfully.',
        ]);
    }

    private function authorizeWebsiteManagement(Request $request): Admin
    {
        $admin = $request->user();
        abort_unless(
            $admin instanceof Admin
            && AdminPermissions::allows($admin->role?->slug, AdminPermissions::WEBSITE_MANAGE),
            403,
            'Only an authorized Super Admin can manage contact information and messages.'
        );

        return $admin;
    }

    private function normalizeContactInfo(mixed $raw): array
    {
        $source = is_array($raw) ? $raw : [];
        $normalized = [];

        foreach (self::PUBLIC_SCALAR_FIELDS as $field) {
            $value = $source[$field] ?? null;
            $trimmed = is_string($value) ? trim($value) : '';
            $normalized[$field] = $trimmed !== '' ? $trimmed : null;
        }

        $otherSocials = [];
        if (is_array($source['other_social_urls'] ?? null)) {
            foreach ($source['other_social_urls'] as $item) {
                if (! is_array($item)) {
                    continue;
                }
                $label = trim((string) ($item['label'] ?? ''));
                $url = trim((string) ($item['url'] ?? ''));
                if ($label === '' || $url === '' || ! filter_var($url, FILTER_VALIDATE_URL)) {
                    continue;
                }
                $otherSocials[] = [
                    'label' => $label,
                    'url' => $url,
                ];
            }
        }
        $normalized['other_social_urls'] = $otherSocials;

        return $normalized;
    }
}
