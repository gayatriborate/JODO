<?php

namespace App\Http\Controllers;

use App\Models\Article;
use App\Models\User;
use App\Support\NotificationDispatcher;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class UserIdeaController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403, 'Citizen authentication required.');

        return response()->json([
            'data' => Article::query()
                ->where('author_id', $user->id)
                ->latest()
                ->get()
                ->map(fn (Article $article) => $this->payload($article)),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless(
            $user instanceof User
                && $user->role?->slug === 'registered-citizen',
            403,
            'Only registered citizens can submit an idea.'
        );

        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'category' => ['required', 'string', 'max:100'],
            'person_name' => ['nullable', 'string', 'max:255'],
            'excerpt' => ['nullable', 'string', 'max:5000'],
            'body' => ['required', 'string', 'max:100000'],
            'source_links' => ['sometimes', 'array', 'max:10'],
            'source_links.*' => ['required', 'url', 'max:2048'],
            'image' => ['sometimes', 'nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        $imagePath = isset($data['image'])
            ? $data['image']->store('ideas', 'public')
            : null;

        $article = Article::create([
            'title' => $data['title'],
            'slug' => $this->uniqueSlug($data['title']),
            'category' => $data['category'],
            'person_name' => $data['person_name'] ?? null,
            'excerpt' => $data['excerpt'] ?? null,
            'body' => $data['body'],
            'source_links' => $data['source_links'] ?? [],
            'image_path' => $imagePath,
            'status' => 'submitted',
            'author_id' => $user->id,
        ]);

        NotificationDispatcher::ideaSubmitted($article);

        return response()->json([
            'message' => 'Your idea was submitted for review.',
            'idea' => $this->payload($article),
        ], 201);
    }

    private function payload(Article $article): array
    {
        return [
            'id' => $article->id,
            'title' => $article->title,
            'category' => $article->category,
            'person_name' => $article->person_name,
            'excerpt' => $article->excerpt,
            'body' => $article->body,
            'source_links' => $article->source_links ?? [],
            'image_url' => $article->image_path
                ? Storage::disk('public')->url($article->image_path)
                : null,
            'status' => $article->status,
            'submitted_at' => $article->created_at?->toISOString(),
            'reviewed_at' => $article->reviewed_at?->toISOString(),
            'published_at' => $article->published_at?->toISOString(),
        ];
    }

    private function uniqueSlug(string $title): string
    {
        $base = \Illuminate\Support\Str::slug($title) ?: 'idea';
        $slug = $base;
        $suffix = 2;
        while (Article::withTrashed()->where('slug', $slug)->exists()) {
            $slug = "{$base}-{$suffix}";
            $suffix++;
        }

        return $slug;
    }
}
