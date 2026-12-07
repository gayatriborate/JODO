<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Report extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'title',
        'description',
        'scope',
        'status',
        'methodology',
        'data_sources',
        'file_path',
        'published_at',
        'state_id',
        'district_id',
        'community_id',
    ];

    protected function casts(): array
    {
        return ['published_at' => 'datetime'];
    }

    public function state(): BelongsTo
    {
        return $this->belongsTo(State::class);
    }

    public function district(): BelongsTo
    {
        return $this->belongsTo(District::class);
    }

    public function community(): BelongsTo
    {
        return $this->belongsTo(Community::class);
    }
}
