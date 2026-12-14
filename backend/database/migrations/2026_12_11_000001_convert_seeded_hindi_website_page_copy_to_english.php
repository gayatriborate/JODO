<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private array $exactReplacements = [
        'home' => [
            'hero_badge' => [
                'from' => '🇮🇳 भारत का नागरिक मंच',
                'to' => "🇮🇳 India's Citizen Platform",
            ],
            'hero_title' => [
                'from' => 'आइए, भारत को जोड़ें।',
                'to' => "Let's Connect India.",
            ],
            'hero_hindi_description' => [
                'from' => 'भारत की विविधता, विचारों और नागरिक आवाज़ों को एक साझा डिजिटल मंच पर जोड़ने का प्रयास।',
                'to' => null,
            ],
            'about_heading' => [
                'from' => 'JODO क्या है?',
                'to' => 'What is JODO?',
            ],
            'about_description' => [
                'from' => 'JODO (जोड़ो) is a first-of-its-kind digital platform that brings together citizens from every corner of India farmers and engineers, teachers and students, workers and entrepreneurs to connect, collaborate, and drive real change.',
                'to' => 'JODO is a first-of-its-kind digital platform that brings together citizens from every corner of India farmers and engineers, teachers and students, workers and entrepreneurs to connect, collaborate, and drive real change.',
            ],
            'about_image_title' => [
                'from' => 'साथ जुड़ें, साथ बढ़ें',
                'to' => 'Connect Together, Grow Together',
            ],
            'join_title' => [
                'from' => 'जोड़ो आंदोलन से जुड़ें',
                'to' => 'Join the JODO Movement',
            ],
            'join_hindi_description' => [
                'from' => 'हर आवाज़ मायने रखती है। हर नागरिक की गिनती होती है। आइए, साथ मिलकर भारत को जोड़ें।',
                'to' => null,
            ],
        ],
        'about' => [
            'hero_badge' => [
                'from' => '🇮🇳 JODO के बारे में',
                'to' => '🇮🇳 About JODO',
            ],
            'hero_description' => [
                'from' => "JODO (जोड़ो) is India's citizen participation platform — connecting communities, amplifying voices, and empowering every citizen to shape the future of the nation.",
                'to' => "JODO is India's citizen participation platform — connecting communities, amplifying voices, and empowering every citizen to shape the future of the nation.",
            ],
            'meaning_title' => [
                'from' => 'जोड़ो का मतलब',
                'to' => 'What JODO Means',
            ],
            'meaning_description' => [
                'from' => '"जोड़ो" का अर्थ है — जोड़ना, जुड़ना, साथ आना। JODO एक ऐसा मंच है जो भारत के नागरिकों को एक-दूसरे से, अपने समुदायों से, और अपने देश की प्रगति से जोड़ता है।',
                'to' => '"JODO" means — connect, unite, come together. JODO is a platform that connects citizens of India with each other, their communities, and the nation\'s progress.',
            ],
            'vision_local_heading' => [
                'from' => 'हमारा दृष्टिकोण',
                'to' => null,
            ],
            'mission_local_heading' => [
                'from' => 'हमारा मिशन',
                'to' => null,
            ],
            'collaboration_subtitle' => [
                'from' => 'साथ मिलकर हम मज़बूत हैं',
                'to' => 'Stronger Together',
            ],
            'cta_title' => [
                'from' => 'आइए, भारत को जोड़ें।',
                'to' => "Let's Connect India.",
            ],
            'cta_local_description' => [
                'from' => 'आइए, भारत को जोड़ें।',
                'to' => null,
            ],
        ],
    ];

    private array $meaningTranslations = [
        'जोड़ना' => 'Unite',
        'आवाज़' => 'Speak Up',
        'विकास' => 'Progress',
    ];

    public function up(): void
    {
        if (! Schema::hasTable('website_pages')) {
            return;
        }

        foreach ($this->exactReplacements as $slug => $fieldMap) {
            $page = DB::table('website_pages')->where('slug', $slug)->first();
            if ($page === null) {
                continue;
            }

            $updates = [];
            foreach (['published_content', 'draft_content'] as $column) {
                $raw = $page->{$column};
                if (! is_string($raw) || trim($raw) === '') {
                    continue;
                }

                $decoded = json_decode($raw, true);
                if (! is_array($decoded)) {
                    continue;
                }

                $changed = false;
                foreach ($fieldMap as $field => $rule) {
                    if (array_key_exists($field, $decoded) && $decoded[$field] === $rule['from']) {
                        if ($rule['to'] === null) {
                            unset($decoded[$field]);
                        } else {
                            $decoded[$field] = $rule['to'];
                        }
                        $changed = true;
                    }
                }

                if ($slug === 'about' && isset($decoded['meaning_items']) && is_array($decoded['meaning_items'])) {
                    foreach ($decoded['meaning_items'] as $idx => $item) {
                        if (is_array($item) && isset($item['translation']) && isset($this->meaningTranslations[$item['translation']])) {
                            $decoded['meaning_items'][$idx]['translation'] = $this->meaningTranslations[$item['translation']];
                            $changed = true;
                        }
                    }
                }

                if ($changed) {
                    $updates[$column] = json_encode($decoded, JSON_UNESCAPED_UNICODE);
                }
            }

            if ($updates !== []) {
                DB::table('website_pages')->where('slug', $slug)->update($updates);
            }
        }
    }

    public function down(): void
    {
        // Preserve English CMS values without reverting existing site edits.
    }
};
