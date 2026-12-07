<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('community_members', 'status')) {
            Schema::table('community_members', function (Blueprint $table) {
                $table->string('status')->default('active')->after('joined_at');
            });
        }

        DB::table('community_members')
            ->whereNull('status')
            ->orWhere('status', '')
            ->update(['status' => 'active']);
    }

    public function down(): void
    {
        if (Schema::hasColumn('community_members', 'status')) {
            Schema::table('community_members', function (Blueprint $table) {
                $table->dropColumn('status');
            });
        }
    }
};
