<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('communities', function (Blueprint $table) {
            $table->foreignId('state_id')->nullable()->after('category')
                ->constrained('states')->nullOnDelete();
            $table->foreignId('district_id')->nullable()->after('state_id')
                ->constrained('districts')->nullOnDelete();
        });

        Schema::table('reports', function (Blueprint $table) {
            $table->foreignId('state_id')->nullable()->after('scope')
                ->constrained('states')->nullOnDelete();
            $table->foreignId('district_id')->nullable()->after('state_id')
                ->constrained('districts')->nullOnDelete();
            $table->foreignId('community_id')->nullable()->after('district_id')
                ->constrained('communities')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('communities', function (Blueprint $table) {
            $table->dropConstrainedForeignId('district_id');
            $table->dropConstrainedForeignId('state_id');
        });

        Schema::table('reports', function (Blueprint $table) {
            $table->dropConstrainedForeignId('community_id');
            $table->dropConstrainedForeignId('district_id');
            $table->dropConstrainedForeignId('state_id');
        });
    }
};
