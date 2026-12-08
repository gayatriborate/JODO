<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Laravel\Sanctum\HasApiTokens;

class Admin extends Authenticatable
{
    use HasApiTokens, Notifiable;

    public function notifications(): MorphMany
    {
        return $this->morphMany(Notification::class, 'notifiable')->latest();
    }

    protected $fillable = [
    'name',
    'mobile_number',
    'email',
    'username',
    'password',
    'role_id',
    'state_id',
    'district_id',
    'community_id',
    'status',
    'must_change_password',
    'password_changed_at',
    'created_by_admin_id',
    'last_login_at',
];
    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'last_login_at' => 'datetime',
            'password_changed_at' => 'datetime',
            'must_change_password' => 'boolean',
        ];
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

    public function creator(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'created_by_admin_id');
    }

    public function role(): BelongsTo
    {
        return $this->belongsTo(Role::class);
    }

    public function communityPaymentSettings(): HasMany
    {
        return $this->hasMany(
            CommunityPaymentSetting::class,
            'updated_by_admin_id'
        );
    }

    public function reviewedCommunityPayments(): HasMany
    {
        return $this->hasMany(
            CommunityJoinPayment::class,
            'reviewed_by_admin_id'
        );
    }
}
