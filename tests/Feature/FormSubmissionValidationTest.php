<?php

namespace Tests\Feature;

use App\Models\Form;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class FormSubmissionValidationTest extends TestCase
{
    use RefreshDatabase;

    public function test_dynamic_validation_enforces_types_options_ratings_and_file_uploads(): void
    {
        Storage::fake('public');

        $user = User::factory()->create();
        $form = Form::create([
            'user_id'   => $user->id,
            'name'      => 'Validation Test Form',
            'is_public' => true,
        ]);

        $form->syncFieldsFromSchema([
            'fields' => [
                ['name' => 'heading_1', 'label' => 'Info', 'type' => 'heading'],
                ['name' => 'email', 'label' => 'Email', 'type' => 'email', 'required' => true],
                ['name' => 'rating', 'label' => 'Score', 'type' => 'rating', 'required' => true],
                ['name' => 'role', 'label' => 'Role', 'type' => 'dropdown', 'required' => true, 'options' => ['Dev', 'Designer']],
                ['name' => 'skills', 'label' => 'Skills', 'type' => 'checkbox', 'required' => true, 'options' => ['PHP', 'React']],
                ['name' => 'cv', 'label' => 'Resume', 'type' => 'file', 'required' => true, 'validation_rules' => ['file_types' => ['pdf']]],
            ],
        ]);

        // Invalid payload
        $badResponse = $this->postJson("/api/forms/{$form->id}/submissions", [
            'data' => [
                'email'  => 'not-an-email',
                'rating' => 10,
                'role'   => 'InvalidRole',
                'skills' => ['UnknownSkill'],
            ],
        ]);

        $badResponse->assertUnprocessable()
            ->assertJsonValidationErrors(['data.email', 'data.rating', 'data.role', 'data.skills.0', 'data.cv']);

        // Valid payload with PDF file
        $goodResponse = $this->post("/api/forms/{$form->id}/submissions", [
            'data' => [
                'email'  => 'aditya@example.com',
                'rating' => 5,
                'role'   => 'Dev',
                'skills' => ['PHP', 'React'],
                'cv'     => UploadedFile::fake()->create('resume.pdf', 100, 'application/pdf'),
            ],
        ], ['Accept' => 'application/json']);

        $goodResponse->assertCreated();
        $this->assertDatabaseCount('form_submissions', 1);
    }

    public function test_conditional_logic_skips_required_validation_when_field_is_hidden(): void
    {
        $user = User::factory()->create();
        $form = Form::create([
            'user_id'   => $user->id,
            'name'      => 'Conditional Form',
            'is_public' => true,
        ]);

        $form->syncFieldsFromSchema([
            'fields' => [
                [
                    'name'     => 'work_mode',
                    'label'    => 'Work Mode',
                    'type'     => 'radio',
                    'required' => true,
                    'options'  => ['Remote', 'On-Site'],
                ],
                [
                    'name'              => 'office_city',
                    'label'             => 'Preferred Office City',
                    'type'              => 'text',
                    'required'          => true,
                    'conditional_logic' => [
                        'field'    => 'work_mode',
                        'operator' => 'equals',
                        'value'    => 'On-Site',
                    ],
                ],
            ],
        ]);

        // Hidden field (`Remote`) -> office_city is NOT required
        $this->postJson("/api/forms/{$form->id}/submissions", [
            'data' => [
                'work_mode' => 'Remote',
            ],
        ])->assertCreated();

        // Visible field (`On-Site`) -> office_city IS required
        $this->postJson("/api/forms/{$form->id}/submissions", [
            'data' => [
                'work_mode' => 'On-Site',
            ],
        ])->assertUnprocessable()->assertJsonValidationErrors(['data.office_city']);
    }

    public function test_private_form_rejects_public_submissions(): void
    {
        $user = User::factory()->create();
        $form = Form::create([
            'user_id'   => $user->id,
            'name'      => 'Closed Form',
            'is_public' => false,
        ]);

        $this->postJson("/api/forms/{$form->id}/submissions", [
            'data' => ['note' => 'hello'],
        ])->assertForbidden();
    }
}
