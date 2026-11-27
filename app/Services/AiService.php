<?php

namespace App\Services;

use App\Models\FormField;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class AiService
{
    /**
     * Generate or modify form fields based on a natural language prompt.
     * Uses Google Gemini when configured, or falls back to the built-in smart architect.
     *
     * @return array<string, mixed>
     */
    public function generateFormFields(string $prompt, ?array $existingSchema = null): array
    {
        $apiKeys = $this->resolveApiKeys();
        if (empty($apiKeys)) {
            return $this->generateLocally($prompt, $existingSchema);
        }

        $systemPrompt = $this->buildSystemPrompt($existingSchema);
        $model = (string) config('services.gemini.model', 'gemini-2.5-flash');
        $lastError = null;
        $attempt = 0;

        foreach ($apiKeys as $apiKey) {
            $attempt++;
            try {
                $start = microtime(true);
                $url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent";

                $response = Http::timeout(30)
                    ->withHeaders([
                        'Content-Type'   => 'application/json',
                        'x-goog-api-key' => $apiKey,
                    ])
                    ->post($url, [
                        'contents' => [
                            [
                                'parts' => [
                                    ['text' => $systemPrompt . "\n\nUser Request: " . $prompt],
                                ],
                            ],
                        ],
                        'generationConfig' => [
                            'responseMimeType' => 'application/json',
                            'temperature'      => 0.2,
                        ],
                    ]);

                $latency = (int) round((microtime(true) - $start) * 1000);

                if ($response->successful()) {
                    $text = (string) $response->json('candidates.0.content.parts.0.text', '');
                    $parsedFields = $this->extractFieldsFromResponse($text);

                    if ($parsedFields !== null) {
                        return [
                            'success'           => true,
                            'fields'            => $this->normalizeFieldList($parsedFields),
                            'model'             => $model,
                            'mode'              => 'gemini',
                            'latency'           => $latency,
                            'prompt_tokens'     => $response->json('usageMetadata.promptTokenCount'),
                            'completion_tokens' => $response->json('usageMetadata.candidatesTokenCount'),
                            'attempts'          => $attempt,
                        ];
                    }

                    $lastError = 'AI response was not a valid JSON array of form fields.';
                } else {
                    $lastError = 'API Error (' . $response->status() . '): ' . Str::limit($response->body(), 300);
                }
            } catch (\Throwable $e) {
                $lastError = $e->getMessage();
            }
        }

        return [
            'success'  => false,
            'error'    => $lastError ?? 'AI generation failed.',
            'attempts' => $attempt,
        ];
    }

    /**
     * @return list<string>
     */
    private function resolveApiKeys(): array
    {
        $raw = (string) (config('services.gemini.api_key') ?? '');
        if ($raw === '') {
            return [];
        }

        return array_values(array_filter(array_map('trim', explode(',', $raw)), fn($k) => $k !== ''));
    }

    private function buildSystemPrompt(?array $existingSchema): string
    {
        $allowedTypes = implode(', ', FormField::FIELD_TYPES);
        $prompt = "You are an expert form architect. Generate or modify a form schema based on the user's request.
Output ONLY a valid JSON array of field objects. Do NOT wrap it in markdown or add prose.
Each field object supports:
- 'name': unique snake_case identifier
- 'label': clear human-readable label
- 'type': one of [{$allowedTypes}]
- 'required': boolean
- 'options': array of strings (required for dropdown, radio, checkbox)
- 'placeholder': optional string
- 'help_text': optional string
- 'validation_rules': optional object with any of {min, max, regex, file_types}
- 'conditional_logic': optional object {field, operator (equals|not_equals|contains|not_empty), value}";

        if ($existingSchema) {
            $prompt .= "\n\nYou are MODIFYING an existing form. Current schema:\n"
                . json_encode($existingSchema)
                . "\n\nApply the user's requested changes while preserving existing fields unless asked to remove/modify them, and return the FULL updated array.";
        } else {
            $prompt .= "\n\nYou are CREATING a completely new form.";
        }

        return $prompt;
    }

    /**
     * Extract a JSON array of fields defensively, stripping markdown code fences if present.
     *
     * @return list<array<string, mixed>>|null
     */
    private function extractFieldsFromResponse(string $text): ?array
    {
        $cleaned = trim(str_replace(['```json', '```'], '', $text));
        $decoded = json_decode($cleaned, true);

        if (is_array($decoded) && isset($decoded['fields']) && is_array($decoded['fields'])) {
            $decoded = $decoded['fields'];
        }

        if (!is_array($decoded) || !array_is_list($decoded)) {
            if (preg_match('/\[.*\]/s', $cleaned, $matches)) {
                $decoded = json_decode($matches[0], true);
            }
        }

        if (!is_array($decoded)) {
            return null;
        }

        return array_values(array_filter($decoded, 'is_array'));
    }

    /**
     * Normalize all generated fields so every returned schema is DB & UI ready.
     *
     * @param  array<int, array<string, mixed>>  $fields
     * @return list<array<string, mixed>>
     */
    private function normalizeFieldList(array $fields): array
    {
        $usedKeys = [];
        $normalized = [];

        foreach (array_values($fields) as $order => $fieldData) {
            $attrs = FormField::normalizeAttributes($fieldData, $order, $usedKeys);
            $normalized[] = [
                'name'              => $attrs['key'],
                'key'               => $attrs['key'],
                'label'             => $attrs['label'],
                'type'              => $attrs['type'],
                'required'          => $attrs['is_required'],
                'options'           => $attrs['options'],
                'placeholder'       => $attrs['placeholder'],
                'help_text'         => $attrs['help_text'],
                'validation_rules'  => $attrs['validation_rules'],
                'conditional_logic' => $attrs['conditional_logic'],
                'order'             => $attrs['order'],
            ];
        }

        return $normalized;
    }

    /**
     * Deterministic local smart-architect fallback when no Gemini API key is configured.
     * Supports both generating domain-aware templates and modifying existing schemas.
     *
     * @return array<string, mixed>
     */
    private function generateLocally(string $prompt, ?array $existingSchema = null): array
    {
        $start = microtime(true);
        $lower = strtolower(trim($prompt));

        if ($existingSchema && !empty($existingSchema['fields'])) {
            $fields = $this->modifySchemaLocally($lower, $prompt, $existingSchema['fields']);
        } else {
            $fields = $this->createSchemaLocally($lower, $prompt);
        }

        return [
            'success'           => true,
            'fields'            => $this->normalizeFieldList($fields),
            'model'             => 'local-smart-architect',
            'mode'              => 'local_fallback',
            'latency'           => max(1, (int) round((microtime(true) - $start) * 1000)),
            'prompt_tokens'     => null,
            'completion_tokens' => null,
            'attempts'          => 1,
        ];
    }

    /**
     * @param  array<int, array<string, mixed>>  $currentFields
     * @return array<int, array<string, mixed>>
     */
    private function modifySchemaLocally(string $lower, string $rawPrompt, array $currentFields): array
    {
        $fields = $currentFields;

        // Handle "remove <label>"
        if (preg_match('/\b(?:remove|delete|drop)\s+(?:the\s+)?([a-z0-9 _-]+?)(?:\s+field)?$/i', $rawPrompt, $m)) {
            $target = strtolower(trim($m[1]));
            $fields = array_values(array_filter($fields, function ($f) use ($target) {
                $label = strtolower((string) ($f['label'] ?? ''));
                $key = strtolower((string) ($f['key'] ?? $f['name'] ?? ''));
                return !str_contains($label, $target) && !str_contains($key, str_replace(' ', '_', $target));
            }));
            return $fields;
        }

        // Handle "make <field> required / optional"
        if (preg_match('/\bmake\s+(?:the\s+)?([a-z0-9 _-]+?)\s+(required|optional)\b/i', $rawPrompt, $m)) {
            $target = strtolower(trim($m[1]));
            $makeRequired = strtolower($m[2]) === 'required';
            foreach ($fields as &$f) {
                $label = strtolower((string) ($f['label'] ?? ''));
                $key = strtolower((string) ($f['key'] ?? $f['name'] ?? ''));
                if (str_contains($label, $target) || str_contains($key, str_replace(' ', '_', $target))) {
                    $f['required'] = $makeRequired;
                }
            }
            return $fields;
        }

        // Handle "add <something>"
        $additionText = preg_replace('/^(?:please\s+)?(?:add|include|append)\s+(?:a|an|the)?\s*/i', '', trim($rawPrompt));
        $guessed = $this->inferSingleFieldFromPhrase($additionText ?: $rawPrompt);
        $fields[] = $guessed;

        return $fields;
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function createSchemaLocally(string $lower, string $rawPrompt): array
    {
        if (preg_match('/\b(job|career|hiring|applicant|application|recruit|resume|candidate)\b/', $lower)) {
            return [
                ['name' => 'candidate_details', 'label' => 'Candidate Information', 'type' => 'heading'],
                ['name' => 'full_name', 'label' => 'Full Name', 'type' => 'text', 'required' => true, 'placeholder' => 'Jane Doe'],
                ['name' => 'email', 'label' => 'Email Address', 'type' => 'email', 'required' => true, 'placeholder' => 'jane@example.com'],
                ['name' => 'phone', 'label' => 'Phone Number', 'type' => 'phone', 'required' => true, 'placeholder' => '+1 (555) 123-4567'],
                ['name' => 'role', 'label' => 'Position Applied For', 'type' => 'dropdown', 'required' => true, 'options' => ['Frontend Engineer', 'Backend Engineer', 'Full-Stack Developer', 'Product Designer']],
                ['name' => 'experience_years', 'label' => 'Years of Experience', 'type' => 'number', 'required' => true, 'validation_rules' => ['min' => 0, 'max' => 50]],
                ['name' => 'resume', 'label' => 'Resume / CV', 'type' => 'file', 'required' => true, 'help_text' => 'PDF or DOCX up to 5MB', 'validation_rules' => ['file_types' => ['pdf', 'doc', 'docx']]],
                ['name' => 'cover_note', 'label' => 'Why do you want to join us?', 'type' => 'textarea', 'required' => false, 'placeholder' => 'Share a brief summary of your achievements...'],
            ];
        }

        if (preg_match('/\b(event|bootcamp|workshop|conference|seminar|registration|webinar|hackathon)\b/', $lower)) {
            return [
                ['name' => 'attendee_info', 'label' => 'Attendee Registration', 'type' => 'heading'],
                ['name' => 'full_name', 'label' => 'Full Name', 'type' => 'text', 'required' => true, 'placeholder' => 'Alex Rivera'],
                ['name' => 'email', 'label' => 'Email Address', 'type' => 'email', 'required' => true, 'placeholder' => 'alex@example.com'],
                ['name' => 'phone', 'label' => 'Phone Number', 'type' => 'phone', 'required' => false, 'placeholder' => '+1 555 019 2834'],
                ['name' => 'attendance_mode', 'label' => 'Attendance Mode', 'type' => 'radio', 'required' => true, 'options' => ['In-Person', 'Virtual Livestream']],
                ['name' => 'dietary_restrictions', 'label' => 'Dietary Preferences', 'type' => 'text', 'required' => false, 'placeholder' => 'Vegetarian, Vegan, Gluten-Free, etc.', 'conditional_logic' => ['field' => 'attendance_mode', 'operator' => 'equals', 'value' => 'In-Person']],
                ['name' => 'tracks', 'label' => 'Interested Tracks', 'type' => 'checkbox', 'required' => true, 'options' => ['AI & Machine Learning', 'Full-Stack Web', 'Cloud & DevOps', 'UI/UX Design']],
                ['name' => 'preferred_date', 'label' => 'Preferred Session Date', 'type' => 'date', 'required' => true],
            ];
        }

        if (preg_match('/\b(feedback|survey|review|satisfaction|nps|rating|evaluation)\b/', $lower)) {
            return [
                ['name' => 'feedback_header', 'label' => 'Customer Experience Survey', 'type' => 'heading'],
                ['name' => 'respondent_name', 'label' => 'Your Name', 'type' => 'text', 'required' => false, 'placeholder' => 'Optional'],
                ['name' => 'email', 'label' => 'Email Address', 'type' => 'email', 'required' => false, 'placeholder' => 'you@example.com'],
                ['name' => 'overall_rating', 'label' => 'Overall Experience Rating', 'type' => 'rating', 'required' => true, 'help_text' => 'Rate from 1 (Poor) to 5 (Excellent)'],
                ['name' => 'recommend', 'label' => 'Would you recommend us to a colleague?', 'type' => 'radio', 'required' => true, 'options' => ['Definitely', 'Probably', 'Not Sure', 'No']],
                ['name' => 'best_aspects', 'label' => 'What stood out most?', 'type' => 'checkbox', 'required' => false, 'options' => ['Ease of Use', 'Performance', 'Customer Support', 'Value for Money']],
                ['name' => 'improvement_notes', 'label' => 'How can we improve?', 'type' => 'textarea', 'required' => false, 'placeholder' => 'Tell us what would make your experience 5-star...'],
            ];
        }

        if (preg_match('/\b(bug|issue|ticket|incident|support|helpdesk)\b/', $lower)) {
            return [
                ['name' => 'issue_header', 'label' => 'Bug & Support Ticket', 'type' => 'heading'],
                ['name' => 'reporter_email', 'label' => 'Reporter Email', 'type' => 'email', 'required' => true, 'placeholder' => 'user@company.com'],
                ['name' => 'summary', 'label' => 'Issue Summary', 'type' => 'text', 'required' => true, 'placeholder' => 'Brief title of the problem'],
                ['name' => 'severity', 'label' => 'Severity Level', 'type' => 'dropdown', 'required' => true, 'options' => ['Low', 'Medium', 'High', 'Critical']],
                ['name' => 'steps_to_reproduce', 'label' => 'Steps to Reproduce', 'type' => 'textarea', 'required' => true, 'placeholder' => '1. Go to...\n2. Click on...\n3. Observe error'],
                ['name' => 'screenshot', 'label' => 'Screenshot or Log File', 'type' => 'file', 'required' => false],
            ];
        }

        // Generic keyword-driven builder for custom prompts
        $fields = [
            ['name' => 'section_overview', 'label' => Str::title(Str::limit($rawPrompt, 42, '')), 'type' => 'heading'],
            ['name' => 'full_name', 'label' => 'Full Name', 'type' => 'text', 'required' => true, 'placeholder' => 'Enter your full name'],
            ['name' => 'email', 'label' => 'Email Address', 'type' => 'email', 'required' => true, 'placeholder' => 'name@example.com'],
        ];

        $keywordMap = [
            'phone|mobile|contact' => ['name' => 'phone', 'label' => 'Phone Number', 'type' => 'phone', 'required' => false, 'placeholder' => '+1 (555) 000-0000'],
            'date|schedule|birthday' => ['name' => 'preferred_date', 'label' => 'Preferred Date', 'type' => 'date', 'required' => true],
            'file|upload|document|attachment' => ['name' => 'attachment', 'label' => 'Upload Document', 'type' => 'file', 'required' => false],
            'rating|star|score' => ['name' => 'rating', 'label' => 'Rating', 'type' => 'rating', 'required' => true],
            'budget|amount|price|quantity|age' => ['name' => 'quantity', 'label' => 'Amount / Quantity', 'type' => 'number', 'required' => false],
            'category|department|option|plan' => ['name' => 'category', 'label' => 'Category', 'type' => 'dropdown', 'required' => true, 'options' => ['General', 'Sales', 'Technical', 'Partnership']],
        ];

        foreach ($keywordMap as $pattern => $fieldDef) {
            if (preg_match('/\b(' . $pattern . ')\b/', $lower)) {
                $fields[] = $fieldDef;
            }
        }

        $fields[] = ['name' => 'notes', 'label' => 'Additional Details', 'type' => 'textarea', 'required' => false, 'placeholder' => 'Share any extra details here...'];

        return $fields;
    }

    /**
     * @return array<string, mixed>
     */
    private function inferSingleFieldFromPhrase(string $phrase): array
    {
        $clean = trim($phrase, " .?!\"'");
        $lower = strtolower($clean);
        $required = str_contains($lower, 'required') || str_contains($lower, 'mandatory');
        $label = trim((string) preg_replace('/\b(required|mandatory|optional)\b/i', '', $clean));
        $label = Str::title($label !== '' ? $label : 'Custom Field');

        $type = 'text';
        $options = null;
        if (str_contains($lower, 'email')) {
            $type = 'email';
        } elseif (str_contains($lower, 'phone') || str_contains($lower, 'mobile')) {
            $type = 'phone';
        } elseif (str_contains($lower, 'date') || str_contains($lower, 'dob')) {
            $type = 'date';
        } elseif (str_contains($lower, 'rating') || str_contains($lower, 'star')) {
            $type = 'rating';
        } elseif (str_contains($lower, 'file') || str_contains($lower, 'resume') || str_contains($lower, 'upload')) {
            $type = 'file';
        } elseif (str_contains($lower, 'number') || str_contains($lower, 'age') || str_contains($lower, 'salary')) {
            $type = 'number';
        } elseif (str_contains($lower, 'dropdown') || str_contains($lower, 'select')) {
            $type = 'dropdown';
            $options = ['Option 1', 'Option 2', 'Option 3'];
        } elseif (str_contains($lower, 'radio') || str_contains($lower, 'choice')) {
            $type = 'radio';
            $options = ['Yes', 'No'];
        } elseif (str_contains($lower, 'checkbox')) {
            $type = 'checkbox';
            $options = ['Choice A', 'Choice B'];
        } elseif (str_contains($lower, 'comment') || str_contains($lower, 'bio') || str_contains($lower, 'description') || str_contains($lower, 'message')) {
            $type = 'textarea';
        }

        return [
            'name'     => Str::slug($label, '_'),
            'label'    => $label,
            'type'     => $type,
            'required' => $required,
            'options'  => $options,
        ];
    }
}
