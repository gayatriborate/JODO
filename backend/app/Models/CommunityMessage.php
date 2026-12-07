<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CommunityMessage extends Model
{
    protected $fillable = [
        'community_id',
        'user_id',
        'message',
        'client_key',
        'is_hidden',
        'moderation_reason',
        'hidden_by_admin_id',
        'hidden_at',
    ];

    public function community(): BelongsTo
    {
        return $this->belongsTo(Community::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function hiddenBy(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'hidden_by_admin_id');
    }
}