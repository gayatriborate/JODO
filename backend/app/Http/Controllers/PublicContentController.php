<?php

namespace App\Http\Controllers;

use App\Models\Article;
use App\Models\District;
use App\Models\Report;
use App\Models\State;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class PublicContentController extends Controller
{
    public function articles(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['sometimes', 'nullable', 'string', 'max:150'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $articles = Article::query()
            ->with('author:id,name')
            ->where('status', 'published')
            ->when($filters['search'] ?? null, fn ($query, $search) => $query
                ->where(fn ($query) => $query
                    ->where('title', 'like', "%{$search}%")
                    ->orWhere('excerpt', 'like', "%{$search}%")
                    ->orWhere('body', 'like', "%{$search}%")))
            ->latest('published_at')
            ->paginate($filters['per_page'] ?? 20);

        $articles->getCollection()->transform(fn (Article $article) => $this->articlePayload($article));

        return response()->json($articles);
    }

    public function article(Article $article): JsonResponse
    {
        abort_unless($article->status === 'published', 404);

        return response()->json([
            'article' => $this->articlePayload($article->load('author:id,name')),
        ]);
    }

    public function reports(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['sometimes', 'nullable', 'string', 'max:150'],
            'scope' => ['sometimes', Rule::in(['national', 'state', 'district'])],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $reports = Report::query()
            ->where('status', 'published')
            ->when($filters['search'] ?? null, fn ($query, $search) => $query
                ->where(fn ($query) => $query
                    ->where('title', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%")))
            ->when($filters['scope'] ?? null, fn ($query, $scope) =>
                $query->where('scope', $scope))
            ->latest('published_at')
            ->paginate($filters['per_page'] ?? 20);

        
        $reports->getCollection()->transform(fn (Report $report) => [
            'id' => $report->id,
            'title' => $report->title,
            'description' => $report->description,
            'scope' => $report->scope,
            'methodology' => $report->methodology,
            'data_sources' => $report->data_sources,
            'has_file' => filled($report->file_path),
            'download_url' => filled($report->file_path)
            ? url('/api/reports/' . $report->id . '/download')
            : null,
            'published_at' => $report->published_at,
        ]);


        return response()->json($reports);
    }

    public function states(): JsonResponse
    {
        return response()->json([
            'data' => State::query()
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name', 'code', 'type']),
        ]);
    }

    public function districts(State $state): JsonResponse
    {
        abort_unless($state->is_active, 404);

        return response()->json([
            'data' => District::query()
                ->where('state_id', $state->id)
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'state_id', 'name', 'code']),
        ]);
    }

    private function articlePayload(Article $article): array
    {
        return [
            'id' => $article->id,
            'title' => $article->title,
            'slug' => $article->slug,
            'category' => $article->category,
            'person_name' => $article->person_name,
            'excerpt' => $article->excerpt,
            'body' => $article->body,
            'source_links' => $article->source_links ?? [],
            'image_url' => $article->image_path
                ? Storage::disk('public')->url($article->image_path)
                : null,
            'author' => $article->author?->only(['id', 'name']),
            'published_at' => $article->published_at,
        ];
    }
}
