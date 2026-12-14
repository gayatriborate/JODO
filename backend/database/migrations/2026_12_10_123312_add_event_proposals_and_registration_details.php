<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table): void {
            if (! Schema::hasColumn('events', 'approval_status')) {
                $table->string('approval_status', 30)->default('not_required')->index();
            }
            if (! Schema::hasColumn('events', 'approval_feedback')) {
                $table->text('approval_feedback')->nullable();
            }
            if (! Schema::hasColumn('events', 'submitted_at')) {
                $table->timestamp('submitted_at')->nullable();
            }
            if (! Schema::hasColumn('events', 'reviewed_at')) {
                $table->timestamp('reviewed_at')->nullable();
            }
            if (! Schema::hasColumn('events', 'reviewed_by_admin_id')) {
                $table->foreignId('reviewed_by_admin_id')
                    ->nullable()
                    ->constrained('admins')
                    ->nullOnDelete();
            }
        });

        Schema::table('event_registrations', function (Blueprint $table): void {
            if (! Schema::hasColumn('event_registrations', 'full_name')) {
                $table->string('full_name')->nullable();
            }
            if (! Schema::hasColumn('event_registrations', 'email')) {
                $table->string('email')->nullable();
            }
            if (! Schema::hasColumn('event_registrations', 'mobile')) {
                $table->string('mobile', 30)->nullable();
            }
            if (! Schema::hasColumn('event_registrations', 'city')) {
                $table->string('city', 150)->nullable();
            }
            if (! Schema::hasColumn('event_registrations', 'notes')) {
                $table->text('notes')->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::table('event_registrations', function (Blueprint $table): void {
            foreach (['full_name', 'email', 'mobile', 'city', 'notes'] as $column) {
                if (Schema::hasColumn('event_registrations', $column)) {
                    $table->dropColumn($column);
                }
            }
        });

        Schema::table('events', function (Blueprint $table): void {
            if (Schema::hasColumn('events', 'reviewed_by_admin_id')) {
                $table->dropConstrainedForeignId('reviewed_by_admin_id');
            }
            foreach (['approval_status', 'approval_feedback', 'submitted_at', 'reviewed_at'] as $column) {
                if (Schema::hasColumn('events', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
