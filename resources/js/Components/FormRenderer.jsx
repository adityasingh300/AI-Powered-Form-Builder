import { useState } from 'react';
import { Star, Upload, X, CheckCircle2 } from 'lucide-react';
import { getFieldKey, isFieldVisible } from '@/utils/formHelpers';

export default function FormRenderer({
    form,
    formData,
    setFormData,
    errors = {},
    loading = false,
    onSubmit,
    previewMode = false,
}) {
    const [hoverRating, setHoverRating] = useState({});
    const fields = form?.fields || [];

    const visibleFields = fields.filter((field) => isFieldVisible(field, formData));
    const inputFields = visibleFields.filter((field) => field.type !== 'heading');
    const requiredFields = inputFields.filter((field) => field.required || field.is_required);
    const completedRequired = requiredFields.filter((field) => {
        const key = getFieldKey(field);
        const val = formData[key];
        if (Array.isArray(val)) return val.length > 0;
        if (val instanceof File) return true;
        return String(val ?? '').trim() !== '';
    }).length;

    const progressPct =
        requiredFields.length > 0
            ? Math.round((completedRequired / requiredFields.length) * 100)
            : inputFields.length > 0
            ? Math.round(
                  (inputFields.filter((f) => {
                      const v = formData[getFieldKey(f)];
                      return Array.isArray(v) ? v.length > 0 : Boolean(v);
                  }).length /
                      inputFields.length) *
                      100
              )
            : 0;

    const handleChange = (fieldName, value) => {
        setFormData((prev) => ({ ...prev, [fieldName]: value }));
    };

    const handleCheckboxChange = (fieldName, optionValue, checked) => {
        setFormData((prev) => {
            const current = Array.isArray(prev[fieldName]) ? prev[fieldName] : [];
            if (checked) {
                return { ...prev, [fieldName]: [...current, optionValue] };
            }
            return { ...prev, [fieldName]: current.filter((v) => v !== optionValue) };
        });
    };

    return (
        <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="mb-6 border-b border-slate-100 pb-5">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                    {form.name}
                </h1>
                {form.description && (
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{form.description}</p>
                )}

                {inputFields.length > 0 && (
                    <div className="mt-4">
                        <div className="mb-1 flex items-center justify-between text-xs font-medium text-slate-500">
                            <span>
                                {requiredFields.length > 0
                                    ? `${completedRequired} of ${requiredFields.length} required fields completed`
                                    : 'Form progress'}
                            </span>
                            <span>{progressPct}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                                className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                                style={{ width: `${progressPct}%` }}
                            />
                        </div>
                    </div>
                )}
            </div>

            {errors._general && (
                <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {errors._general}
                </div>
            )}

            <form onSubmit={onSubmit} className="space-y-6">
                {visibleFields.map((field, index) => {
                    const key = getFieldKey(field) || `field_${index}`;
                    const isRequired = Boolean(field.required ?? field.is_required);
                    const value = formData[key];
                    const rules = field.validation_rules || field.validation || {};

                    if (field.type === 'heading') {
                        return (
                            <div key={field.id || key} className="border-b border-slate-200 pt-4 pb-2">
                                <h3 className="text-lg font-bold text-slate-900">{field.label}</h3>
                                {field.help_text && (
                                    <p className="mt-0.5 text-xs text-slate-500">{field.help_text}</p>
                                )}
                            </div>
                        );
                    }

                    return (
                        <div key={field.id || key} className="space-y-1.5">
                            <label className="block text-sm font-semibold text-slate-800">
                                {field.label}
                                {isRequired && <span className="ml-1 text-rose-500">*</span>}
                            </label>
                            {field.help_text && (
                                <p className="text-xs text-slate-500">{field.help_text}</p>
                            )}

                            {field.type === 'textarea' ? (
                                <textarea
                                    name={key}
                                    value={value ?? ''}
                                    required={isRequired}
                                    minLength={rules.min}
                                    maxLength={rules.max}
                                    onChange={(e) => handleChange(key, e.target.value)}
                                    placeholder={field.placeholder || ''}
                                    rows={4}
                                    className="block w-full rounded-xl border-slate-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                />
                            ) : field.type === 'dropdown' ? (
                                <select
                                    name={key}
                                    value={value ?? ''}
                                    required={isRequired}
                                    onChange={(e) => handleChange(key, e.target.value)}
                                    className="block w-full rounded-xl border-slate-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                >
                                    <option value="">{field.placeholder || 'Select an option...'}</option>
                                    {(field.options || []).map((opt, i) => (
                                        <option key={i} value={opt}>
                                            {opt}
                                        </option>
                                    ))}
                                </select>
                            ) : field.type === 'radio' ? (
                                <div className="space-y-2 pt-1">
                                    {(field.options || []).map((opt, i) => (
                                        <label
                                            key={i}
                                            className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition ${
                                                value === opt
                                                    ? 'border-indigo-500 bg-indigo-50/70 text-indigo-950'
                                                    : 'border-slate-200 hover:bg-slate-50'
                                            }`}
                                        >
                                            <input
                                                type="radio"
                                                name={key}
                                                value={opt}
                                                checked={value === opt}
                                                required={isRequired}
                                                onChange={(e) => handleChange(key, e.target.value)}
                                                className="h-4 w-4 border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                            />
                                            <span>{opt}</span>
                                        </label>
                                    ))}
                                </div>
                            ) : field.type === 'checkbox' ? (
                                <div className="space-y-2 pt-1">
                                    {(field.options || []).map((opt, i) => {
                                        const selected = Array.isArray(value) && value.includes(opt);
                                        return (
                                            <label
                                                key={i}
                                                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition ${
                                                    selected
                                                        ? 'border-indigo-500 bg-indigo-50/70 text-indigo-950'
                                                        : 'border-slate-200 hover:bg-slate-50'
                                                }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    name={key}
                                                    value={opt}
                                                    checked={selected}
                                                    onChange={(e) =>
                                                        handleCheckboxChange(key, opt, e.target.checked)
                                                    }
                                                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                                />
                                                <span>{opt}</span>
                                            </label>
                                        );
                                    })}
                                </div>
                            ) : field.type === 'rating' ? (
                                <div className="flex items-center gap-1.5 pt-1">
                                    {[1, 2, 3, 4, 5].map((star) => {
                                        const current = Number(value || 0);
                                        const active = star <= (hoverRating[key] ?? current);
                                        return (
                                            <button
                                                key={star}
                                                type="button"
                                                onMouseEnter={() =>
                                                    setHoverRating((prev) => ({ ...prev, [key]: star }))
                                                }
                                                onMouseLeave={() =>
                                                    setHoverRating((prev) => ({ ...prev, [key]: null }))
                                                }
                                                onClick={() => handleChange(key, star)}
                                                aria-label={`Rate ${star} out of 5`}
                                                className="rounded-lg p-1.5 transition hover:scale-110 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                            >
                                                <Star
                                                    size={26}
                                                    className={
                                                        active
                                                            ? 'fill-amber-400 text-amber-400'
                                                            : 'text-slate-300'
                                                    }
                                                />
                                            </button>
                                        );
                                    })}
                                    {value ? (
                                        <span className="ml-2 text-xs font-medium text-slate-600">
                                            {value} / 5
                                        </span>
                                    ) : null}
                                </div>
                            ) : field.type === 'file' ? (
                                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4">
                                    {value instanceof File ? (
                                        <div className="flex items-center justify-between gap-3">
                                            <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
                                                <CheckCircle2 size={18} className="text-emerald-600" />
                                                <span className="truncate">{value.name}</span>
                                                <span className="text-xs text-slate-400">
                                                    ({Math.round(value.size / 1024)} KB)
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleChange(key, null)}
                                                className="rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                                            >
                                                <X size={16} />
                                            </button>
                                        </div>
                                    ) : (
                                        <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 py-2 text-center">
                                            <Upload size={20} className="text-indigo-500" />
                                            <span className="text-sm font-medium text-indigo-600">
                                                Choose a file to upload
                                            </span>
                                            <span className="text-xs text-slate-400">
                                                {rules.file_types?.length
                                                    ? `Accepted: ${rules.file_types.join(', ').toUpperCase()} (max 5MB)`
                                                    : 'Max size 5MB'}
                                            </span>
                                            <input
                                                type="file"
                                                name={key}
                                                required={isRequired}
                                                accept={
                                                    rules.file_types?.length
                                                        ? rules.file_types.map((t) => `.${t}`).join(',')
                                                        : undefined
                                                }
                                                onChange={(e) =>
                                                    handleChange(key, e.target.files?.[0] || null)
                                                }
                                                className="hidden"
                                            />
                                        </label>
                                    )}
                                </div>
                            ) : (
                                <input
                                    type={field.type === 'phone' ? 'tel' : field.type}
                                    name={key}
                                    value={value ?? ''}
                                    required={isRequired}
                                    min={field.type === 'number' ? rules.min : undefined}
                                    max={field.type === 'number' ? rules.max : undefined}
                                    minLength={field.type === 'text' ? rules.min : undefined}
                                    maxLength={field.type === 'text' ? rules.max : undefined}
                                    pattern={rules.regex || undefined}
                                    onChange={(e) => handleChange(key, e.target.value)}
                                    placeholder={field.placeholder || ''}
                                    className="block w-full rounded-xl border-slate-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                />
                            )}

                            {errors[key] && (
                                <p className="text-xs font-medium text-rose-600">{errors[key]}</p>
                            )}
                        </div>
                    );
                })}

                {visibleFields.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                        This form has no fields yet.
                    </div>
                ) : (
                    <div className="pt-2">
                        <button
                            type="submit"
                            disabled={loading}
                            className="flex w-full items-center justify-center rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50"
                        >
                            {loading ? 'Submitting...' : previewMode ? 'Test Validation & Submit' : 'Submit Form'}
                        </button>
                    </div>
                )}
            </form>
        </div>
    );
}
