
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            if (!Schema::hasColumn('events', 'category')) {
                $table->string('category', 100)->nullable();
            }

            if (!Schema::hasColumn('events', 'state_id')) {
                $table->foreignId('state_id')
                    ->nullable()
                    ->constrained('states')
                    ->nullOnDelete();
            }

            if (!Schema::hasColumn('events', 'district_id')) {
                $table->foreignId('district_id')
                    ->nullable()
                    ->constrained('districts')
                    ->nullOnDelete();
            }

            if (!Schema::hasColumn('events', 'venue')) {
                $table->string('venue')->nullable();
            }

            if (!Schema::hasColumn('events', 'image')) {
                $table->string('image')->nullable();
            }

            if (!Schema::hasColumn('events', 'created_by_admin_id')) {
                $table->foreignId('created_by_admin_id')
                    ->nullable()
                    ->constrained('admins')
                    ->nullOnDelete();
            }
        });
    }

   public function down(): void
{
    Schema::table('events', function (Blueprint $table) {
        if (Schema::hasColumn('events', 'created_by_admin_id')) {
            $table->dropForeign(['created_by_admin_id']);
            $table->dropColumn('created_by_admin_id');
        }

        if (Schema::hasColumn('events', 'category')) {
            $table->dropColumn('category');
        }
    });
}
};
