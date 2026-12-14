<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('system_settings', 'logo_path')) {
            Schema::table('system_settings', function (Blueprint $table): void {
                $table->string('logo_path')->nullable()->after('platform_name');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('system_settings', 'logo_path')) {
            Schema::table('system_settings', function (Blueprint $table): void {
                $table->dropColumn('logo_path');
            });
        }
    }
};
