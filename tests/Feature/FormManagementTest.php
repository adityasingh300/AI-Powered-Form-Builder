<?php

namespace Tests\Feature;

use App\Models\Form;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FormManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_can_create_update_duplicate_and_delete_form(): void
    {
        $user = User::factory()->create();

        $createResponse = $this->actingAs($user)->postJson('/api/forms', [
            'name'        => 'Customer Intake',
            'description' => 'Onboarding questions',
            'is_public'   => true,
            'webhook_url' => 'https://hooks.example.com/intake',
            'fields'      => [
                [
                    'name'     => 'full_name',
                    'label'    => 'Full Name',
                    'type'     => 'text',
                    'required' => true,
                ],
                [
                    'name'     => 'plan',
                    'label'    => 'Plan',
                    'type'     => 'dropdown',
                    'required' => true,
                    'options'  => ['Starter', 'Pro'],
                ],
            ],
        ]);

        $createResponse->assertCreated()
            ->assertJsonPath('name', 'Customer Intake')
            ->assertJsonPath('webhook_url', 'https://hooks.example.com/intake')
            ->assertJsonCount(2, 'fields')
            ->assertJsonCount(1, 'versions');

        $formId = $createResponse->json('id');

        $updateResponse = $this->actingAs($user)->putJson("/api/forms/{$formId}", [
            'name'        => 'Customer Intake v2',
            'description' => 'Updated description',
            'is_public'   => false,
            'webhook_url' => 'https://hooks.example.com/v2',
            'fields'      => [
                [
                    'name'              => 'email',
                    'label'             => 'Work Email',
                    'type'              => 'email',
                    'required'          => true,
                    'validation_rules'  => ['max' => 120],
                    'conditional_logic' => null,
                ],
            ],
        ]);

        $updateResponse->assertOk()
            ->assertJsonPath('name', 'Customer Intake v2')
            ->assertJsonPath('is_public', false)
            ->assertJsonPath('webhook_url', 'https://hooks.example.com/v2')
            ->assertJsonCount(1, 'fields')
            ->assertJsonCount(2, 'versions');

        $dupResponse = $this->actingAs($user)->postJson("/api/forms/{$formId}/duplicate");
        $dupResponse->assertCreated()
            ->assertJsonPath('name', 'Copy of Customer Intake v2')
            ->assertJsonCount(1, 'fields');

        $this->actingAs($user)->deleteJson("/api/forms/{$formId}")->assertNoContent();
        $this->assertDatabaseMissing('forms', ['id' => $formId]);
    }

    public function test_users_cannot_access_or_mutate_other_users_forms(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();

        $form = Form::create([
            'user_id'   => $owner->id,
            'name'      => 'Private Survey',
            'is_public' => false,
        ]);

        $this->actingAs($other)->getJson("/api/forms/{$form->id}")->assertForbidden();
        $this->actingAs($other)->putJson("/api/forms/{$form->id}", [
            'name'   => 'Hacked',
            'fields' => [],
        ])->assertForbidden();
        $this->actingAs($other)->deleteJson("/api/forms/{$form->id}")->assertForbidden();
        $this->actingAs($other)->postJson("/api/forms/{$form->id}/duplicate")->assertForbidden();
        $this->actingAs($other)->get("/forms/{$form->id}/edit")->assertForbidden();
        $this->actingAs($other)->get("/forms/{$form->id}/submissions")->assertForbidden();
        $this->actingAs($other)->get("/api/forms/{$form->id}/export")->assertForbidden();
    }

    public function test_public_token_route_serves_public_forms_and_blocks_private_forms(): void
    {
        $owner = User::factory()->create();
        $publicForm = Form::create([
            'user_id'   => $owner->id,
            'name'      => 'Public Share',
            'is_public' => true,
        ]);
        $privateForm = Form::create([
            'user_id'   => $owner->id,
            'name'      => 'Private Share',
            'is_public' => false,
        ]);

        $this->get("/f/{$publicForm->public_token}")->assertOk();
        $this->assertEquals(1, $publicForm->fresh()->views_count);

        $this->get("/f/{$privateForm->public_token}")->assertForbidden();
        $this->actingAs($owner)->get("/f/{$privateForm->public_token}")->assertOk();
    }

    public function test_unauthenticated_migration_backdoor_does_not_exist(): void
    {
        $this->getJson('/api/run-migrations')->assertNotFound();
    }
}
