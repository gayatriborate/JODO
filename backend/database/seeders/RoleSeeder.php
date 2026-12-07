<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class RoleSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        foreach ([
            'Super Admin',
            'National Administrator',
            'State Administrator',
            'District Administrator',
            'Community Coordinator',
            'Content Moderator',
            'Registered Citizen',
        ] as $name) {
            \App\Models\Role::updateOrCreate(
                ['slug' => str($name)->slug()->toString()],
                ['name' => $name]
            );
        }
    }
}
