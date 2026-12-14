<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('system_settings') && ! Schema::hasColumn('system_settings', 'contact_info')) {
            Schema::table('system_settings', function (Blueprint $table) {
                $table->json('contact_info')->nullable()->after('support_contact');
            });
        }

        if (! Schema::hasTable('contact_messages')) {
            Schema::create('contact_messages', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('name', 150);
                $table->string('email', 255);
                $table->string('phone', 30)->nullable();
                $table->string('subject', 200);
                $table->text('message');
                $table->string('status', 20)->default('new')->index();
                $table->boolean('is_read')->default(false)->index();
                $table->timestamp('read_at')->nullable();
                $table->string('ip_address', 45)->nullable()->index();
                $table->timestamps();

                $table->index(['email', 'created_at']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('contact_messages');

        if (Schema::hasTable('system_settings') && Schema::hasColumn('system_settings', 'contact_info')) {
            Schema::table('system_settings', function (Blueprint $table) {
                $table->dropColumn('contact_info');
            });
        }
    }
};
