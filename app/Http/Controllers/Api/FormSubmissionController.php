<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\SendFormWebhook;
use App\Models\Form;
use App\Models\FormField;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class FormSubmissionController extends Controller
{
    public function index(Request $request, Form $form)
    {
        if ($form->user_id !== $request->user()->id) {
            abort(403);
        }

        $query = $form->submissions()->latest();

        $search = trim((string) $request->query('search', ''));
        if ($search !== '') {
            $query->where('data', 'LIKE', '%' . $search . '%');
        }

        return $query->paginate(20)->withQueryString();
    }

    public function export(Request $request, Form $form)
    {
        if ($form->user_id !== $request->user()->id) {
            abort(403);
        }

        $query = $form->submissions()->oldest();
        $search = trim((string) $request->query('search', ''));
        if ($search !== '') {
            $query->where('data', 'LIKE', '%' . $search . '%');
        }

        $submissions = $query->get();
        $fields = $form->fields()->get();

        $headers = [
            'Content-Type'        => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="' . str($form->name)->slug() . '-submissions.csv"',
            'Pragma'              => 'no-cache',
            'Cache-Control'       => 'must-revalidate, post-check=0, pre-check=0',
            'Expires'             => '0',
        ];

        $callback = function () use ($submissions, $fields) {
            $file = fopen('php://output', 'w');

            $headerRow = ['ID', 'Submitted At'];
            foreach ($fields as $field) {
                if ($field->type !== 'heading') {
                    $headerRow[] = self::sanitizeCsvCell($field->label);
                }
            }
            fputcsv($file, $headerRow);

            foreach ($submissions as $submission) {
                $row = [
                    $submission->id,
                    $submission->created_at?->toDateTimeString() ?? '',
                ];

                $data = is_string($submission->data)
                    ? (json_decode($submission->data, true) ?? [])
                    : ($submission->data ?? []);

                foreach ($fields as $field) {
                    if ($field->type === 'heading') {
                        continue;
                    }
                    $val = $data[$field->key] ?? $data[$field->name] ?? '';
                    if (is_array($val)) {
                        $val = implode(', ', $val);
                    } elseif (is_bool($val)) {
                        $val = $val ? 'Yes' : 'No';
                    }
                    $row[] = self::sanitizeCsvCell((string) $val);
                }
                fputcsv($file, $row);
            }

            fclose($file);
        };

        return response()->stream($callback, 200, $headers);
    }

    public function store(Request $request, Form $form)
    {
        if (!$form->is_public && (!$request->user() || $request->user()->id !== $form->user_id)) {
            abort(403, 'This form is currently private and not accepting submissions.');
        }

        $form->load('fields');
        $fields = $form->fields;
        $rawData = $request->input('data', []);
        if (!is_array($rawData)) {
            $rawData = [];
        }

        $rules = [];
        $visibleFieldKeys = [];

        foreach ($fields as $field) {
            if ($field->type === 'heading') {
                continue;
            }

            if (!$this->isFieldVisible($field, $rawData)) {
                continue;
            }

            $visibleFieldKeys[$field->key] = true;
            $fieldRules = [$field->is_required ? 'required' : 'nullable'];
            $customRules = is_array($field->validation_rules) ? $field->validation_rules : [];

            switch ($field->type) {
                case 'email':
                    $fieldRules[] = 'email';
                    break;
                case 'number':
                    $fieldRules[] = 'numeric';
                    if (isset($customRules['min'])) {
                        $fieldRules[] = 'min:' . $customRules['min'];
                    }
                    if (isset($customRules['max'])) {
                        $fieldRules[] = 'max:' . $customRules['max'];
                    }
                    break;
                case 'rating':
                    $fieldRules[] = 'integer';
                    $fieldRules[] = 'min:1';
                    $fieldRules[] = 'max:5';
                    break;
                case 'date':
                    $fieldRules[] = 'date';
                    break;
                case 'phone':
                    $fieldRules[] = 'string';
                    $fieldRules[] = 'max:30';
                    break;
                case 'dropdown':
                case 'radio':
                    $fieldRules[] = 'string';
                    if (!empty($field->options) && is_array($field->options)) {
                        $fieldRules[] = Rule::in($field->options);
                    }
                    break;
                case 'checkbox':
                    $fieldRules[] = 'array';
                    if ($field->is_required) {
                        $fieldRules[] = 'min:1';
                    }
                    if (!empty($field->options) && is_array($field->options)) {
                        $rules['data.' . $field->key . '.*'] = ['string', Rule::in($field->options)];
                    }
                    break;
                case 'file':
                    $fieldRules[] = 'file';
                    $fieldRules[] = 'max:5120';
                    if (!empty($customRules['file_types']) && is_array($customRules['file_types'])) {
                        $fieldRules[] = 'mimes:' . implode(',', $customRules['file_types']);
                    }
                    break;
                default:
                    $fieldRules[] = 'string';
                    if (isset($customRules['min'])) {
                        $fieldRules[] = 'min:' . (int) $customRules['min'];
                    }
                    if (isset($customRules['max'])) {
                        $fieldRules[] = 'max:' . (int) $customRules['max'];
                    }
                    break;
            }

            if (!empty($customRules['regex']) && is_string($customRules['regex']) && !in_array($field->type, ['file', 'checkbox'], true)) {
                $pattern = '/' . str_replace('/', '\/', $customRules['regex']) . '/';
                if (@preg_match($pattern, '') !== false) {
                    $fieldRules[] = 'regex:' . $pattern;
                }
            }

            $rules['data.' . $field->key] = $fieldRules;
        }

        $validated = $request->validate($rules);
        $validatedData = $validated['data'] ?? [];
        $dataToStore = [];

        foreach ($fields as $field) {
            if ($field->type === 'heading' || !isset($visibleFieldKeys[$field->key])) {
                continue;
            }

            if ($field->type === 'file') {
                if ($request->hasFile("data.{$field->key}")) {
                    $path = $request->file("data.{$field->key}")->store('submissions', 'public');
                    $dataToStore[$field->key] = $path;
                }
            } elseif (array_key_exists($field->key, $validatedData)) {
                $dataToStore[$field->key] = $validatedData[$field->key];
            }
        }

        $submission = $form->submissions()->create([
            'data'       => $dataToStore,
            'ip_address' => $request->ip(),
            'user_agent' => $request->userAgent(),
        ]);

        if (!empty($form->webhook_url)) {
            SendFormWebhook::dispatch($form->webhook_url, [
                'event'         => 'form.submitted',
                'form_id'       => $form->id,
                'form_name'     => $form->name,
                'submission_id' => $submission->id,
                'data'          => $dataToStore,
                'submitted_at'  => $submission->created_at?->toIso8601String(),
            ]);
        }

        return response()->json($submission, 201);
    }

    /**
     * Evaluate a field's conditional_logic (`show_if`) rule against submitted values.
     *
     * @param  array<string, mixed>  $rawData
     */
    private function isFieldVisible(FormField $field, array $rawData): bool
    {
        $logic = $field->conditional_logic;
        if (empty($logic) || !is_array($logic) || empty($logic['field'])) {
            return true;
        }

        $targetVal = $rawData[$logic['field']] ?? null;
        $expected = (string) ($logic['value'] ?? '');
        $operator = (string) ($logic['operator'] ?? 'equals');

        $isNotEmpty = is_array($targetVal)
            ? count(array_filter($targetVal, fn($v) => trim((string) $v) !== '')) > 0
            : trim((string) $targetVal) !== '';

        if ($operator === 'not_empty') {
            return $isNotEmpty;
        }

        if (is_array($targetVal)) {
            $strValues = array_map(fn($v) => strtolower(trim((string) $v)), $targetVal);
            $expLower = strtolower(trim($expected));
            return match ($operator) {
                'equals', 'contains' => in_array($expLower, $strValues, true),
                'not_equals'         => !in_array($expLower, $strValues, true),
                default              => true,
            };
        }

        $actualLower = strtolower(trim((string) $targetVal));
        $expLower = strtolower(trim($expected));

        return match ($operator) {
            'equals'     => $actualLower === $expLower,
            'not_equals' => $actualLower !== $expLower,
            'contains'   => $expLower !== '' && str_contains($actualLower, $expLower),
            default      => true,
        };
    }

    /**
     * Neutralize spreadsheet formula injection characters (=, +, -, @, tab, CR) on CSV export.
     */
    private static function sanitizeCsvCell(string $value): string
    {
        if ($value !== '' && in_array($value[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'" . $value;
        }
        return $value;
    }
}
