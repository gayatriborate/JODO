
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('community_payment_settings', function (Blueprint $table) {
            $table->id();

            // Fixed fee for every community join after the first free join
            $table->decimal('joining_fee', 10, 2)->default(1000.00);

            // Admin uploaded UPI QR image path
            $table->string('upi_qr_path')->nullable();

            // Admin who last updated the settings
            $table->foreignId('updated_by_admin_id')
                ->nullable()
                ->constrained('admins')
                ->nullOnDelete();

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('community_payment_settings');
    }
};
