<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class User extends Authenticatable
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasApiTokens, HasFactory, Notifiable, SoftDeletes;

    public function notifications(): MorphMany
    {
        return $this->morphMany(Notification::class, 'notifiable')->latest();
    }

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'mobile',
        'password',
        'role_id',
        'account_status',
        'otp_phone',
        'mobile_verified_at',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    public function profile(): HasOne
    {
        return $this->hasOne(Profile::class);
    }

    public function role(): BelongsTo
    {
        return $this->belongsTo(Role::class);
    }

   
    public function communityMemberships(): HasMany
    {
        return $this->hasMany(CommunityMember::class);
    }

    public function communityMembership()
    {
    return $this->hasMany(CommunityMember::class);
    }

public function communities()
{
    return $this->belongsToMany(
        Community::class,
        'community_members',
        'user_id',
        'community_id'
    )->withPivot('id', 'joined_at');
}

    public function issues(): HasMany
    {
        return $this->hasMany(CivicIssue::class);
    }

    public function eventRegistrations(): HasMany
    {
        return $this->hasMany(EventRegistration::class);
    }


    public function communityMessages(): HasMany
{
    return $this->hasMany(CommunityMessage::class);


}

     public function communityJoinHistory(): HasMany
{
    return $this->hasMany(CommunityJoinHistory::class);
}

public function communityJoinPayments(): HasMany
{
    return $this->hasMany(CommunityJoinPayment::class);
}

public function latestCommunityJoinPayment(): HasOne
{
    return $this->hasOne(CommunityJoinPayment::class)->latestOfMany();
}
    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'mobile_verified_at' => 'datetime',
            'admin_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }
}
