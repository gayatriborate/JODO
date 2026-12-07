<?php

namespace App\Notifications;

use App\Models\CommunityJoinPayment;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class PaymentStatusNotification extends Notification
{
    use Queueable;

    public function __construct(
        private CommunityJoinPayment $payment,
        private string $status
    ) {
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toDatabase(object $notifiable): array
    {
        return [
            'message' => 'Your community payment was '.$this->status.'.',
            'payment_id' => $this->payment->id,
            'community_id' => $this->payment->community_id,
            'status' => $this->status,
            'rejection_reason' => $this->payment->rejection_reason,
        ];
    }
}
