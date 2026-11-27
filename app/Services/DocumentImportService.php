<?php

namespace App\Services;

use App\Models\FormField;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use PhpOffice\PhpSpreadsheet\IOFactory as ExcelIOFactory;
use PhpOffice\PhpWord\IOFactory as WordIOFactory;

class DocumentImportService
{
    protected AiService $aiService;

    public function __construct(AiService $aiService)
    {
        $this->aiService = $aiService;
    }

    /**
     * Parse an uploaded Word or Excel/CSV file into normalized form field definitions.
     *
     * @return array{fields: list<array<string, mixed>>, mode: string}
     */
    public function parseFile(UploadedFile $file): array
    {
        $extension = strtolower((string) $file->getClientOriginalExtension());
        $rawFields = [];

        if (in_array($extension, ['xls', 'xlsx', 'csv'], true)) {
            $rawFields = $this->parseSpreadsheet($file);
        } elseif (in_array($extension, ['doc', 'docx'], true)) {
            $rawFields = $this->parseWord($file);
        } else {
            throw new \InvalidArgumentException("Unsupported file format: .{$extension}");
        }

        if (empty($rawFields)) {
            throw new \RuntimeException('No recognizable form fields were detected in this document.');
        }

        return $this->refineWithAiOrHeuristics($rawFields);
    }

    /**
     * Extract headers and sample row values from spreadsheets / CSV files.
     *
     * @return list<array<string, mixed>>
     */
    private function parseSpreadsheet(UploadedFile $file): array
    {
        $spreadsheet = ExcelIOFactory::load($file->getPathname());
        $worksheet = $spreadsheet->getActiveSheet();

        $highestColumn = $worksheet->getHighestDataColumn();
        $highestRow = min(20, (int) $worksheet->getHighestDataRow());
        $headers = [];

        foreach ($worksheet->getRowIterator(1, 1) as $row) {
            $cellIterator = $row->getCellIterator('A', $highestColumn);
            $cellIterator->setIterateOnlyExistingCells(false);
            foreach ($cellIterator as $colIndex => $cell) {
                $value = trim((string) $cell->getFormattedValue());
                if ($value !== '') {
                    $headers[$colIndex] = $value;
                }
            }
        }

        if (empty($headers)) {
            return [];
        }

        // Collect sample column values from rows 2..20 for deterministic type inference.
        $samplesByColumn = [];
        if ($highestRow >= 2) {
            foreach ($worksheet->getRowIterator(2, $highestRow) as $row) {
                $cellIterator = $row->getCellIterator('A', $highestColumn);
                $cellIterator->setIterateOnlyExistingCells(false);
                foreach ($cellIterator as $colIndex => $cell) {
                    if (!isset($headers[$colIndex])) {
                        continue;
                    }
                    $val = trim((string) $cell->getFormattedValue());
                    if ($val !== '') {
                        $samplesByColumn[$colIndex][] = $val;
                    }
                }
            }
        }

        $usedKeys = [];
        $fields = [];
        $order = 0;

        foreach ($headers as $colIndex => $rawLabel) {
            $fields[] = $this->inferFieldDeterministically(
                $rawLabel,
                $samplesByColumn[$colIndex] ?? [],
                $order++,
                $usedKeys
            );
        }

        return $fields;
    }

