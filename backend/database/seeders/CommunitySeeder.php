<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class CommunitySeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $names = [
            'Kisan Jodo','Majdur Jodo','Yuva Jodo','Student Jodo','Mahila Jodo',
            'Teacher Jodo','Doctor Jodo','Adv Jodo','CA Jodo','CS Jodo','Engineer Jodo',
            'Professor Jodo','Nurse Jodo','Journalist Jodo','Media Jodo','Writer Jodo',
            'Poet Jodo','Artist Jodo','Actor Jodo','Filmmaker Jodo','Photographer Jodo',
            'Musician Jodo','Business Jodo','Vyapari Jodo','MSME Jodo','Startup Jodo',
            'Industrialist Jodo','Banker Jodo','Taxpayer Jodo','Economist Jodo','Architect Jodo',
            'IT Professional Jodo','Software Developer Jodo','Researcher Jodo','Scientist Jodo',
            'Police Jodo','Army Jodo','Ex-Servicemen Jodo','Railway Employee Jodo',
            'Government Employee Jodo','Driver Jodo','Transport Worker Jodo','Gig Worker Jodo',
            'Delivery Worker Jodo','Construction Worker Jodo','Domestic Worker Jodo',
            'Safai Karmchari Jodo','ASHA Worker Jodo','Anganwadi Jodo','Fisherman Jodo',
            'Dairy Farmer Jodo','Poultry Farmer Jodo','Goat Farmer Jodo','Tribal Farmer Jodo',
            'Organic Farmer Jodo','Farm Labour Jodo','Rural Youth Jodo','Urban Poor Jodo',
            'Slum Resident Jodo','Migrant Worker Jodo','Senior Citizen Jodo','Divyang Jodo',
            'Transgender Jodo','Dalit Jodo','OBC Jodo','Adivasi Jodo','Minority Jodo',
            'Student Leader Jodo','Sports Jodo','Sports Coach Jodo','NCC Jodo','NSS Jodo',
            'Library Jodo','Publisher Jodo','Translator Jodo','Social Worker Jodo','NGO Jodo',
            'Volunteer Jodo','RTI Activist Jodo','Environment Jodo','Climate Jodo',
            'Water Conservation Jodo','Forest Worker Jodo','Energy Worker Jodo','Tourism Jodo',
            'Hotel Restaurant Jodo','Retail Worker Jodo','Real Estate Jodo',
            'Insurance Professional Jodo','Legal Researcher Jodo','Mental Health Professional Jodo',
            'Counsellor Jodo','Yoga Teacher Jodo','Fitness Trainer Jodo','Parent Jodo',
            'Child Rights Jodo','Consumer Jodo','Cooperative Jodo','Religious Harmony Jodo',
            'Citizen Jodo',
        ];

        foreach ($names as $name) {
            \App\Models\Community::updateOrCreate(
                ['slug' => str($name)->slug()->toString()],
                ['name' => $name, 'status' => 'active']
            );
        }
    }
}
