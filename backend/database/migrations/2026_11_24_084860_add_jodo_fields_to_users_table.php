<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('mobile', 20)->unique()->after('email');
            $table->foreignId('role_id')->nullable()->after('mobile')->constrained()->nullOnDelete();
            $table->string('account_status', 20)->default('active')->after('password')->index();
            $table->string('otp_phone', 20)->nullable()->after('account_status');
            $table->timestamp('mobile_verified_at')->nullable()->after('otp_phone');
            $table->softDeletes();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('role_id');
            $table->dropColumn([
                'mobile',
                'account_status',
                'otp_phone',
                'mobile_verified_at',
                'deleted_at',
            ]);
        });
    }
};
