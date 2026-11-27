<?php

namespace Database\Seeders;

use App\Models\Form;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database with a demo user, sample forms, and sample submissions.
     */
    public function run(): void
    {
        $user = User::firstOrCreate(
            ['email' => 'test@example.com'],
            [
                'name'              => 'Aditya Kumar',
                'password'          => Hash::make('password'),
                'email_verified_at' => now(),
            ]
        );

        if ($user->forms()->exists()) {
            return;
        }

        // 1. Sample Product Feedback Form with rich analytics data
        $feedbackForm = $user->forms()->create([
            'name'        => 'Product Feedback & NPS Survey',
            'description' => 'Help us improve your experience with FormCraft AI. Takes less than 60 seconds.',
            'is_public'   => true,
            'status'      => 'published',
            'views_count' => 42,
        ]);

        $feedbackForm->syncFieldsFromSchema([
            'fields' => [
                [
                    'name'  => 'survey_header',
                    'label' => 'Your Experience Matters',
                    'type'  => 'heading',
                ],
                [
                    'name'        => 'full_name',
                    'label'       => 'Full Name',
                    'type'        => 'text',
                    'required'    => true,
                    'placeholder' => 'Alex Rivera',
                ],
                [
                    'name'        => 'email',
                    'label'       => 'Work Email',
                    'type'        => 'email',
                    'required'    => true,
                    'placeholder' => 'alex@company.com',
                ],
                [
                    'name'     => 'plan_tier',
                    'label'    => 'Current Plan',
                    'type'     => 'dropdown',
                    'required' => true,
                    'options'  => ['Starter', 'Pro', 'Team', 'Enterprise'],
                ],
                [
                    'name'      => 'satisfaction_rating',
                    'label'     => 'Overall Satisfaction',
                    'type'      => 'rating',
                    'required'  => true,
                    'help_text' => 'Select 1 (Needs Work) to 5 (Love It)',
                ],
                [
                    'name'     => 'favorite_features',
                    'label'    => 'Favorite Features',
                    'type'     => 'checkbox',
                    'required' => false,
                    'options'  => ['AI Form Architect', 'Word/Excel Import', 'JSON Schema Sync', 'Webhooks & Analytics'],
                ],
                [
                    'name'              => 'improvement_notes',
                    'label'             => 'What could make FormCraft AI better for you?',
                    'type'              => 'textarea',
                    'required'          => false,
                    'placeholder'       => 'Share feature requests or feedback...',
                    'conditional_logic' => [
                        'field'    => 'satisfaction_rating',
                        'operator' => 'not_equals',
                        'value'    => '5',
                    ],
                ],
            ],
        ]);
        $feedbackForm->recordVersion('Initial seeded survey');

        $sampleSubmissions = [
            ['full_name' => 'Priya Sharma', 'email' => 'priya@acme.io', 'plan_tier' => 'Pro', 'satisfaction_rating' => 5, 'favorite_features' => ['AI Form Architect', 'Webhooks & Analytics']],
            ['full_name' => 'Liam Chen', 'email' => 'liam@northstar.dev', 'plan_tier' => 'Team', 'satisfaction_rating' => 5, 'favorite_features' => ['JSON Schema Sync', 'AI Form Architect']],
            ['full_name' => 'Sofia Martinez', 'email' => 'sofia@brightlabs.co', 'plan_tier' => 'Pro', 'satisfaction_rating' => 4, 'favorite_features' => ['Word/Excel Import'], 'improvement_notes' => 'Would love dark mode themes for public forms.'],
            ['full_name' => 'Noah Patel', 'email' => 'noah@finflow.org', 'plan_tier' => 'Enterprise', 'satisfaction_rating' => 5, 'favorite_features' => ['AI Form Architect', 'Word/Excel Import', 'Webhooks & Analytics']],
            ['full_name' => 'Emma Johnson', 'email' => 'emma@studio.design', 'plan_tier' => 'Starter', 'satisfaction_rating' => 4, 'favorite_features' => ['AI Form Architect'], 'improvement_notes' => 'More template presets on dashboard!'],
            ['full_name' => 'Rohan Verma', 'email' => 'rohan@cloudops.in', 'plan_tier' => 'Team', 'satisfaction_rating' => 5, 'favorite_features' => ['JSON Schema Sync', 'Webhooks & Analytics']],
        ];

        foreach ($sampleSubmissions as $idx => $payload) {
            $sub = $feedbackForm->submissions()->create([
                'data'       => $payload,
                'ip_address' => '127.0.0.1',
                'user_agent' => 'SeededDemo/1.0',
            ]);
            $sub->created_at = now()->subDays(5 - $idx);
            $sub->saveQuietly();
        }

        // 2. Sample Job Application Form showcasing conditional logic & file upload
        $hiringForm = $user->forms()->create([
            'name'        => 'Engineering Role Application',
            'description' => 'Apply for open engineering roles. Dynamic fields adapt to your experience.',
            'is_public'   => true,
            'status'      => 'published',
            'views_count' => 18,
        ]);

        $hiringForm->syncFieldsFromSchema([
            'fields' => [
                ['name' => 'applicant_section', 'label' => 'Candidate Details', 'type' => 'heading'],
                ['name' => 'candidate_name', 'label' => 'Full Name', 'type' => 'text', 'required' => true, 'placeholder' => 'Jane Doe'],
                ['name' => 'candidate_email', 'label' => 'Email Address', 'type' => 'email', 'required' => true, 'placeholder' => 'jane@example.com'],
                ['name' => 'phone', 'label' => 'Phone Number', 'type' => 'phone', 'required' => false, 'placeholder' => '+91 98765 43210'],
                ['name' => 'work_mode', 'label' => 'Preferred Work Mode', 'type' => 'radio', 'required' => true, 'options' => ['Remote', 'Hybrid', 'On-Site']],
                [
                    'name'              => 'relocation_ready',
                    'label'             => 'Open to Relocation?',
                    'type'              => 'radio',
                    'required'          => true,
                    'options'           => ['Yes', 'No'],
                    'conditional_logic' => ['field' => 'work_mode', 'operator' => 'equals', 'value' => 'On-Site'],
                ],
                ['name' => 'available_date', 'label' => 'Earliest Start Date', 'type' => 'date', 'required' => true],
                ['name' => 'resume', 'label' => 'Upload Resume (PDF/DOCX)', 'type' => 'file', 'required' => false, 'validation_rules' => ['file_types' => ['pdf', 'doc', 'docx']]],
            ],
        ]);
        $hiringForm->recordVersion('Initial seeded job application form');
    }
}
