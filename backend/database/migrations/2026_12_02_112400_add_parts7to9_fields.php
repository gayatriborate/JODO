<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->foreignId('state_id')->nullable()->after('community_id')->constrained('states')->nullOnDelete();
            $table->foreignId('district_id')->nullable()->after('state_id')->constrained('districts')->nullOnDelete();
            $table->string('venue')->nullable()->after('district_id');
            $table->string('image')->nullable()->after('venue');
            $table->timestamp('cancelled_at')->nullable()->after('ends_at');
        });

        Schema::table('announcements', function (Blueprint $table) {
            $table->foreignId('state_id')->nullable()->after('community_id')->constrained('states')->nullOnDelete();
            $table->foreignId('district_id')->nullable()->after('state_id')->constrained('districts')->nullOnDelete();
            $table->timestamp('expires_at')->nullable()->after('published_at');
        });

        Schema::table('community_messages', function (Blueprint $table) {
            $table->boolean('is_hidden')->default(false)->after('message');
            $table->text('moderation_reason')->nullable()->after('is_hidden');
            $table->foreignId('hidden_by_admin_id')->nullable()->after('moderation_reason')
                ->constrained('admins')->nullOnDelete();
            $table->timestamp('hidden_at')->nullable()->after('hidden_by_admin_id');
        });

        Schema::table('system_settings', function (Blueprint $table) {
            $table->boolean('paid_community_joining_enabled')->default(true)->after('allow_community_creation');
        });

        Schema::table('community_messages', function (Blueprint $table) {
            $table->string('client_key', 100)->nullable()->after('message');
            $table->unique(['community_id', 'user_id', 'client_key'], 'community_messages_client_unique');
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropConstrainedForeignId('district_id');
            $table->dropConstrainedForeignId('state_id');
            $table->dropColumn(['venue', 'image', 'cancelled_at']);
        });
        Schema::table('announcements', function (Blueprint $table) {
            $table->dropConstrainedForeignId('district_id');
            $table->dropConstrainedForeignId('state_id');
            $table->dropColumn('expires_at');
        });
        Schema::table('community_messages', function (Blueprint $table) {
            $table->dropUnique('community_messages_client_unique');
            $table->dropColumn('client_key');
            $table->dropConstrainedForeignId('hidden_by_admin_id');
            $table->dropColumn(['is_hidden', 'moderation_reason', 'hidden_at']);
        });
        Schema::table('system_settings', function (Blueprint $table) {
            $table->dropColumn('paid_community_joining_enabled');
        });
    }
};
