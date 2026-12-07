
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('community_join_history', function (Blueprint $table) {
            $table->id();

            // User who joined the community
            $table->foreignId('user_id')
                ->constrained()
                ->cascadeOnDelete();

            // Community joined by the user
            $table->foreignId('community_id')
                ->constrained()
                ->cascadeOnDelete();

            // Related approved payment (null for first free join)
            $table->foreignId('payment_id')
                ->nullable()
                ->constrained('community_join_payments')
                ->nullOnDelete();

            $table->timestamp('joined_at');

            // Set when the user leaves the community
            $table->timestamp('left_at')->nullable();

            $table->timestamps();

            $table->index(['user_id', 'joined_at']);
            $table->index(['user_id', 'community_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('community_join_history');
    }
};
