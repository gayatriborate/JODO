<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('admins', function (Blueprint $table) {
            $table->string('username')->nullable()->unique()->after('email');

            $table->foreignId('state_id')
                ->nullable()->after('role_id')
                ->constrained('states')->nullOnDelete();

            $table->foreignId('district_id')
                ->nullable()->after('state_id')
                ->constrained('districts')->nullOnDelete();

            $table->foreignId('community_id')
                ->nullable()->after('district_id')
                ->constrained('communities')->nullOnDelete();

            $table->boolean('must_change_password')
                ->default(false)->after('status');

            $table->timestamp('password_changed_at')
                ->nullable()->after('must_change_password');

            $table->foreignId('created_by_admin_id')
                ->nullable()->after('password_changed_at')
                ->constrained('admins')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('admins', function (Blueprint $table) {
            $table->dropConstrainedForeignId('created_by_admin_id');
            $table->dropConstrainedForeignId('community_id');
            $table->dropConstrainedForeignId('district_id');
            $table->dropConstrainedForeignId('state_id');

            $table->dropUnique(['username']);

            $table->dropColumn([
                'username',
                'must_change_password',
                'password_changed_at',
            ]);
        });
    }
};
