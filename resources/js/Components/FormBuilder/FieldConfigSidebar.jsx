import { useEffect, useState } from 'react';
import {
    Type,
    AlignLeft,
    Hash,
    Mail,
    Phone,
    Calendar,
    ChevronDown,
    CheckSquare,
    CircleDot,
    Upload,
    Heading,
    Star,
    Settings,
    PlusCircle,
    Trash2,
    GitBranch,
    ShieldCheck,
} from 'lucide-react';
import {
    CHOICE_FIELD_TYPES,
    FIELD_TYPES,
    getFieldKey,
    getFieldStableId,
    toSnakeKey,
} from '@/utils/formHelpers';

const ICONS = {
    text: Type,
    textarea: AlignLeft,
    number: Hash,
    email: Mail,
    phone: Phone,
    date: Calendar,
    dropdown: ChevronDown,
    checkbox: CheckSquare,
    radio: CircleDot,
    file: Upload,
    heading: Heading,
    rating: Star,
};

export default function FieldConfigSidebar({
    fields,
    setFields,
    selectedFieldId,
    setSelectedFieldId,
}) {
    const [tab, setTab] = useState('add');

    useEffect(() => {
        if (selectedFieldId) {
            setTab('config');
        }
    }, [selectedFieldId]);

    const selectedIndex = fields.findIndex(
        (f, i) => getFieldStableId(f, i) === selectedFieldId
    );
    const selectedField = selectedIndex !== -1 ? fields[selectedIndex] : null;

    const handleAddField = (type) => {
        const uid = `field_${Date.now()}`;
        const meta = FIELD_TYPES.find((ft) => ft.type === type);
        const key = `${type}_${fields.length + 1}`;
        const newField = {
            _uid: uid,
            key,
            name: key,
            label: meta ? meta.label : `New ${type}`,
            type,
            required: false,
            options: CHOICE_FIELD_TYPES.includes(type) ? ['Option 1', 'Option 2'] : null,
            placeholder: '',
            help_text: '',
            validation_rules: null,
            conditional_logic: null,
        };
        const updated = [...fields, newField];
        setFields(updated);
        if (setSelectedFieldId) {
            setSelectedFieldId(getFieldStableId(newField, updated.length - 1));
        }
    };

    const updateSelectedField = (patch) => {
        if (selectedIndex === -1) return;
        setFields((prev) =>
            prev.map((f, idx) => (idx === selectedIndex ? { ...f, ...patch } : f))
        );
    };

    const updateValidationRule = (ruleKey, value) => {
        const current = { ...(selectedField?.validation_rules || {}) };
        if (value === '' || value === null || (Array.isArray(value) && value.length === 0)) {
            delete current[ruleKey];
        } else {
            current[ruleKey] = value;
        }
        updateSelectedField({
            validation_rules: Object.keys(current).length > 0 ? current : null,
        });
    };

    const updateConditionalLogic = (nextLogic) => {
        updateSelectedField({
            conditional_logic: nextLogic,
            show_if: nextLogic,
        });
    };

    const otherInputFields = fields.filter(
        (f, idx) => idx !== selectedIndex && f.type !== 'heading' && getFieldKey(f)
    );
    const currentLogic = selectedField?.conditional_logic || selectedField?.show_if || null;
    const logicTargetField = otherInputFields.find(
        (f) => getFieldKey(f) === currentLogic?.field
    );

    return (
        <div className="flex h-full flex-col bg-white">
            <div className="flex border-b border-slate-200">
                <button
                    type="button"
                    className={`flex flex-1 items-center justify-center gap-2 py-3 text-xs font-semibold uppercase tracking-wide transition ${
                        tab === 'add'
                            ? 'border-b-2 border-indigo-600 text-indigo-600'
                            : 'text-slate-500 hover:text-slate-700'
                    }`}
                    onClick={() => setTab('add')}
                >
                    <PlusCircle size={15} /> Add Field
                </button>
                <button
                    type="button"
                    className={`flex flex-1 items-center justify-center gap-2 py-3 text-xs font-semibold uppercase tracking-wide transition ${
                        tab === 'config'
                            ? 'border-b-2 border-indigo-600 text-indigo-600'
                            : 'text-slate-500 hover:text-slate-700'
                    }`}
                    onClick={() => setTab('config')}
                    disabled={!selectedField}
                >
                    <Settings size={15} /> Configure
                </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
                {tab === 'add' && (
                    <div className="space-y-4">
                        <p className="text-xs text-slate-500">
                            Click any block below to append it to your form canvas.
                        </p>
                        <div className="grid grid-cols-2 gap-2.5">
                            {FIELD_TYPES.map((ft) => {
                                const Icon = ICONS[ft.type] || Type;
                                return (
                                    <button
                                        key={ft.type}
                                        type="button"
                                        onClick={() => handleAddField(ft.type)}
                                        className="flex flex-col items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-center transition hover:border-indigo-500 hover:bg-indigo-50/70"
                                    >
                                        <Icon size={18} className="text-indigo-600" />
                                        <span className="text-xs font-medium text-slate-700">
                                            {ft.label}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {tab === 'config' && selectedField && (
                    <div className="space-y-5">
                        <div>
                            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                                Field Type
                            </label>
                            <select
                                value={selectedField.type}
                                onChange={(e) => {
                                    const nextType = e.target.value;
                                    const patch = { type: nextType };
                                    if (
                                        CHOICE_FIELD_TYPES.includes(nextType) &&
                                        (!selectedField.options || selectedField.options.length === 0)
                                    ) {
                                        patch.options = ['Option 1', 'Option 2'];
                                    }
                                    if (nextType === 'heading') {
                                        patch.required = false;
                                    }
                                    updateSelectedField(patch);
                                }}
                                className="w-full rounded-lg border-slate-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                            >
                                {FIELD_TYPES.map((ft) => (
                                    <option key={ft.type} value={ft.type}>
                                        {ft.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                                Label
                            </label>
                            <input
                                type="text"
                                value={selectedField.label || ''}
                                onChange={(e) => updateSelectedField({ label: e.target.value })}
                                className="w-full rounded-lg border-slate-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                                Field Key (snake_case)
                            </label>
                            <input
                                type="text"
                                value={getFieldKey(selectedField)}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    updateSelectedField({ key: val, name: val });
                                }}
                                onBlur={(e) => {
                                    const slug = toSnakeKey(e.target.value, 'field');
                                    updateSelectedField({ key: slug, name: slug });
                                }}
                                className="w-full rounded-lg border-slate-300 font-mono text-xs shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                                Help Text
                            </label>
                            <textarea
                                value={selectedField.help_text || ''}
                                onChange={(e) => updateSelectedField({ help_text: e.target.value })}
                                rows={2}
                                className="w-full rounded-lg border-slate-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                            />
                        </div>

                        {selectedField.type !== 'heading' && (
                            <>
                                <div>
                                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                                        Placeholder
                                    </label>
                                    <input
                                        type="text"
                                        value={selectedField.placeholder || ''}
                                        onChange={(e) =>
                                            updateSelectedField({ placeholder: e.target.value })
                                        }
                                        className="w-full rounded-lg border-slate-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                    />
                                </div>

                                <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                                    <input
                                        type="checkbox"
                                        checked={Boolean(
                                            selectedField.required ?? selectedField.is_required
                                        )}
                                        onChange={(e) =>
                                            updateSelectedField({
                                                required: e.target.checked,
                                                is_required: e.target.checked,
                                            })
                                        }
                                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                    />
                                    <span className="text-sm font-medium text-slate-700">
                                        Required Field
                                    </span>
                                </label>
                            </>
                        )}

                        {CHOICE_FIELD_TYPES.includes(selectedField.type) && (
                            <div className="border-t border-slate-200 pt-4">
                                <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    Options
                                </label>
                                <div className="space-y-2">
                                    {(selectedField.options || []).map((opt, i) => (
                                        <div key={i} className="flex items-center gap-2">
                                            <input
                                                type="text"
                                                value={opt}
                                                onChange={(e) => {
                                                    const next = [...(selectedField.options || [])];
                                                    next[i] = e.target.value;
                                                    updateSelectedField({ options: next });
                                                }}
                                                className="w-full rounded-lg border-slate-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const next = (selectedField.options || []).filter(
                                                        (_, idx) => idx !== i
                                                    );
                                                    updateSelectedField({
                                                        options:
                                                            next.length > 0 ? next : ['Option 1'],
                                                    });
                                                }}
                                                className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                    ))}
                                    <button
                                        type="button"
                                        onClick={() =>
                                            updateSelectedField({
                                                options: [
                                                    ...(selectedField.options || []),
                                                    `Option ${(selectedField.options?.length || 0) + 1}`,
                                                ],
                                            })
                                        }
                                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                                    >
                                        + Add Option
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Validation Rules */}
                        {['text', 'textarea', 'number', 'phone', 'file'].includes(
                            selectedField.type
                        ) && (
                            <div className="space-y-3 border-t border-slate-200 pt-4">
                                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    <ShieldCheck size={14} className="text-emerald-600" />
                                    Validation Rules
                                </div>

                                {selectedField.type === 'file' ? (
                                    <div>
                                        <label className="mb-1 block text-xs text-slate-600">
                                            Allowed Extensions (comma-separated)
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="pdf, doc, docx, png"
                                            value={(
                                                selectedField.validation_rules?.file_types || []
                                            ).join(', ')}
                                            onChange={(e) => {
                                                const types = e.target.value
                                                    .split(',')
                                                    .map((s) => s.trim().replace(/^\./, '').toLowerCase())
                                                    .filter(Boolean);
                                                updateValidationRule('file_types', types);
                                            }}
                                            className="w-full rounded-lg border-slate-300 text-xs shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                        />
                                    </div>
                                ) : (
                                    <>
                                        <div className="grid grid-cols-2 gap-2">
                                            <div>
                                                <label className="mb-1 block text-xs text-slate-600">
                                                    {selectedField.type === 'number'
                                                        ? 'Min Value'
                                                        : 'Min Length'}
                                                </label>
                                                <input
                                                    type="number"
                                                    value={selectedField.validation_rules?.min ?? ''}
                                                    onChange={(e) =>
                                                        updateValidationRule('min', e.target.value)
                                                    }
                                                    className="w-full rounded-lg border-slate-300 text-xs shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                                />
                                            </div>
                                            <div>
                                                <label className="mb-1 block text-xs text-slate-600">
                                                    {selectedField.type === 'number'
                                                        ? 'Max Value'
                                                        : 'Max Length'}
                                                </label>
                                                <input
                                                    type="number"
                                                    value={selectedField.validation_rules?.max ?? ''}
                                                    onChange={(e) =>
                                                        updateValidationRule('max', e.target.value)
                                                    }
                                                    className="w-full rounded-lg border-slate-300 text-xs shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                                />
                                            </div>
                                        </div>
                                        {selectedField.type !== 'number' && (
                                            <div>
                                                <label className="mb-1 block text-xs text-slate-600">
                                                    Regex Pattern
                                                </label>
                                                <input
                                                    type="text"
                                                    placeholder="e.g. ^[A-Z0-9-]+$"
                                                    value={selectedField.validation_rules?.regex ?? ''}
                                                    onChange={(e) =>
                                                        updateValidationRule('regex', e.target.value)
                                                    }
                                                    className="w-full rounded-lg border-slate-300 font-mono text-xs shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                                />
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        )}

                        {/* Conditional Logic */}
                        {otherInputFields.length > 0 && (
                            <div className="space-y-3 border-t border-slate-200 pt-4">
                                <label className="flex cursor-pointer items-center justify-between">
                                    <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                        <GitBranch size={14} className="text-amber-600" />
                                        Conditional Visibility
                                    </span>
                                    <input
                                        type="checkbox"
                                        checked={Boolean(currentLogic?.field)}
                                        onChange={(e) => {
                                            if (e.target.checked) {
                                                const first = otherInputFields[0];
                                                updateConditionalLogic({
                                                    field: getFieldKey(first),
                                                    operator: 'equals',
                                                    value: first.options?.[0] || '',
                                                });
                                            } else {
                                                updateConditionalLogic(null);
                                            }
                                        }}
                                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                    />
                                </label>

                                {currentLogic?.field && (
                                    <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/50 p-3">
                                        <div>
                                            <label className="mb-1 block text-[11px] font-medium text-slate-600">
                                                Show this field when:
                                            </label>
                                            <select
                                                value={currentLogic.field}
                                                onChange={(e) =>
                                                    updateConditionalLogic({
                                                        ...currentLogic,
                                                        field: e.target.value,
                                                    })
                                                }
                                                className="w-full rounded-lg border-slate-300 text-xs shadow-sm"
                                            >
                                                {otherInputFields.map((f, idx) => (
                                                    <option key={idx} value={getFieldKey(f)}>
                                                        {f.label} ({getFieldKey(f)})
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div>
                                            <select
                                                value={currentLogic.operator || 'equals'}
                                                onChange={(e) =>
                                                    updateConditionalLogic({
                                                        ...currentLogic,
                                                        operator: e.target.value,
                                                    })
                                                }
                                                className="w-full rounded-lg border-slate-300 text-xs shadow-sm"
                                            >
                                                <option value="equals">Equals</option>
                                                <option value="not_equals">Does Not Equal</option>
                                                <option value="contains">Contains</option>
                                                <option value="not_empty">Is Not Empty</option>
                                            </select>
                                        </div>

                                        {currentLogic.operator !== 'not_empty' && (
                                            <div>
                                                {logicTargetField?.options?.length ? (
                                                    <select
                                                        value={currentLogic.value ?? ''}
                                                        onChange={(e) =>
                                                            updateConditionalLogic({
                                                                ...currentLogic,
                                                                value: e.target.value,
                                                            })
                                                        }
                                                        className="w-full rounded-lg border-slate-300 text-xs shadow-sm"
                                                    >
                                                        <option value="">Select target value...</option>
                                                        {logicTargetField.options.map((opt, idx) => (
                                                            <option key={idx} value={opt}>
                                                                {opt}
                                                            </option>
                                                        ))}
                                                    </select>
                                                ) : (
                                                    <input
                                                        type="text"
                                                        placeholder="Target value..."
                                                        value={currentLogic.value ?? ''}
                                                        onChange={(e) =>
                                                            updateConditionalLogic({
                                                                ...currentLogic,
                                                                value: e.target.value,
                                                            })
                                                        }
                                                        className="w-full rounded-lg border-slate-300 text-xs shadow-sm"
                                                    />
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {tab === 'config' && !selectedField && (
                    <div className="py-10 text-center text-sm text-slate-500">
                        Select a field on the canvas to configure its properties, validation, or conditional logic.
                    </div>
                )}
            </div>
        </div>
    );
}
