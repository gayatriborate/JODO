
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('otp_challenges', function (Blueprint $table) {
            $table->id();

            $table->string('email')->index();
            $table->string('purpose', 20);

            // OTP will always be stored as a hash
            $table->string('otp_hash');

            // Temporary registration information
            $table->json('payload')->nullable();

            // OTP validity
            $table->timestamp('expires_at');

            // Maximum 5 verification attempts
            $table->unsignedTinyInteger('attempts')->default(0);

            // Prevent OTP reuse
            $table->timestamp('consumed_at')->nullable();

            $table->timestamps();

            $table->index(['email', 'purpose']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('otp_challenges');
    }
};
