
<?php

namespace Database\Seeders;

use App\Models\Admin;
use App\Models\Role;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $initial = config('jodo.initial_admin', []);

        $name = trim((string) ($initial['name'] ?? ''));

        $username = strtolower(
            trim((string) ($initial['username'] ?? ''))
        );

        $email = strtolower(
            trim((string) ($initial['email'] ?? ''))
        );

        $password = (string) ($initial['password'] ?? '');

        // Never create a predictable default administrator account.
        if (
            $name === '' ||
            $username === '' ||
            $email === '' ||
            strlen($password) < 12
        ) {
            $this->command?->warn(
                'Initial Super Admin not created. Set JODO_INITIAL_ADMIN_NAME, USERNAME, EMAIL and a 12+ character PASSWORD in .env, then run AdminSeeder.'
            );

            return;
        }

        $role = Role::where('slug', 'super-admin')->firstOrFail();

        $admin = Admin::firstOrNew([
            'email' => $email
        ]);

        if (!$admin->exists) {
            $admin->fill([
                'name' => $name,
                'username' => $username,
                'password' => Hash::make($password),
                'role_id' => $role->id,
                'status' => 'active',
                'must_change_password' => false,
                'password_changed_at' => now(),
            ])->save();

            $this->command?->info(
                'Initial Super Admin created.'
            );

            return;
        }

        if (!$admin->username) {
            $admin->username = $username;
            $admin->save();
        }

        $this->command?->info(
            'An administrator with this email already exists; its password and role were not changed.'
        );
    }
}
