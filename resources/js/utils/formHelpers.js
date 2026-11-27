export const FIELD_TYPES = [
    { type: 'text', label: 'Short Text', category: 'Basic' },
    { type: 'textarea', label: 'Long Text', category: 'Basic' },
    { type: 'number', label: 'Number', category: 'Basic' },
    { type: 'email', label: 'Email', category: 'Basic' },
    { type: 'phone', label: 'Phone', category: 'Basic' },
    { type: 'date', label: 'Date', category: 'Basic' },
    { type: 'dropdown', label: 'Dropdown', category: 'Choice' },
    { type: 'radio', label: 'Multiple Choice', category: 'Choice' },
    { type: 'checkbox', label: 'Checkboxes', category: 'Choice' },
    { type: 'rating', label: 'Star Rating', category: 'Choice' },
    { type: 'file', label: 'File Upload', category: 'Advanced' },
    { type: 'heading', label: 'Section Heading', category: 'Layout' },
];

export const CHOICE_FIELD_TYPES = ['dropdown', 'radio', 'checkbox'];

export function toSnakeKey(text, fallback = 'field') {
    const clean = String(text || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
    return clean || fallback;
}

export function getFieldStableId(field, index = 0) {
    return String(field.id ?? field._uid ?? field.key ?? field.name ?? `field_${index}`);
}

export function getFieldKey(field) {
    return field.key || field.name || '';
}

export function normalizeFieldForEditor(field, index = 0) {
    const key = field.key || field.name || toSnakeKey(field.label, `field_${index + 1}`);
    return {
        ...field,
        _uid: field._uid || (field.id ? `db_${field.id}` : `tmp_${index}_${key}`),
        key,
        name: key,
        label: field.label ?? 'Untitled Field',
        type: field.type || 'text',
        required: Boolean(field.required ?? field.is_required ?? false),
        options: CHOICE_FIELD_TYPES.includes(field.type)
            ? (Array.isArray(field.options) && field.options.length > 0 ? field.options : ['Option 1', 'Option 2'])
            : (field.options ?? null),
        placeholder: field.placeholder ?? '',
        help_text: field.help_text ?? '',
        validation_rules: field.validation_rules ?? field.validation ?? null,
        conditional_logic: field.conditional_logic ?? field.show_if ?? null,
    };
}

/**
 * Evaluate conditional visibility identically to backend FormSubmissionController::isFieldVisible.
 */
export function isFieldVisible(field, values = {}) {
    const logic = field.conditional_logic || field.show_if;
    if (!logic || !logic.field) {
        return true;
    }

    const targetValue = values[logic.field];
    const operator = logic.operator || 'equals';
    const expected = String(logic.value ?? '').trim().toLowerCase();

    const isNotEmpty = Array.isArray(targetValue)
        ? targetValue.some((item) => String(item ?? '').trim() !== '')
        : String(targetValue ?? '').trim() !== '';

    if (operator === 'not_empty') {
        return isNotEmpty;
    }

    if (Array.isArray(targetValue)) {
        const normalized = targetValue.map((item) => String(item ?? '').trim().toLowerCase());
        if (operator === 'equals' || operator === 'contains') {
            return normalized.includes(expected);
        }
        if (operator === 'not_equals') {
            return !normalized.includes(expected);
        }
        return true;
    }

    const actual = String(targetValue ?? '').trim().toLowerCase();
    if (operator === 'equals') {
        return actual === expected;
    }
    if (operator === 'not_equals') {
        return actual !== expected;
    }
    if (operator === 'contains') {
        return expected !== '' && actual.includes(expected);
    }

    return true;
}
