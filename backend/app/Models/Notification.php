<?php

namespace App\Models;

use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Str;

class Notification extends DatabaseNotification
{
    protected $table = 'notifications';

    protected $keyType = 'int';

    public $incrementing = true;

    protected static function booted(): void
    {
        static::creating(function (Notification $notification): void {
            $rawId = $notification->getAttributes()['id'] ?? null;

            if ($rawId !== null && ! is_numeric($rawId)) {
                if (empty($notification->getAttributes()['uuid']) && is_string($rawId) && Str::isUuid($rawId)) {
                    $notification->uuid = $rawId;
                }
                $notification->offsetUnset('id');
            }

            if (empty($notification->getAttributes()['uuid'])) {
                $notification->uuid = (string) Str::uuid();
            }
        });
    }
}
