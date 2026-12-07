<?php

namespace App\Notifications;

use App\Models\Announcement;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class CommunityAnnouncementNotification extends Notification
{
    use Queueable;

    public function __construct(private Announcement $announcement)
    {
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toDatabase(object $notifiable): array
    {
        return [
            'message' => 'New community announcement: '.$this->announcement->title,
            'community_id' => $this->announcement->community_id,
            'announcement_id' => $this->announcement->id,
        ];
    }
}
