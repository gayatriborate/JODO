<?php

namespace App\Http\Controllers;

use App\Models\Admin;
use App\Models\WebsitePage;
use App\Support\AdminPermissions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class WebsitePageController extends Controller
{
    private const IMAGE_PATH_PATTERN = '/^(\/(?!\/)[A-Za-z0-9_\.\/-]*|https:\/\/[A-Za-z0-9.-]+(?::[0-9]+)?(?:\/[A-Za-z0-9_\.\/:%?&=#-]*)?|http:\/\/(?:localhost|127\.0\.0\.1)(?::[0-9]+)?(?:\/[A-Za-z0-9_\.\/:%?&=#-]*)?)$/i';
    private const INTERNAL_LINK_PATTERN = '/^\/(?!\/)[A-Za-z0-9\/?#=&_%.-]*$/';

    private const PAGE_FIELDS = [
        'home' => [
            'hero_badge',
            'hero_title',
            'hero_hindi_description',
            'hero_description',
            'desk_badge',
            'desk_title',
            'desk_description',
            'desk_items',
            'desk_button_text',
            'desk_button_link',
            'background_image',
            'primary_button_text',
            'primary_button_link',
            'secondary_button_text',
            'secondary_button_link',
            'hero_voice_button_text',
            'hero_voice_button_link',
            'hero_stats',
            'hero_stats_note',
            'voice_button_text',
            'voice_button_link',
            'about_badge',
            'about_image',
            'about_image_title',
            'about_image_subtitle',
            'about_heading',
            'about_subtitle',
            'about_description',
            'about_detail',
            'about_button_text',
            'about_button_link',
            'about_highlights',
            'how_heading',
            'how_description',
            'how_badge',
            'how_button_text',
            'how_button_link',
            'how_steps',
            'communities_heading',
            'communities_description',
            'communities_badge',
            'communities_button_text',
            'communities_button_link',
            'community_showcase',
            'voice_heading',
            'voice_description',
            'voice_badge',
            'voice_stats',
            'voice_cta_title',
            'voice_cta_description',
            'voice_cta_button_text',
            'voice_cta_button_link',
            'network_heading',
            'network_description',
            'network_badge',
            'network_stats',
            'network_stats_note',
            'network_button_text',
            'network_button_link',
            'network_image',
            'events_heading',
            'events_description',
            'events_badge',
            'events_button_text',
            'events_button_link',
            'event_images',
            'reports_heading',
            'reports_description',
            'reports_badge',
            'reports_stats',
            'reports_button_text',
            'reports_button_link',
            'join_icon',
            'join_heading',
            'join_description',
            'join_title',
            'join_hindi_description',
            'join_primary_button_text',
            'join_primary_button_link',
            'join_secondary_button_text',
            'join_secondary_button_link',
        ],
        'about' => [
            'hero_badge',
            'hero_title',
            'hero_description',
            'hero_image',
            'hero_primary_button_text',
            'hero_primary_button_link',
            'hero_secondary_button_text',
            'hero_secondary_button_link',
            'overview_title',
            'overview_description',
            'overview_extra_description',
            'overview_badge',
            'meaning_title',
            'meaning_description',
            'meaning_items',
            'purpose_title',
            'purpose_description',
            'purpose_highlights',
            'mission',
            'vision',
            'values_heading',
            'values_description',
            'values',
            'direction_heading',
            'direction_description',
            'direction_badge',
            'vision_heading',
            'vision_local_heading',
            'mission_heading',
            'mission_local_heading',
            'purpose_badge',
            'why_heading',
            'why_description',
            'why_badge',
            'reasons',
            'approach_heading',
            'approach_description',
            'approach_badge',
            'approaches',
            'participation_heading',
            'participation_description',
            'participation_badge',
            'participation_items',
            'collaboration_heading',
            'collaboration_subtitle',
            'collaboration_badge',
            'collaboration_description',
            'collaboration_extra_description',
            'collaboration_button_text',
            'collaboration_button_link',
            'collaboration_communities',
            'journey_heading',
            'journey_description',
            'journey_badge',
            'journey_steps',
            'journey_stats',
            'cta_title',
            'cta_description',
            'cta_local_description',
            'cta_primary_button_text',
            'cta_primary_button_link',
            'cta_secondary_button_text',
            'cta_secondary_button_link',
        ],
    ];

    private const ARRAY_FIELDS = [
        'home' => [
            'hero_stats' => ['label', 'value'],
            'desk_items' => ['label', 'value'],
            'about_highlights' => ['title', 'text', 'icon', 'color'],
            'how_steps' => ['number', 'title', 'description', 'icon'],
            'community_showcase' => ['title', 'name', 'image', 'icon'],
            'voice_stats' => ['label', 'value'],
            'network_stats' => ['label', 'value'],
            'reports_stats' => ['label', 'value'],
        ],
        'about' => [
            'meaning_items' => ['emoji', 'title', 'translation'],
            'purpose_highlights' => ['title', 'description', 'icon', 'color'],
            'values' => ['title', 'description'],
            'reasons' => ['title', 'desc', 'icon', 'color'],
            'approaches' => ['title', 'desc', 'icon'],
            'participation_items' => ['title', 'desc', 'image'],
            'collaboration_communities' => ['label', 'members', 'image'],
            'journey_steps' => ['number', 'title', 'description'],
            'journey_stats' => ['label', 'value'],
        ],
    ];

    public function publicPage(string $slug): JsonResponse
    {
        abort_unless(isset(self::PAGE_FIELDS[$slug]), 404);
        $page = WebsitePage::query()->where('slug', $slug)->first();

        return response()->json([
            'page' => [
                'slug' => $slug,
                'content' => $page?->published_content ?? [],
                'published_at' => $page?->published_at?->toISOString(),
            ],
        ]);
    }

    public function uploadImage(Request $request, string $slug): JsonResponse
    {
        $this->authorizeManagement($request);
        abort_unless(isset(self::PAGE_FIELDS[$slug]), 404);
        $data = $request->validate([
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);
        $path = $data['image']->store("website-pages/{$slug}", 'public');

        return response()->json([
            'message' => 'Website image uploaded successfully.',
            'path' => Storage::disk('public')->url($path),
        ], 201);
    }

    public function show(Request $request, string $slug): JsonResponse
    {
        $this->authorizeManagement($request);
        abort_unless(isset(self::PAGE_FIELDS[$slug]), 404);
        $page = WebsitePage::query()->firstOrCreate(
            ['slug' => $slug],
            ['status' => 'draft']
        );

        return response()->json([
            'page' => [
                'slug' => $page->slug,
                'status' => $page->status,
                'content' => $page->draft_content
                    ?? $page->published_content
                    ?? [],
                'published_content' => $page->published_content ?? [],
                'published_at' => $page->published_at?->toISOString(),
            ],
        ]);
    }

    public function saveDraft(Request $request, string $slug): JsonResponse
    {
        $admin = $this->authorizeManagement($request);
        abort_unless(isset(self::PAGE_FIELDS[$slug]), 404);
        $allowedFields = self::PAGE_FIELDS[$slug];
        $rules = [
            'content' => ['required', 'array:' . implode(',', $allowedFields)],
        ];
        foreach ($allowedFields as $field) {
            if (isset(self::ARRAY_FIELDS[$slug][$field])) {
                $itemFields = self::ARRAY_FIELDS[$slug][$field];
                $rules["content.{$field}"] = ['sometimes', 'array', 'max:30'];
                $rules["content.{$field}.*"] = ['array:' . implode(',', $itemFields)];
                foreach ($itemFields as $itemField) {
                    $rules["content.{$field}.*.{$itemField}"] = ['required', 'string', 'max:1000'];
                    if ($itemField === 'image') {
                        $rules["content.{$field}.*.{$itemField}"][] = 'regex:' . self::IMAGE_PATH_PATTERN;
                    }
                }
                continue;
            }
            if ($slug === 'home' && $field === 'event_images') {
                $rules["content.{$field}"] = ['sometimes', 'array', 'max:10'];
                $rules["content.{$field}.*"] = ['required', 'string', 'max:1000', 'regex:' . self::IMAGE_PATH_PATTERN];
                continue;
            }
            $rules["content.{$field}"] = ['sometimes', 'nullable', 'string', 'max:5000'];
            if (in_array($field, ['background_image', 'hero_image', 'about_image', 'network_image'], true)) {
                $rules["content.{$field}"][] = 'regex:' . self::IMAGE_PATH_PATTERN;
            }
            if (in_array($field, [
                'primary_button_link',
                'secondary_button_link',
                'hero_voice_button_link',
                'desk_button_link',
                'about_button_link',
                'how_button_link',
                'communities_button_link',
                'voice_button_link',
                'voice_cta_button_link',
                'network_button_link',
                'events_button_link',
                'reports_button_link',
                'join_primary_button_link',
                'join_secondary_button_link',
                'hero_primary_button_link',
                'hero_secondary_button_link',
                'cta_primary_button_link',
                'cta_secondary_button_link',
                'collaboration_button_link',
            ], true)) {
                $rules["content.{$field}"][] = 'regex:' . self::INTERNAL_LINK_PATTERN;
            }
        }
        $data = $request->validate($rules);
        $unknownFields = array_diff(array_keys($data['content']), $allowedFields);
        if ($unknownFields !== []) {
            throw ValidationException::withMessages([
                'content' => ['Unsupported page content fields were submitted.'],
            ]);
        }

        $page = WebsitePage::query()->firstOrNew(['slug' => $slug]);
        $current = $page->draft_content
            ?? $page->published_content
            ?? [];
        $page->draft_content = array_merge($current, $data['content']);
        $page->status = 'draft';
        $page->updated_by_admin_id = $admin->id;
        $page->save();

        return response()->json([
            'message' => 'Website page draft saved.',
            'page' => [
                'slug' => $page->slug,
                'status' => $page->status,
                'content' => $page->draft_content,
                'published_content' => $page->published_content ?? [],
            ],
        ]);
    }

    public function publish(Request $request, string $slug): JsonResponse
    {
        $admin = $this->authorizeManagement($request);
        abort_unless(isset(self::PAGE_FIELDS[$slug]), 404);
        $page = WebsitePage::query()->where('slug', $slug)->firstOrFail();
        if (! is_array($page->draft_content) || $page->draft_content === []) {
            throw ValidationException::withMessages([
                'content' => ['Save a page draft before publishing it.'],
            ]);
        }

        $page->published_content = $page->draft_content;
        $page->status = 'published';
        $page->published_at = now();
        $page->updated_by_admin_id = $admin->id;
        $page->save();

        return response()->json([
            'message' => 'Website page published successfully.',
            'page' => [
                'slug' => $page->slug,
                'status' => $page->status,
                'content' => $page->draft_content,
                'published_content' => $page->published_content,
                'published_at' => $page->published_at?->toISOString(),
            ],
        ]);
    }

    private function authorizeManagement(Request $request): Admin
    {
        $admin = $request->user();
        abort_unless(
            $admin instanceof Admin
                && AdminPermissions::allows(
                    $admin->role?->slug,
                    AdminPermissions::WEBSITE_MANAGE
                ),
            403,
            'Only an authorized Super Admin can manage website pages.'
        );

        return $admin;
    }
}
