<?php

namespace App\Jobs;

use App\Models\AiGenerationLog;
use App\Models\Form;
use App\Services\AiService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class GenerateAiForm implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public $logId;
    public $existingSchema;

    public function __construct(int $logId, ?array $existingSchema = null)
    {
        $this->logId = $logId;
        $this->existingSchema = $existingSchema;
    }

    public function handle(AiService $aiService): void
    {
        $log = AiGenerationLog::find($this->logId);
        if (!$log) return;

        $log->update(['status' => 'processing']);

        $response = $aiService->generateFormFields($log->prompt, $this->existingSchema);

        if ($response['success']) {
            $log->update([
                'status' => 'completed',
                'model' => $response['model'],
                'latency_ms' => $response['latency'],
                'prompt_tokens' => $response['prompt_tokens'],
                'completion_tokens' => $response['completion_tokens'],
                'attempts' => $response['attempts'],
                'result' => $response['fields']
            ]);

            // Save the schema to the actual form
            if ($log->form_id) {
                $form = Form::find($log->form_id);
                if ($form) {
                    $form->syncFieldsFromSchema(['fields' => $response['fields']]);
                }
            } else {
                // Generate a new form
                $form = $log->user->forms()->create([
                    'name' => 'Form: ' . str($log->prompt)->limit(30),
                    'description' => 'Generated from prompt: ' . $log->prompt,
                ]);
                $form->syncFieldsFromSchema(['fields' => $response['fields']]);
                $log->update(['form_id' => $form->id]);
            }
        } else {
            $log->update([
                'status' => 'failed',
                'error' => $response['error'],
                'attempts' => $response['attempts']
            ]);
        }
    }
}
