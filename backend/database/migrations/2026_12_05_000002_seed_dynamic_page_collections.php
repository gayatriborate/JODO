<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private array $defaults = [
        'home' => [
            'about_image' => '/images/home/about-community.jpg',
            'about_badge' => 'About JODO',
            'about_heading' => 'JODO क्या है?',
            'about_subtitle' => 'India’s Citizen Participation Platform',
            'about_description' => 'JODO (जोड़ो) is a first-of-its-kind digital platform that brings together citizens from every corner of India farmers and engineers, teachers and students, workers and entrepreneurs to connect, collaborate, and drive real change.',
            'about_detail' => 'Whether you want to raise an issue, join a community of professionals, attend citizen events, or simply make your voice heard JODO gives you the tools and the stage.',
            'about_highlights' => [
                ['title' => 'Community First', 'text' => '100+ professional and social communities', 'icon' => 'users', 'color' => 'saffron'],
                ['title' => "People’s Voice", 'text' => 'Raise issues that matter to you', 'icon' => 'megaphone', 'color' => 'growth'],
                ['title' => 'Pan-India Network', 'text' => 'Location filters for all 36 States & UTs', 'icon' => 'globe', 'color' => 'navy'],
                ['title' => 'Citizen Rights', 'text' => 'Transparency and accountability', 'icon' => 'shield', 'color' => 'saffron'],
            ],
            'how_heading' => 'Small steps. Shared impact.',
            'how_description' => 'From signing up to taking part in your community, the journey is simple.',
            'how_badge' => 'How it works',
            'how_steps' => [
                ['number' => '01', 'title' => 'Join', 'description' => 'Create your free JODO account and tell us about your state, profession, and interests.', 'icon' => 'star'],
                ['number' => '02', 'title' => 'Connect', 'description' => 'Discover communities that match your profession, passion, or cause.', 'icon' => 'handshake'],
                ['number' => '03', 'title' => 'Participate', 'description' => "Raise issues, attend events, and share your perspective on People's Voice.", 'icon' => 'megaphone'],
                ['number' => '04', 'title' => 'Make an impact', 'description' => 'Help shape transparent, data-informed citizen insights and local action.', 'icon' => 'trending'],
            ],
            'community_showcase' => [
                ['title' => 'Students', 'name' => 'Student Jodo', 'image' => '/images/home/students.jpg', 'icon' => 'book'],
                ['title' => 'Farmers', 'name' => 'Kisan Jodo', 'image' => '/images/home/farmers.jpg', 'icon' => 'sprout'],
                ['title' => 'Professionals', 'name' => 'Engineer Jodo', 'image' => '/images/home/professionals.jpg', 'icon' => 'briefcase'],
                ['title' => 'Women Empowerment', 'name' => 'Mahila Jodo', 'image' => '/images/home/women.jpg', 'icon' => 'users'],
                ['title' => 'Health & Wellness', 'name' => 'Doctor Jodo', 'image' => '/images/home/health-wellness.jpg', 'icon' => 'heart'],
                ['title' => 'Environment', 'name' => 'Environment Jodo', 'image' => '/images/home/environment.jpg', 'icon' => 'leaf'],
            ],
            'communities_badge' => 'Find your people',
            'communities_button_text' => 'Explore All Communities',
            'hero_voice_button_text' => 'Share Your Voice',
            'voice_badge' => '📢 People’s Voice',
            'voice_button_text' => 'See All Issues',
            'voice_cta_title' => 'Your experience can help move an issue forward.',
            'voice_cta_description' => 'Raise a concern or add your voice to a community discussion.',
            'voice_cta_button_text' => 'Share Your Voice',
            'network_badge' => '🗺️ India Network',
            'network_button_text' => 'Explore India Network',
            'network_image' => '/images/india-network-map.png',
            'events_badge' => '📅 Events',
            'events_button_text' => 'View All Events',
            'event_images' => [
                '/images/home/community-event.jpg',
                '/images/home/farmers.jpg',
                '/images/home/workshop-event.jpg',
            ],
            'reports_badge' => '📊 Reports & insights',
            'reports_button_text' => 'View All Reports',
            'join_title' => 'जोड़ो आंदोलन से जुड़ें',
            'join_hindi_description' => 'हर आवाज़ मायने रखती है। हर नागरिक की गिनती होती है। आइए, साथ मिलकर भारत को जोड़ें।',
            'join_primary_button_text' => 'Join JODO Today',
            'join_primary_button_link' => '/register',
            'join_secondary_button_text' => 'Explore Communities',
            'join_secondary_button_link' => '/communities',
        ],
        'about' => [
            'hero_badge' => '🇮🇳 JODO के बारे में',
            'hero_primary_button_text' => 'Explore Communities',
            'hero_primary_button_link' => '/communities',
            'hero_secondary_button_text' => 'Join JODO',
            'hero_secondary_button_link' => '/register',
            'overview_extra_description' => "From farmers in Rajasthan to software developers in Bengaluru, from teachers in Bihar to doctors in Kerala — JODO brings India's incredible diversity under one roof. With over 100 professional and social communities, a voice platform for citizen issues, pan-India events, and data-driven insights, JODO makes civic participation accessible, inclusive, and impactful.",
            'overview_badge' => '🪷 What is JODO?',
            'meaning_title' => 'जोड़ो का मतलब',
            'meaning_description' => '"जोड़ो" का अर्थ है — जोड़ना, जुड़ना, साथ आना। JODO एक ऐसा मंच है जो भारत के नागरिकों को एक-दूसरे से, अपने समुदायों से, और अपने देश की प्रगति से जोड़ता है।',
            'meaning_items' => [
                ['emoji' => '🤝', 'title' => 'Connect', 'translation' => 'जोड़ना'],
                ['emoji' => '📢', 'title' => 'Voice', 'translation' => 'आवाज़'],
                ['emoji' => '🌱', 'title' => 'Grow', 'translation' => 'विकास'],
            ],
            'purpose_highlights' => [
                ['title' => 'Amplify Voices', 'description' => 'Give every citizen a platform to speak up.', 'icon' => 'megaphone', 'color' => 'orange'],
                ['title' => 'Build Bridges', 'description' => 'Connect communities across India.', 'icon' => 'network', 'color' => 'blue'],
                ['title' => 'Drive Change', 'description' => 'Turn citizen concerns into action.', 'icon' => 'trending', 'color' => 'green'],
            ],
            'direction_badge' => 'Our Direction',
            'vision_heading' => 'Our Vision',
            'vision_local_heading' => 'हमारा दृष्टिकोण',
            'mission_heading' => 'Our Mission',
            'mission_local_heading' => 'हमारा मिशन',
            'purpose_badge' => '🎯 Our Purpose',
            'values_heading' => 'Our Values',
            'values_description' => 'The principles that guide how JODO connects citizens and communities.',
            'values' => [
                ['title' => 'Inclusive participation', 'description' => 'Every citizen deserves the opportunity to be heard.'],
                ['title' => 'Community first', 'description' => 'Meaningful change grows from connected communities.'],
                ['title' => 'Transparency', 'description' => 'Open, accountable participation builds public trust.'],
            ],
            'reasons' => [
                ['title' => 'Community-Centered', 'desc' => 'Over 100 communities built around professions, causes, and social groups.', 'icon' => 'users', 'color' => 'orange'],
                ['title' => 'Pan-India Reach', 'desc' => 'Citizens from all 36 States and Union Territories, urban and rural.', 'icon' => 'globe', 'color' => 'blue'],
                ['title' => 'Citizen-First, Not Partisan', 'desc' => 'A platform focused on people, public issues, and positive change.', 'icon' => 'shield', 'color' => 'green'],
                ['title' => 'Transparency & Insights', 'desc' => 'Citizen concerns transformed into transparent reports and insights.', 'icon' => 'book', 'color' => 'purple'],
                ['title' => 'Inclusive by Design', 'desc' => 'Multi-language support for citizens from every background.', 'icon' => 'lightbulb', 'color' => 'yellow'],
                ['title' => 'Free & Open', 'desc' => 'A platform designed to give every citizen an equal opportunity.', 'icon' => 'heart', 'color' => 'rose'],
            ],
            'why_badge' => '💡 Why JODO?',
            'approaches' => [
                ['title' => 'Ground-Up Design', 'desc' => 'JODO is built by listening to citizens first. Features are inspired by real needs and everyday challenges.', 'icon' => 'compass'],
                ['title' => 'Balanced & Neutral', 'desc' => 'The platform serves all citizens equally, without favouring any political party, religion, or ideology.', 'icon' => 'scale'],
                ['title' => 'Democratic Participation', 'desc' => 'Every feature encourages community discussions, raising issues, and meaningful participation.', 'icon' => 'landmark'],
                ['title' => 'Continuous Evolution', 'desc' => 'JODO evolves with its citizens through feedback, new communities, features, and regions.', 'icon' => 'star'],
            ],
            'approach_badge' => '🧭 Our Approach',
            'participation_badge' => '✊ Citizen Participation',
            'participation_items' => [
                ['title' => 'Raise Issues', 'desc' => 'Report local problems, infrastructure gaps, and governance failures.', 'image' => '/images/about/raise-issue.jpg'],
                ['title' => 'Join Communities', 'desc' => 'Connect with peers from your profession or social group across India.', 'image' => '/images/about/join-communities.jpg'],
                ['title' => 'Attend Events', 'desc' => 'Participate in town halls, workshops, and community meets.', 'image' => '/images/about/attend-events.jpg'],
                ['title' => 'View Reports', 'desc' => 'Access transparent, data-driven citizen insights and community summaries.', 'image' => '/images/about/view-report.jpg'],
            ],
            'collaboration_subtitle' => 'साथ मिलकर हम मज़बूत हैं',
            'collaboration_badge' => '🤝 Community Collaboration',
            'collaboration_extra_description' => 'Our community collaboration model encourages cross-community dialogue, joint events, shared reports, and collective advocacy.',
            'collaboration_button_text' => 'Explore Communities',
            'collaboration_button_link' => '/communities',
            'collaboration_communities' => [
                ['label' => 'Kisan Jodo', 'members' => '12,450', 'image' => '/images/about/kisan-jodo.jpg'],
                ['label' => 'Yuva Jodo', 'members' => '18,920', 'image' => '/images/about/yuva-jodo.jpg'],
                ['label' => 'Mahila Jodo', 'members' => '15,600', 'image' => '/images/about/mahila-jodo.jpg'],
                ['label' => 'Citizen Jodo', 'members' => '25,600', 'image' => '/images/about/citizen-jodo.jpg'],
            ],
            'journey_steps' => [
                ['number' => '01', 'title' => 'Listen', 'description' => 'Citizens describe a local concern in their own words.'],
                ['number' => '02', 'title' => 'Connect', 'description' => 'They find a community that works on that topic.'],
                ['number' => '03', 'title' => 'Gather', 'description' => 'Events and discussions bring people together.'],
                ['number' => '04', 'title' => 'Share', 'description' => 'Reports summarize conversations and insights.'],
            ],
            'journey_badge' => 'Our Journey',
            'cta_title' => 'आइए, भारत को जोड़ें।',
            'cta_description' => 'Join citizens building a connected India through JODO.',
            'cta_local_description' => 'आइए, भारत को जोड़ें।',
            'cta_primary_button_text' => 'Join JODO',
            'cta_primary_button_link' => '/register',
            'cta_secondary_button_text' => 'Explore Communities',
            'cta_secondary_button_link' => '/communities',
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
