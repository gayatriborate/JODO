<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('articles', function (Blueprint $table) {
            $table->string('category', 100)->default('General');
            $table->string('person_name')->nullable();
            $table->string('image_path')->nullable();
            $table->json('source_links')->nullable();
            $table->foreignId('reviewed_by_admin_id')
                ->nullable()
                ->constrained('admins')
                ->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
        });

        Schema::table('system_settings', function (Blueprint $table) {
            $table->text('content_approver_role_slugs')->nullable();
        });
        DB::table('system_settings')
            ->whereNull('content_approver_role_slugs')
            ->update(['content_approver_role_slugs' => json_encode(['super-admin'])]);

        Schema::create('website_pages', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 40)->unique();
            $table->longText('draft_content')->nullable();
            $table->longText('published_content')->nullable();
            $table->string('status', 20)->default('draft')->index();
            $table->foreignId('updated_by_admin_id')
                ->nullable()
                ->constrained('admins')
                ->nullOnDelete();
            $table->timestamp('published_at')->nullable();
            $table->timestamps();
        });

        $initialContent = [
            'home' => [
                'hero_badge' => '🇮🇳 भारत का नागरिक मंच',
                'hero_title' => 'आइए, भारत को जोड़ें।',
                'hero_hindi_description' => 'भारत की विविधता, विचारों और नागरिक आवाज़ों को एक साझा डिजिटल मंच पर जोड़ने का प्रयास।',
                'hero_description' => "Connecting India's diversity, ideas, and citizen voices on one shared digital platform.",
                'desk_title' => 'One place for communities, issues, and local events.',
                'desk_description' => 'Find your people, share what matters, and take part in your community.',
                'background_image' => '/images/jodo-hero-india.jpeg',
                'primary_button_text' => 'Join JODO',
                'primary_button_link' => '/register',
                'secondary_button_text' => 'Explore Communities',
                'secondary_button_link' => '/communities',
                'communities_heading' => 'Communities across India',
                'communities_description' => 'A place for shared interests, lived experience, and new ideas.',
                'voice_heading' => 'Citizens are speaking',
                'voice_description' => 'Share concerns, support an issue, and follow community discussions.',
                'network_heading' => 'A network that reaches every corner',
                'network_description' => 'Explore sample location data spanning all 36 States and Union Territories, from Kashmir to Kanyakumari and Gujarat to the North-East.',
                'events_heading' => 'Meet, learn, and take action',
                'events_description' => 'Participate in community events happening across India.',
                'reports_heading' => 'Community voices, made visible',
                'reports_description' => 'Explore citizen surveys, community reports, and state-level insights.',
                'join_heading' => 'Join the JODO Movement',
                'join_description' => 'Every voice matters. Every citizen counts. Together, we can build a more connected, transparent, and participatory India.',
            ],
            'about' => [
                'hero_title' => 'About JODO',
                'hero_description' => "JODO (जोड़ो) is India's citizen participation platform — connecting communities, amplifying voices, and empowering every citizen to shape the future of the nation.",
                'hero_image' => '/images/india-gate1.avif',
                'overview_title' => 'A Platform for Every Citizen',
                'overview_description' => 'JODO — meaning "Connect" in Hindi — is a first-of-its-kind digital platform built for India’s citizens. It is not a social media app. It is not a government portal. It is a citizen-powered space where people from every walk of life come together to raise issues, share ideas, build communities, and participate meaningfully in the life of the nation.',
                'purpose_title' => 'Why Does JODO Exist?',
                'purpose_description' => 'India is a nation of 1.4 billion voices — but many go unheard. Communities across the country face challenges every day: broken roads, teacher shortages, environmental hazards, and labour rights concerns. JODO exists to bridge the gap between citizens and change. It gives every Indian a platform to connect, share concerns, and participate in building a better nation.',
                'mission' => "To create an inclusive digital platform that connects India's diverse communities, amplifies grassroots voices, and transforms citizen concerns into actionable insights.",
                'vision' => "To build a connected India where every citizen's voice is heard, every community is empowered, and civic participation becomes a way of life — not a privilege, but a right.",
                'direction_heading' => 'Our Vision & Mission',
                'direction_description' => 'Building a connected, inclusive, and participative India.',
                'why_heading' => 'Why India Needs JODO',
                'why_description' => 'A people-first platform for a stronger, more connected India.',
                'approach_heading' => 'How We Build JODO',
                'approach_description' => 'Every feature is designed with citizens and their needs in mind.',
                'participation_heading' => 'Your Platform, Your Power',
                'participation_description' => "JODO puts the power of participation in your hands. Here's what you can do.",
                'collaboration_heading' => 'Stronger Together',
                'collaboration_description' => 'JODO believes that real change happens when communities work together.',
                'journey_heading' => 'How Participation Unfolds',
                'journey_description' => 'From listening to citizens to sharing community insights.',
            ],
        ];

        foreach ($initialContent as $slug => $content) {
            DB::table('website_pages')->insertOrIgnore([
                'slug' => $slug,
                'draft_content' => json_encode($content, JSON_UNESCAPED_UNICODE),
                'published_content' => json_encode($content, JSON_UNESCAPED_UNICODE),
                'status' => 'published',
                'published_at' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('website_pages');

        Schema::table('system_settings', function (Blueprint $table) {
            $table->dropColumn('content_approver_role_slugs');
        });

        Schema::table('articles', function (Blueprint $table) {
            $table->dropConstrainedForeignId('reviewed_by_admin_id');
            $table->dropColumn([
                'category',
                'person_name',
                'image_path',
                'source_links',
                'reviewed_at',
            ]);
        });
    }
};
