<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\Storage;

class Community extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'name', 'slug', 'description', 'icon', 'image', 'category', 'featured', 'status',
        'state_id', 'district_id',
    ];

    protected $appends = ['image_url'];

    protected function casts(): array
    {
        return ['featured' => 'boolean'];
    }

    public function getImageUrlAttribute(): ?string
    {
        if (! $this->image) {
            return null;
        }

        return preg_match('/^https?:\/\//i', $this->image)
            ? $this->image
            : Storage::disk('public')->url($this->image);
    }

    public function memberships(): HasMany
    {
        return $this->hasMany(CommunityMember::class);
    }

    public function members(): HasManyThrough
    {
        return $this->hasManyThrough(User::class, CommunityMember::class, 'community_id', 'id', 'id', 'user_id');
    }

    public function coordinators(): HasMany
    {
        return $this->hasMany(CommunityCoordinator::class);
    }

    public function messages(): HasMany
    {
    return $this->hasMany(CommunityMessage::class);
    }
    
    public function joinHistory(): HasMany
    {
    return $this->hasMany(CommunityJoinHistory::class);
    }

    public function joinPayments(): HasMany
   {
    return $this->hasMany(CommunityJoinPayment::class);
   }

    public function state(): BelongsTo
    {
        return $this->belongsTo(State::class);
    }

    public function district(): BelongsTo
    {
        return $this->belongsTo(District::class);
    }
    
}