    /**
     * Extract potential field prompts recursively from Word paragraphs, text runs, lists, and tables.
     *
     * @return list<array<string, mixed>>
     */
    private function parseWord(UploadedFile $file): array
    {
        $fields = [];
        $usedKeys = [];

        try {
            $phpWord = WordIOFactory::load($file->getPathname());
            $lines = [];

            foreach ($phpWord->getSections() as $section) {
                foreach ($section->getElements() as $element) {
                    $this->collectWordElementLines($element, $lines);
                }
            }

            $order = 0;
            $seenLabels = [];

            foreach ($lines as $rawLine) {
                $line = trim((string) preg_replace('/\s+/', ' ', $rawLine));
                if ($line === '' || mb_strlen($line) > 160) {
                    continue;
                }

                // Recognize prompt lines ending with ":" or "?" or containing blank placeholder underscores
                $looksLikePrompt = preg_match('/[:\?]\s*(\*+)?$/', $line)
                    || str_contains($line, '___')
                    || str_ends_with($line, '*')
                    || preg_match('/\(([^)]{2,60})\)\s*$/', $line);

                if (!$looksLikePrompt) {
                    continue;
                }

                $cleanLabel = trim((string) preg_replace('/[_\s]+$/', '', $line));
                $cleanLabel = rtrim($cleanLabel, ':?');
                if ($cleanLabel === '' || isset($seenLabels[strtolower($cleanLabel)])) {
                    continue;
                }
                $seenLabels[strtolower($cleanLabel)] = true;

                $fields[] = $this->inferFieldDeterministically($cleanLabel, [], $order++, $usedKeys);
            }
        } catch (\Throwable $e) {
            Log::error('Word parsing error: ' . $e->getMessage());
            throw new \RuntimeException('Unable to read Word document: ' . $e->getMessage(), 0, $e);
        }

        return $fields;
    }

    /**
     * Recursively extract readable text lines from PhpWord elements including tables & TextRuns.
     *
     * @param  list<string>  $lines
     */
    private function collectWordElementLines(object $element, array &$lines): void
    {
        if (method_exists($element, 'getRows')) {
            foreach ($element->getRows() as $row) {
                $cellTexts = [];
                foreach ($row->getCells() as $cell) {
                    $cellLines = [];
                    foreach ($cell->getElements() as $cellEl) {
                        $this->collectWordElementLines($cellEl, $cellLines);
                    }
                    $joined = trim(implode(' ', $cellLines));
                    if ($joined !== '') {
                        $cellTexts[] = $joined;
                    }
                }
                if (!empty($cellTexts)) {
                    // First cell in a 2-column form table is typically the field prompt
                    $lines[] = count($cellTexts) >= 2 && str_contains($cellTexts[1], '_')
                        ? $cellTexts[0] . ':'
                        : $cellTexts[0];
                }
            }
            return;
        }

        if (method_exists($element, 'getElements')) {
            $buffer = '';
            foreach ($element->getElements() as $child) {
                if (method_exists($child, 'getText')) {
                    $text = $child->getText();
                    if (is_string($text)) {
                        $buffer .= $text;
                    }
                } elseif (is_object($child)) {
                    $this->collectWordElementLines($child, $lines);
                }
            }
            if (trim($buffer) !== '') {
                $lines[] = $buffer;
            }
            return;
        }

        if (method_exists($element, 'getTextObject')) {
            $textObj = $element->getTextObject();
            if (is_object($textObj)) {
                $this->collectWordElementLines($textObj, $lines);
                return;
            }
        }

        if (method_exists($element, 'getText')) {
            $text = $element->getText();
            if (is_string($text) && trim($text) !== '') {
                $lines[] = $text;
            }
        }
    }

