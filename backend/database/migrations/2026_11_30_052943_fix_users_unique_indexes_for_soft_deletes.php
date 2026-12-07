
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'sqlite') {
            DB::statement('DROP INDEX IF EXISTS users_email_unique');
            DB::statement('DROP INDEX IF EXISTS users_mobile_unique');
            DB::statement('CREATE UNIQUE INDEX users_active_email_unique ON users (email) WHERE deleted_at IS NULL');
            DB::statement('CREATE UNIQUE INDEX users_active_mobile_unique ON users (mobile) WHERE deleted_at IS NULL');
            return;
        }

        DB::statement('ALTER TABLE users DROP INDEX users_email_unique');
        DB::statement('ALTER TABLE users DROP INDEX users_mobile_unique');
        DB::statement("
            ALTER TABLE users
            ADD COLUMN active_email VARCHAR(255)
            GENERATED ALWAYS AS (IF(deleted_at IS NULL, email, NULL)) PERSISTENT,
            ADD COLUMN active_mobile VARCHAR(255)
            GENERATED ALWAYS AS (IF(deleted_at IS NULL, mobile, NULL)) PERSISTENT
        ");
        DB::statement('CREATE UNIQUE INDEX users_active_email_unique ON users (active_email)');
        DB::statement('CREATE UNIQUE INDEX users_active_mobile_unique ON users (active_mobile)');
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'sqlite') {
            DB::statement('DROP INDEX IF EXISTS users_active_email_unique');
            DB::statement('DROP INDEX IF EXISTS users_active_mobile_unique');
            DB::statement('CREATE UNIQUE INDEX users_email_unique ON users (email)');
            DB::statement('CREATE UNIQUE INDEX users_mobile_unique ON users (mobile)');
            return;
        }

        DB::statement('ALTER TABLE users DROP INDEX users_active_email_unique');
        DB::statement('ALTER TABLE users DROP INDEX users_active_mobile_unique');
        DB::statement('ALTER TABLE users DROP COLUMN active_email');
        DB::statement('ALTER TABLE users DROP COLUMN active_mobile');
        DB::statement('ALTER TABLE users ADD UNIQUE INDEX users_email_unique (email)');
        DB::statement('ALTER TABLE users ADD UNIQUE INDEX users_mobile_unique (mobile)');
    }
};
