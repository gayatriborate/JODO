<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private array $defaults = [
        'home' => [
            'hero_voice_button_link' => '/peoples-voice',
            'hero_stats' => [
                ['label' => 'Communities', 'value' => 'auto'],
                ['label' => 'States & UTs', 'value' => 'auto'],
                ['label' => 'Citizen issues', 'value' => 'auto'],
                ['label' => 'Events', 'value' => 'auto'],
            ],
            'hero_stats_note' => 'Live figures reflect published platform records across India.',
            'desk_badge' => 'CITIZEN DESK',
            'desk_items' => [
                ['label' => 'Communities', 'value' => 'auto'],
                ['label' => 'Network', 'value' => 'auto'],
                ['label' => 'Voice', 'value' => 'auto'],
            ],
            'desk_button_text' => 'Explore the India network',
            'desk_button_link' => '/india-network',
            'about_image_title' => 'साथ जुड़ें, साथ बढ़ें',
            'about_image_subtitle' => 'Connect, collaborate, create change',
            'about_button_text' => 'Learn More',
            'about_button_link' => '/about',
            'how_button_text' => 'Get Started',
            'how_button_link' => '/register',
            'communities_button_link' => '/communities',
            'voice_button_link' => '/peoples-voice',
            'voice_stats' => [
                ['label' => 'Issues shared', 'value' => 'auto'],
                ['label' => 'Open or in progress', 'value' => 'auto'],
                ['label' => 'Marked resolved', 'value' => 'auto'],
            ],
            'voice_cta_button_link' => '/peoples-voice',
            'network_button_link' => '/india-network',
            'network_stats' => [
                ['label' => 'States & UTs', 'value' => 'auto'],
                ['label' => 'Districts in catalog', 'value' => 'auto'],
                ['label' => 'Communities', 'value' => 'auto'],
                ['label' => 'Published events', 'value' => 'auto'],
            ],
            'network_stats_note' => 'State, community, and event figures reflect published platform records.',
            'events_button_link' => '/events',
            'reports_button_link' => '/reports',
            'reports_stats' => [
                ['label' => 'Published reports', 'value' => 'auto'],
                ['label' => 'Issue categories represented', 'value' => 'auto'],
                ['label' => 'Resolved issues', 'value' => 'auto'],
            ],
            'join_icon' => '🇮🇳',
        ],
        'about' => [
            'journey_stats' => [
                ['label' => 'Active communities', 'value' => 'auto'],
                ['label' => 'States and Union Territories', 'value' => 'auto'],
                ['label' => 'Districts available to select', 'value' => 'auto'],
            ],
        ],
    ];

    public function up(): void
    {
        foreach ($this->defaults as $slug => $defaults) {
            $page = DB::table('website_pages')->where('slug', $slug)->first();
            if ($page === null) {
                continue;
            }

            $published = json_decode($page->published_content ?? '[]', true) ?: [];
            $draft = json_decode($page->draft_content ?? '[]', true) ?: $published;

            DB::table('website_pages')->where('slug', $slug)->update([
                'published_content' => json_encode(array_merge($defaults, $published), JSON_UNESCAPED_UNICODE),
                'draft_content' => json_encode(array_merge($defaults, $draft), JSON_UNESCAPED_UNICODE),
            ]);
        }
    }

    public function down(): void
    {
    }
};
