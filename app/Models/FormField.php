<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class FormField extends Model
{
    use HasFactory;

    public const FIELD_TYPES = [
        'text', 'textarea', 'number', 'email', 'phone',
        'date', 'dropdown', 'radio', 'checkbox', 'file',
        'heading', 'rating',
    ];

    public const CHOICE_TYPES = ['dropdown', 'radio', 'checkbox'];

    public const CONDITIONAL_OPERATORS = ['equals', 'not_equals', 'contains', 'not_empty'];

    protected $appends = ['name', 'required'];

    protected $fillable = [
        'form_id', 'type', 'label', 'key', 'placeholder',
        'help_text', 'default_value', 'is_required',
        'options', 'validation_rules', 'conditional_logic',
        'section_id', 'order',
    ];

    protected $casts = [
        'is_required'       => 'boolean',
        'options'           => 'array',
        'validation_rules'  => 'array',
        'conditional_logic' => 'array',
    ];

    public function getNameAttribute(): ?string
    {
        return $this->key;
    }

    public function getRequiredAttribute(): bool
    {
        return (bool) $this->is_required;
    }

    public function form(): BelongsTo
    {
        return $this->belongsTo(Form::class);
    }

    /**
     * Normalize an incoming field array from UI, JSON editor, AI, or document import.
     *
     * @param  array<string, mixed>  $fieldData
     * @param  array<string, int>    $usedKeys
     * @return array<string, mixed>
     */
    public static function normalizeAttributes(array $fieldData, int $order = 0, array &$usedKeys = []): array
    {
        $rawType = strtolower(trim((string) ($fieldData['type'] ?? 'text')));
        $type = in_array($rawType, self::FIELD_TYPES, true) ? $rawType : 'text';

        $label = trim((string) ($fieldData['label'] ?? ''));
        if ($label === '') {
            $label = 'Untitled Field';
        }

        // Support both `key` (DB/schema) and `name` (frontend/AI) consistently.
        $rawKey = (string) ($fieldData['key'] ?? $fieldData['name'] ?? '');
        if ($rawKey === '') {
            $rawKey = Str::slug($label, '_');
        }
        $baseKey = trim((string) preg_replace('/[^a-z0-9_]+/', '_', strtolower($rawKey)), '_');
        if ($baseKey === '') {
            $baseKey = 'field_' . ($order + 1);
        }

        $uniqueKey = $baseKey;
        $suffix = 2;
        while (isset($usedKeys[$uniqueKey])) {
            $uniqueKey = $baseKey . '_' . $suffix;
            $suffix++;
        }
        $usedKeys[$uniqueKey] = 1;

        $isRequired = $type === 'heading'
            ? false
            : filter_var($fieldData['required'] ?? $fieldData['is_required'] ?? false, FILTER_VALIDATE_BOOLEAN);

        $options = null;
        if (in_array($type, self::CHOICE_TYPES, true)) {
            $rawOptions = $fieldData['options'] ?? [];
            if (is_string($rawOptions)) {
                $rawOptions = preg_split('/\r\n|\r|\n|,/', $rawOptions) ?: [];
            }
            $options = array_values(array_filter(
                array_map(fn($opt) => trim((string) $opt), is_array($rawOptions) ? $rawOptions : []),
                fn($opt) => $opt !== ''
            ));
            if (empty($options)) {
                $options = ['Option 1', 'Option 2'];
            }
        }

        $validation = self::normalizeValidationRules(
            $fieldData['validation_rules'] ?? $fieldData['validation'] ?? null
        );

        $conditional = self::normalizeConditionalLogic(
            $fieldData['conditional_logic'] ?? $fieldData['show_if'] ?? null
        );

        $placeholder = isset($fieldData['placeholder']) ? trim((string) $fieldData['placeholder']) : null;
        $helpText = isset($fieldData['help_text']) ? trim((string) $fieldData['help_text']) : null;
        $defaultValue = $fieldData['default_value'] ?? $fieldData['default'] ?? null;

        return [
            'type'              => $type,
            'label'             => $label,
            'key'               => $uniqueKey,
            'placeholder'       => $placeholder !== '' ? $placeholder : null,
            'help_text'         => $helpText !== '' ? $helpText : null,
            'default_value'     => $defaultValue !== '' ? $defaultValue : null,
            'is_required'       => $isRequired,
            'options'           => $options,
            'validation_rules'  => $validation,
            'conditional_logic' => $conditional,
            'section_id'        => $fieldData['section_id'] ?? null,
            'order'             => $order,
        ];
    }

    /**
     * @param  mixed  $rules
     * @return array<string, mixed>|null
     */
    private static function normalizeValidationRules(mixed $rules): ?array
    {
        if (is_string($rules)) {
            $rules = json_decode($rules, true);
        }
        if (!is_array($rules) || empty($rules)) {
            return null;
        }

        $normalized = [];
        if (isset($rules['min']) && $rules['min'] !== '' && is_numeric($rules['min'])) {
            $normalized['min'] = $rules['min'] + 0;
        }
        if (isset($rules['max']) && $rules['max'] !== '' && is_numeric($rules['max'])) {
            $normalized['max'] = $rules['max'] + 0;
        }
        if (!empty($rules['regex']) && is_string($rules['regex'])) {
            $normalized['regex'] = trim($rules['regex']);
        }
        if (!empty($rules['file_types'])) {
            $types = is_array($rules['file_types'])
                ? $rules['file_types']
                : explode(',', (string) $rules['file_types']);
            $cleanTypes = array_values(array_filter(
                array_map(fn($t) => ltrim(strtolower(trim((string) $t)), '.'), $types),
                fn($t) => $t !== '' && preg_match('/^[a-z0-9]+$/', $t)
            ));
            if (!empty($cleanTypes)) {
                $normalized['file_types'] = $cleanTypes;
            }
        }

        return empty($normalized) ? null : $normalized;
    }

    /**
     * @param  mixed  $logic
     * @return array<string, string>|null
     */
    private static function normalizeConditionalLogic(mixed $logic): ?array
    {
        if (is_string($logic)) {
            $logic = json_decode($logic, true);
        }
        if (!is_array($logic)) {
            return null;
        }

        $targetField = trim((string) ($logic['field'] ?? ''));
        if ($targetField === '') {
            return null;
        }

        $operator = (string) ($logic['operator'] ?? 'equals');
        if (!in_array($operator, self::CONDITIONAL_OPERATORS, true)) {
            $operator = 'equals';
        }

        return [
            'field'    => $targetField,
            'operator' => $operator,
            'value'    => (string) ($logic['value'] ?? ''),
        ];
    }

    /**
     * Export field as a schema array element.
     */
    public function toSchemaArray(): array
    {
        return array_filter([
            'type'        => $this->type,
            'label'       => $this->label,
            'key'         => $this->key,
            'name'        => $this->key,
            'placeholder' => $this->placeholder,
            'help_text'   => $this->help_text,
            'default'     => $this->default_value,
            'required'    => (bool) $this->is_required,
            'options'     => $this->options,
            'validation'  => $this->validation_rules,
            'show_if'     => $this->conditional_logic,
            'section_id'  => $this->section_id,
        ], fn($v) => $v !== null);
    }
}
