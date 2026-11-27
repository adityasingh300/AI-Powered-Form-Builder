<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AiGenerationLog;
use App\Models\Form;
use App\Models\FormField;
use App\Models\FormVersion;
use App\Services\AiService;
use App\Services\DocumentImportService;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class FormController extends Controller
{
    public function index(Request $request)
    {
        return $request->user()
            ->forms()
            ->with('fields')
            ->withCount(['submissions', 'versions'])
            ->latest()
            ->get();
    }

    public function generate(Request $request, AiService $aiService)
    {
        $validated = $request->validate([
            'prompt'  => 'required|string|max:2000',
            'form_id' => 'nullable|integer|exists:forms,id',
            'fields'  => 'nullable|array',
        ]);

        $prompt = trim($validated['prompt']);
        $formId = $validated['form_id'] ?? null;
        $form = null;
        $existingSchema = null;

        if ($formId) {
            $form = Form::with('fields')->findOrFail($formId);
            if ($form->user_id !== $request->user()->id) {
                abort(403);
            }
            $existingSchema = !empty($validated['fields'])
                ? ['name' => $form->name, 'description' => $form->description, 'fields' => $validated['fields']]
                : $form->buildSchema();
        }

        $log = AiGenerationLog::create([
            'form_id' => $form?->id,
            'user_id' => $request->user()->id,
            'prompt'  => $prompt,
            'status'  => 'processing',
        ]);

        try {
            $response = $aiService->generateFormFields($prompt, $existingSchema);

            if (empty($response['success'])) {
                $log->update([
                    'status'   => 'failed',
                    'error'    => $response['error'] ?? 'AI generation failed',
                    'attempts' => $response['attempts'] ?? 1,
                ]);

                return response()->json([
                    'message' => 'AI generation failed: ' . ($response['error'] ?? 'Unknown error'),
                ], 502);
            }

            $fields = $response['fields'];

            if ($form) {
                $form->syncFieldsFromSchema(['fields' => $fields]);
                $form->recordVersion('AI refinement: ' . Str::limit($prompt, 60));
            } else {
                $form = $request->user()->forms()->create([
                    'name'        => $this->deriveFormTitleFromPrompt($prompt),
                    'description' => 'Generated from prompt: ' . Str::limit($prompt, 240),
                    'is_public'   => true,
                ]);
                $form->syncFieldsFromSchema(['fields' => $fields]);
                $form->recordVersion('Generated with AI');
            }

            $log->update([
                'form_id'           => $form->id,
                'status'            => 'completed',
                'model'             => $response['model'] ?? null,
                'latency_ms'        => $response['latency'] ?? null,
                'prompt_tokens'     => $response['prompt_tokens'] ?? null,
                'completion_tokens' => $response['completion_tokens'] ?? null,
                'attempts'          => $response['attempts'] ?? 1,
                'result'            => $fields,
            ]);

            $freshForm = $form->fresh(['fields', 'versions']);

            return response()->json([
                'form_id'    => $freshForm->id,
                'form'       => $freshForm,
                'fields'     => $freshForm->fields,
                'status'     => 'completed',
                'mode'       => $response['mode'] ?? 'gemini',
                'model'      => $response['model'] ?? null,
                'latency_ms' => $response['latency'] ?? null,
            ], 200);
        } catch (\Throwable $e) {
            $log->update([
                'status' => 'failed',
                'error'  => $e->getMessage(),
            ]);

            return response()->json([
                'message' => 'Server error during AI generation: ' . $e->getMessage(),
            ], 500);
        }
    }

    public function jobStatus(Request $request, int $id)
    {
        $log = AiGenerationLog::findOrFail($id);

        if ($log->user_id !== $request->user()->id) {
            abort(403);
        }

        return response()->json([
            'id'      => $log->id,
            'status'  => $log->status,
            'form_id' => $log->form_id,
            'error'   => $log->error,
            'result'  => $log->result,
        ]);
    }

    public function import(Request $request, DocumentImportService $importService)
    {
        $request->validate([
            'file' => 'required|file|mimes:xls,xlsx,csv,doc,docx|max:10240',
        ]);

        try {
            $result = $importService->parseFile($request->file('file'));
            $baseName = pathinfo($request->file('file')->getClientOriginalName(), PATHINFO_FILENAME);

            return response()->json([
                'fields' => $result['fields'],
                'mode'   => $result['mode'],
                'name'   => Str::title(str_replace(['_', '-'], ' ', $baseName)) ?: 'Imported Form',
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'message' => 'Failed to parse document: ' . $e->getMessage(),
            ], 422);
        }
    }

    public function store(Request $request)
    {
        $validated = $this->validateFormPayload($request, allowEmptyFields: true);

        $form = $request->user()->forms()->create([
            'name'        => $validated['name'],
            'description' => $validated['description'] ?? null,
            'is_public'   => $validated['is_public'] ?? true,
            'status'      => $validated['status'] ?? 'published',
            'webhook_url' => $validated['webhook_url'] ?? null,
        ]);

        $form->syncFieldsFromSchema(['fields' => $validated['fields'] ?? []]);
        $form->recordVersion('Initial form created');

        return response()->json($form->fresh(['fields', 'versions']), 201);
    }

    public function show(Request $request, Form $form)
    {
        if ($form->user_id !== $request->user()->id) {
            abort(403);
        }

        return $form->load(['fields', 'versions']);
    }

    public function update(Request $request, Form $form)
    {
        if ($form->user_id !== $request->user()->id) {
            abort(403);
        }

        $validated = $this->validateFormPayload($request, allowEmptyFields: true);

        $oldSchema = $form->buildSchema();

        $form->update([
            'name'        => $validated['name'],
            'description' => $validated['description'] ?? null,
            'is_public'   => $validated['is_public'] ?? $form->is_public,
            'status'      => $validated['status'] ?? $form->status,
            'webhook_url' => $validated['webhook_url'] ?? null,
        ]);

        $form->syncFieldsFromSchema(['fields' => $validated['fields'] ?? []]);
        $newSchema = $form->fresh('fields')->buildSchema();

        if (json_encode($oldSchema) !== json_encode($newSchema)) {
            $form->recordVersion($validated['change_summary'] ?? 'Saved via visual builder');
        }

        return response()->json($form->fresh(['fields', 'versions']));
    }

    public function duplicate(Request $request, Form $form)
    {
        if ($form->user_id !== $request->user()->id) {
            abort(403);
        }

        $form->load('fields');

        $copy = $request->user()->forms()->create([
            'name'        => Str::limit('Copy of ' . $form->name, 255, ''),
            'description' => $form->description,
            'is_public'   => $form->is_public,
            'status'      => $form->status,
            'webhook_url' => $form->webhook_url,
        ]);

        $copy->syncFieldsFromSchema([
            'fields' => $form->fields->map(fn(FormField $f) => $f->toSchemaArray())->all(),
        ]);
        $copy->recordVersion("Duplicated from {$form->name}");

        return response()->json($copy->fresh(['fields', 'versions'])->loadCount(['submissions', 'versions']), 201);
    }

    public function versions(Request $request, Form $form)
    {
        if ($form->user_id !== $request->user()->id) {
            abort(403);
        }

        return response()->json($form->versions()->get());
    }

    public function restoreVersion(Request $request, Form $form, FormVersion $version)
    {
        if ($form->user_id !== $request->user()->id) {
            abort(403);
        }
        if ($version->form_id !== $form->id) {
            abort(404);
        }

        $schema = is_array($version->schema) ? $version->schema : ['fields' => []];
        $form->syncFieldsFromSchema($schema);
        $form->recordVersion("Restored from v{$version->version_number}");

        return response()->json($form->fresh(['fields', 'versions']));
    }

    public function destroy(Request $request, Form $form)
    {
        if ($form->user_id !== $request->user()->id) {
            abort(403);
        }

        $form->delete();

        return response()->noContent();
    }

    /**
     * Validate form creation and update payloads uniformly.
     *
     * @return array<string, mixed>
     */
    private function validateFormPayload(Request $request, bool $allowEmptyFields = false): array
    {
        return $request->validate([
            'name'                       => 'required|string|max:255',
            'description'                => 'nullable|string|max:2000',
            'is_public'                  => 'sometimes|boolean',
            'status'                     => ['sometimes', 'string', Rule::in(['draft', 'published'])],
            'webhook_url'                => 'nullable|url|max:500',
            'change_summary'             => 'nullable|string|max:255',
            'fields'                     => $allowEmptyFields ? 'present|array' : 'required|array',
            'fields.*.label'             => 'required|string|max:255',
            'fields.*.type'              => ['required', 'string', Rule::in(FormField::FIELD_TYPES)],
            'fields.*.name'              => 'nullable|string|max:120',
            'fields.*.key'               => 'nullable|string|max:120',
            'fields.*.required'          => 'sometimes|boolean',
            'fields.*.is_required'       => 'sometimes|boolean',
            'fields.*.options'           => 'nullable|array',
            'fields.*.placeholder'       => 'nullable|string|max:255',
            'fields.*.help_text'         => 'nullable|string|max:1000',
            'fields.*.validation_rules'  => 'nullable|array',
            'fields.*.validation'        => 'nullable|array',
            'fields.*.conditional_logic' => 'nullable|array',
            'fields.*.show_if'           => 'nullable|array',
            'fields.*.order'             => 'nullable|integer',
        ]);
    }

    private function deriveFormTitleFromPrompt(string $prompt): string
    {
        $cleaned = trim((string) preg_replace('/^(create|build|generate|make)\s+(a|an|me\s+a|me\s+an)?\s*/i', '', $prompt));
        $title = Str::title(Str::limit($cleaned !== '' ? $cleaned : $prompt, 55, ''));

        return $title !== '' ? $title : 'AI Generated Form';
    }
}
