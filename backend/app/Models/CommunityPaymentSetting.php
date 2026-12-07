<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CommunityPaymentSetting extends Model
{
    protected $fillable = [
        'joining_fee',
        'upi_qr_path',
        'updated_by_admin_id',
    ];

    protected function casts(): array
    {
        return [
            'joining_fee' => 'decimal:2',
        ];
    }

    public function updatedByAdmin(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'updated_by_admin_id');
    }
}
