<?php

namespace App\Http\Controllers;

use App\Models\Article;
use App\Models\Admin;
use App\Models\SystemSetting;
use App\Support\AdminPermissions;
use App\Support\NotificationDispatcher;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AdminContentController extends Controller
{
    private const STATUSES = ['draft', 'submitted', 'under_review', 'approved', 'rejected', 'published'];

    public function index(Request $request): JsonResponse
    {
        if ($denied = $this->contentManagementAccessDenied($request)) {
            return $denied;
        }

        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', Rule::in(self::STATUSES)],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $articlesQuery = Article::query()->with('author:id,name,email');

        if (! empty($filters['search'])) {
            $search = trim($filters['search']);
            $articlesQuery->where(function (Builder $query) use ($search): void {
                $query->where('title', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%")
                    ->orWhere('excerpt', 'like', "%{$search}%")
                    ->orWhereHas('author', function (Builder $authorQuery) use ($search): void {
                        $authorQuery->where('name', 'like', "%{$search}%")
                            ->orWhere('email', 'like', "%{$search}%");
                    });
            });
        }

        if (! empty($filters['status'])) {
            $articlesQuery->where('status', $filters['status']);
        }

        $paginator = $articlesQuery
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($filters['per_page'] ?? 6, ['*'], 'page', $filters['page'] ?? 1);

        return response()->json([
            'data' => $paginator->getCollection()
                ->map(fn (Article $article): array => $this->articlePayload($article)),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'summary' => [
                'total' => Article::count(),
                'published' => Article::where('status', 'published')->count(),
                'draft' => Article::where('status', 'draft')->count(),
                'submitted' => Article::where('status', 'submitted')->count(),
                'under_review' => Article::where('status', 'under_review')->count(),
                'approved' => Article::where('status', 'approved')->count(),
                'rejected' => Article::where('status', 'rejected')->count(),
            ],
            'statuses' => self::STATUSES,
        ]);
    }

    public function show(Request $request, string $content): JsonResponse
    {
        if ($denied = $this->contentManagementAccessDenied($request)) {
            return $denied;
        }

        $article = Article::with('author:id,name,email')->findOrFail($content);

        return response()->json([
            'content' => $this->articlePayload($article, true),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        if ($denied = $this->contentManagementAccessDenied($request)) {
            return $denied;
        }

        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'excerpt' => ['nullable', 'string', 'max:65535'],
            'body' => ['nullable', 'string', 'max:1000000'],
            'category' => ['nullable', 'string', 'max:100'],
            'person_name' => ['nullable', 'string', 'max:255'],
            'source_links' => ['sometimes', 'array', 'max:10'],
            'source_links.*' => ['required', 'url', 'max:2048'],
            'image' => ['sometimes', 'nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        $imagePath = isset($data['image'])
            ? $data['image']->store('content', 'public')
            : null;
        $article = Article::create([
            'title' => $data['title'],
            'slug' => $this->uniqueSlug($data['title']),
            'excerpt' => $data['excerpt'] ?? null,
            'body' => $data['body'] ?? null,
            'category' => $data['category'] ?? 'General',
            'person_name' => $data['person_name'] ?? null,
            'source_links' => $data['source_links'] ?? [],
            'image_path' => $imagePath,
            'status' => 'draft',
            'author_id' => null,
            'published_at' => null,
        ]);
        $article->load('author:id,name,email');

        return response()->json([
            'message' => 'Article created as a draft.',
            'content' => $this->articlePayload($article, true),
        ], 201);
    }

    public function update(Request $request, string $content): JsonResponse
    {
        if ($denied = $this->contentManagementAccessDenied($request)) {
            return $denied;
        }

        $article = Article::findOrFail($content);
        $data = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'excerpt' => ['sometimes', 'nullable', 'string', 'max:65535'],
            'body' => ['sometimes', 'nullable', 'string', 'max:1000000'],
            'category' => ['sometimes', 'required', 'string', 'max:100'],
            'person_name' => ['sometimes', 'nullable', 'string', 'max:255'],
            'source_links' => ['sometimes', 'array', 'max:10'],
            'source_links.*' => ['required', 'url', 'max:2048'],
            'image' => ['sometimes', 'nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        if (isset($data['image'])) {
            $data['image_path'] = $data['image']->store('content', 'public');
            unset($data['image']);
        }
        unset($data['status']);
        if ($data === []) {
            throw ValidationException::withMessages([
                'content' => ['At least one editable article field is required.'],
            ]);
        }

        $article->fill($data)->save();
        $article->load('author:id,name,email');

        return response()->json([
            'message' => 'Article updated successfully.',
            'content' => $this->articlePayload($article, true),
        ]);
    }

    public function updateStatus(Request $request, string $content): JsonResponse
    {
        if ($denied = $this->contentManagementAccessDenied($request)) {
            return $denied;
        }

        $article = Article::findOrFail($content);
        $data = $request->validate([
            'status' => ['required', Rule::in(self::STATUSES)],
        ]);
        if (in_array($data['status'], ['approved', 'rejected', 'published'], true)
            && ! $this->canApproveContent($request->user())) {
            return response()->json([
                'message' => 'Your role is not authorized to approve or publish content.',
            ], 403);
        }

        $changed = $article->status !== $data['status'];
        if ($changed) {
            $article->status = $data['status'];
            if (in_array($data['status'], ['approved', 'rejected', 'published'], true)) {
                $article->reviewed_by_admin_id = $request->user()->id;
                $article->reviewed_at = now();
            }
            if ($data['status'] === 'published' && $article->published_at === null) {
                $article->published_at = now();
            }
            $article->save();
            NotificationDispatcher::contentStatusUpdated(
                $article,
                $data['status'],
                $request->user() instanceof Admin ? $request->user() : null
            );
        }
        $article->load('author:id,name,email');

        return response()->json([
            'message' => $changed
                ? 'Article status updated successfully.'
                : 'The article already has that status.',
            'content' => $this->articlePayload($article),
        ]);
    }

    private function articlePayload(Article $article, bool $includeBody = false): array
    {
        $payload = [
            'id' => $article->id,
            'title' => $article->title,
            'slug' => $article->slug,
            'excerpt' => $article->excerpt,
            'category' => $article->category,
            'person_name' => $article->person_name,
            'source_links' => $article->source_links ?? [],
            'image_url' => $article->image_path
                ? Storage::disk('public')->url($article->image_path)
                : null,
            'status' => $article->status,
            'author' => $article->author ? [
                'id' => $article->author->id,
                'name' => $article->author->name,
                'email' => $article->author->email,
            ] : null,
            'published_at' => $article->published_at?->toISOString(),
            'created_at' => $article->created_at?->toISOString(),
            'updated_at' => $article->updated_at?->toISOString(),
            'reviewed_at' => $article->reviewed_at?->toISOString(),
        ];

        if ($includeBody) {
            $payload['body'] = $article->body;
        }

        return $payload;
    }

    private function uniqueSlug(string $title): string
    {
        $base = Str::slug($title) ?: 'article';
        $slug = $base;
        $suffix = 2;

        while (Article::withTrashed()->where('slug', $slug)->exists()) {
            $slug = "{$base}-{$suffix}";
            $suffix++;
        }

        return $slug;
    }

    private function contentManagementAccessDenied(Request $request): ?JsonResponse
    {
        if (! AdminPermissions::allows(
            $request->user()->role?->slug,
            AdminPermissions::CONTENT_MANAGE
        )) {
            return response()->json([
                'message' => 'Your admin role cannot manage content.',
            ], 403);
        }

        return null;
    }

    private function canApproveContent(mixed $admin): bool
    {
        if (! $admin instanceof Admin) {
            return false;
        }

        $settings = SystemSetting::firstOrCreate([], [
            'platform_name' => 'JODO',
            'content_approver_role_slugs' => ['super-admin'],
        ]);
        $approverRoles = $settings->content_approver_role_slugs;

        return is_array($approverRoles)
            && in_array($admin->role?->slug, $approverRoles, true);
    }
}
