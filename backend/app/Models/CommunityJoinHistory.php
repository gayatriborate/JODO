<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CommunityJoinHistory extends Model
{
    protected $table = 'community_join_history';

    protected $fillable = [
        'user_id',
        'community_id',
        'payment_id',
        'joined_at',
        'left_at',
    ];

    protected function casts(): array
    {
        return [
            'joined_at' => 'datetime',
            'left_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function community(): BelongsTo
    {
        return $this->belongsTo(Community::class);
    }

    public function payment(): BelongsTo
    {
        return $this->belongsTo(CommunityJoinPayment::class, 'payment_id');
    }
}