    /**
     * Deterministically infer field type, required flag, and options from label + sample values.
     *
     * @param  list<string>        $samples
     * @param  array<string, int>  $usedKeys
     * @return array<string, mixed>
     */
    private function inferFieldDeterministically(string $rawLabel, array $samples, int $order, array &$usedKeys): array
    {
        $required = false;
        $label = trim($rawLabel);

        if (str_contains($label, '*') || preg_match('/\(\s*required\s*\)/i', $label)) {
            $required = true;
            $label = trim((string) preg_replace('/\*|\(\s*required\s*\)/i', '', $label));
        }

        $options = null;
        // Extract inline choice options like "Priority (Low / Medium / High)" or "Role [Admin, Editor]"
        if (preg_match('/[\(\[]([^\)\]]*(?:\/|,|;)[^\)\]]*)[\)\]]\s*$/', $label, $match)) {
            $parsedOpts = array_values(array_filter(
                array_map('trim', preg_split('/\s*[\/,;]\s*/', $match[1]) ?: []),
                fn($o) => $o !== ''
            ));
            if (count($parsedOpts) >= 2 && count($parsedOpts) <= 10) {
                $options = $parsedOpts;
                $label = trim(substr($label, 0, strpos($label, $match[0])));
            }
        }

        $lower = strtolower($label);
        $type = 'text';

        if ($options !== null) {
            $type = count($options) <= 3 ? 'radio' : 'dropdown';
        } elseif ($this->allSamplesMatch($samples, fn($v) => filter_var($v, FILTER_VALIDATE_EMAIL) !== false)
            || preg_match('/\b(email|e-mail)\b/', $lower)) {
            $type = 'email';
        } elseif (preg_match('/\b(phone|mobile|tel|contact number|whatsapp)\b/', $lower)) {
            $type = 'phone';
        } elseif ($this->allSamplesMatch($samples, fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) === 1)
            || preg_match('/\b(date|dob|birthday|deadline|start_date|end_date)\b/', $lower)) {
            $type = 'date';
        } elseif (preg_match('/\b(rating|stars|satisfaction|nps)\b/', $lower)) {
            $type = 'rating';
        } elseif (preg_match('/\b(file|upload|resume|cv|attachment|portfolio|document|photo|image)\b/', $lower)) {
            $type = 'file';
        } elseif ($this->allSamplesMatch($samples, fn($v) => is_numeric($v))
            || preg_match('/\b(age|amount|price|salary|quantity|count|years|score|zip|postal)\b/', $lower)) {
            $type = 'number';
        } elseif (preg_match('/\b(comments?|description|bio|summary|message|notes?|feedback|address|details?|reason)\b/', $lower)
            || (!empty($samples) && max(array_map('mb_strlen', $samples)) > 80)) {
            $type = 'textarea';
        } elseif (count($samples) >= 3) {
            $distinct = array_values(array_unique($samples));
            if (count($distinct) >= 2 && count($distinct) <= 6 && count($distinct) < count($samples)) {
                $type = 'dropdown';
                $options = $distinct;
            }
        }

        $attrs = FormField::normalizeAttributes([
            'label'    => $label,
            'name'     => Str::slug($label, '_'),
            'type'     => $type,
            'required' => $required,
            'options'  => $options,
        ], $order, $usedKeys);

        return [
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

    /**
     * @param  list<string>            $samples
     * @param  callable(string): bool  $predicate
     */
    private function allSamplesMatch(array $samples, callable $predicate): bool
    {
        if (empty($samples)) {
            return false;
        }
        foreach ($samples as $sample) {
            if (!$predicate($sample)) {
                return false;
            }
        }
        return true;
    }

    /**
     * When Gemini AI is configured, refine deterministic fields with AI; otherwise return deterministic inference.
     *
     * @param  list<array<string, mixed>>  $rawFields
     * @return array{fields: list<array<string, mixed>>, mode: string}
     */
    private function refineWithAiOrHeuristics(array $rawFields): array
    {
        $hasApiKey = trim((string) config('services.gemini.api_key', '')) !== '';
        if (!$hasApiKey) {
            return [
                'fields' => $rawFields,
                'mode'   => 'deterministic',
            ];
        }

        $prompt = "I deterministically extracted these form fields from a document:\n"
            . json_encode($rawFields)
            . "\n\nRefine each field's 'type', 'required' boolean, 'options' (for dropdown/radio/checkbox), 'placeholder', and 'help_text'. Preserve original order and field names. Return ONLY the JSON array.";

        $response = $this->aiService->generateFormFields($prompt);

        if (!empty($response['success']) && !empty($response['fields'])) {
            $inferred = collect($response['fields'])->keyBy('name');
            $usedKeys = [];
            $merged = [];

            foreach (array_values($rawFields) as $order => $field) {
                $aiField = $inferred->get($field['name']) ?? [];
                $attrs = FormField::normalizeAttributes(array_merge($field, [
                    'type'        => $aiField['type'] ?? $field['type'],
                    'required'    => $aiField['required'] ?? $field['required'],
                    'options'     => !empty($aiField['options']) ? $aiField['options'] : ($field['options'] ?? null),
                    'placeholder' => $aiField['placeholder'] ?? $field['placeholder'] ?? null,
                    'help_text'   => $aiField['help_text'] ?? $field['help_text'] ?? null,
                ]), $order, $usedKeys);

                $merged[] = [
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

            return [
                'fields' => $merged,
                'mode'   => 'hybrid_ai',
            ];
        }

        return [
            'fields' => $rawFields,
            'mode'   => 'deterministic',
        ];
    }
}
