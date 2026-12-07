<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Step 1: Add a normal index for the foreign key
        Schema::table('community_members', function (Blueprint $table) {
            $table->index('user_id', 'community_members_user_id_index');
        });

        // Step 2: Drop the old unique index
        Schema::table('community_members', function (Blueprint $table) {
            $table->dropUnique('community_members_user_id_unique');
        });

        // Step 3: Allow one user to join multiple communities
        Schema::table('community_members', function (Blueprint $table) {
            $table->unique(
                ['user_id', 'community_id'],
                'community_members_user_community_unique'
            );
        });
    }

    public function down(): void
    {
        Schema::table('community_members', function (Blueprint $table) {
            $table->dropUnique(
                'community_members_user_community_unique'
            );
        });

        Schema::table('community_members', function (Blueprint $table) {
            $table->unique(
                'user_id',
                'community_members_user_id_unique'
            );
        });

        Schema::table('community_members', function (Blueprint $table) {
            $table->dropIndex('community_members_user_id_index');
        });
    }
};
