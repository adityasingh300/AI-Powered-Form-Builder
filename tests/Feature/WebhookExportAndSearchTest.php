<?php

namespace Tests\Feature;

use App\Jobs\SendFormWebhook;
use App\Models\Form;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class WebhookExportAndSearchTest extends TestCase
{
    use RefreshDatabase;

    public function test_webhook_job_is_dispatched_on_submission(): void
    {
        Queue::fake();

        $user = User::factory()->create();
        $form = Form::create([
            'user_id'     => $user->id,
            'name'        => 'Lead Capture',
            'is_public'   => true,
            'webhook_url' => 'https://hooks.example.com/leads',
        ]);
        $form->syncFieldsFromSchema([
            'fields' => [
                ['name' => 'full_name', 'label' => 'Full Name', 'type' => 'text', 'required' => true],
            ],
        ]);

        $this->postJson("/api/forms/{$form->id}/submissions", [
            'data' => ['full_name' => 'Aditya Kumar'],
        ])->assertCreated();

        Queue::assertPushed(SendFormWebhook::class, function (SendFormWebhook $job) use ($form) {
            return $job->url === 'https://hooks.example.com/leads'
                && $job->payload['event'] === 'form.submitted'
                && $job->payload['form_id'] === $form->id
                && $job->payload['data']['full_name'] === 'Aditya Kumar';
        });
    }

    public function test_submissions_search_and_csv_export_neutralizes_formula_injection(): void
    {
        $user = User::factory()->create();
        $form = Form::create([
            'user_id'   => $user->id,
            'name'      => 'Security Export Form',
            'is_public' => true,
        ]);
        $form->syncFieldsFromSchema([
            'fields' => [
                ['name' => 'name', 'label' => 'Name', 'type' => 'text', 'required' => true],
                ['name' => 'plan', 'label' => 'Plan', 'type' => 'dropdown', 'required' => false, 'options' => ['Free', 'Pro']],
            ],
        ]);

        $form->submissions()->create(['data' => ['name' => 'Alice', 'plan' => 'Pro']]);
        $form->submissions()->create(['data' => ['name' => '=CMD("calc")', 'plan' => 'Free']]);

        // Search endpoint filters rows
        $searchRes = $this->actingAs($user)->getJson("/api/forms/{$form->id}/submissions?search=Alice");
        $searchRes->assertOk()->assertJsonCount(1, 'data');

        // Analytics summary spans full dataset
        $analytics = $form->analyticsSummary();
        $this->assertEquals(2, $analytics['total_submissions']);
        $this->assertEquals('plan', $analytics['choice_distributions'][0]['key']);

        // CSV Export escapes leading formula characters (=)
        $exportRes = $this->actingAs($user)->get("/api/forms/{$form->id}/export");
        $exportRes->assertOk();
        $csvBody = $exportRes->streamedContent();
        $this->assertStringContainsString("'=CMD(\"\"calc\"\")", $csvBody);
    }
}
