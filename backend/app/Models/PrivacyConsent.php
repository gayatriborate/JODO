<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PrivacyConsent extends Model
{
    protected $fillable = [
        'user_id',
        'consent_type',
        'accepted',
        'accepted_at',
        'ip_address',
    ];
}
