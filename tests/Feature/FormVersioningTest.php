<?php

namespace Tests\Feature;

use App\Models\Form;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FormVersioningTest extends TestCase
{
    use RefreshDatabase;

    public function test_versions_are_created_on_changes_and_can_be_restored(): void
    {
        $user = User::factory()->create();

        $createRes = $this->actingAs($user)->postJson('/api/forms', [
            'name'   => 'Versioned Form',
            'fields' => [
                ['name' => 'first_name', 'label' => 'First Name', 'type' => 'text', 'required' => true],
            ],
        ]);
        $formId = $createRes->json('id');

        // Saving identical schema does NOT create a redundant version
        $this->actingAs($user)->putJson("/api/forms/{$formId}", [
            'name'   => 'Versioned Form',
            'fields' => [
                ['name' => 'first_name', 'label' => 'First Name', 'type' => 'text', 'required' => true],
            ],
        ])->assertOk()->assertJsonCount(1, 'versions');

        // Updating fields creates v2
        $v2Res = $this->actingAs($user)->putJson("/api/forms/{$formId}", [
            'name'   => 'Versioned Form',
            'fields' => [
                ['name' => 'first_name', 'label' => 'First Name', 'type' => 'text', 'required' => true],
                ['name' => 'email', 'label' => 'Email', 'type' => 'email', 'required' => true],
            ],
        ]);
        $v2Res->assertOk()->assertJsonCount(2, 'versions')->assertJsonCount(2, 'fields');

        $versions = $this->actingAs($user)->getJson("/api/forms/{$formId}/versions")->assertOk()->json();
        $v1 = collect($versions)->firstWhere('version_number', 1);
        $this->assertNotNull($v1);

        // Restore v1 -> fields revert to 1 field and v3 snapshot is recorded
        $restoreRes = $this->actingAs($user)->postJson("/api/forms/{$formId}/versions/{$v1['id']}/restore");
        $restoreRes->assertOk()
            ->assertJsonCount(1, 'fields')
            ->assertJsonPath('fields.0.key', 'first_name')
            ->assertJsonCount(3, 'versions');
    }

    public function test_cannot_restore_version_belonging_to_different_form(): void
    {
        $user = User::factory()->create();
        $formA = Form::create(['user_id' => $user->id, 'name' => 'Form A']);
        $formB = Form::create(['user_id' => $user->id, 'name' => 'Form B']);
        $versionB = $formB->recordVersion('B v1');

        $this->actingAs($user)
            ->postJson("/api/forms/{$formA->id}/versions/{$versionB->id}/restore")
            ->assertNotFound();
    }
}
