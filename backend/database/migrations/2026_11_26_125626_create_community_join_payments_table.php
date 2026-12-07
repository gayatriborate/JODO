
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('community_join_payments', function (Blueprint $table) {
            $table->id();

            // User who submitted the payment
            $table->foreignId('user_id')
                ->constrained()
                ->cascadeOnDelete();

            // Community the user wants to join
            $table->foreignId('community_id')
                ->constrained()
                ->cascadeOnDelete();

            // Fee amount at the time of payment submission
            $table->decimal('amount', 10, 2);

            // Uploaded payment screenshot
            $table->string('payment_screenshot_path');

            // Payment review status
            $table->enum('status', [
                'pending',
                'approved',
                'rejected',
            ])->default('pending');

            // Admin who reviewed the payment
            $table->foreignId('reviewed_by_admin_id')
                ->nullable()
                ->constrained('admins')
                ->nullOnDelete();

            $table->timestamp('reviewed_at')->nullable();

            // Optional reason when payment is rejected
            $table->text('rejection_reason')->nullable();

            // Prevent accidental duplicate payment records
            $table->string('transaction_reference')->nullable();

            $table->timestamps();

            $table->index(['user_id', 'community_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('community_join_payments');
    }
};
