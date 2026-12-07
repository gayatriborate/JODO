<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CommunityJoinPayment extends Model
{
    protected $fillable = [
        'user_id',
        'community_id',
        'amount',
        'payment_screenshot_path',
        'status',
        'reviewed_by_admin_id',
        'reviewed_at',
        'rejection_reason',
        'transaction_reference',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'reviewed_at' => 'datetime',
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

    public function reviewedByAdmin(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'reviewed_by_admin_id');
    }

    public function joinHistory()
    {
        return $this->hasOne(CommunityJoinHistory::class, 'payment_id');
    }
}
