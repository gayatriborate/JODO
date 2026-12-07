<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class IssueUpdate extends Model
{
    protected $fillable = ['civic_issue_id', 'user_id', 'status', 'note'];

    public function issue(): BelongsTo
    {
        return $this->belongsTo(CivicIssue::class, 'civic_issue_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
