<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class State extends Model
{
    protected $fillable = ['name', 'code', 'type', 'is_active'];

    public function districts()
    {
        return $this->hasMany(District::class);
    }
}
