import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import {
    arrayMove,
    SortableContext,
    sortableKeyboardCoordinates,
    verticalListSortingStrategy,
    useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Copy, GripVertical, GitBranch, Star, Trash2, Upload } from 'lucide-react';
import { getFieldKey, getFieldStableId } from '@/utils/formHelpers';

function SortableField({ field, stableId, isSelected, onSelect, onDelete, onDuplicate }) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
        id: stableId,
    });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
    };

    const isRequired = Boolean(field.required ?? field.is_required);
    const conditional = field.conditional_logic || field.show_if;
    const fieldKey = getFieldKey(field);

    return (
        <div
            ref={setNodeRef}
            style={style}
            className={`group mb-3.5 flex items-start gap-3 rounded-xl border bg-white p-4 shadow-sm transition-all cursor-pointer ${
                isDragging ? 'opacity-60 shadow-lg ring-2 ring-indigo-400' : ''
            } ${
                isSelected
                    ? 'border-indigo-500 ring-2 ring-indigo-500/20'
                    : 'border-slate-200 hover:border-indigo-300'
            }`}
            onClick={(e) => {
                e.stopPropagation();
                onSelect();
            }}
        >
            <button
                type="button"
                {...attributes}
                {...listeners}
                title="Drag to reorder"
                onClick={(e) => e.stopPropagation()}
                className="mt-1 cursor-grab rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing"
            >
                <GripVertical size={18} />
            </button>

            <div className="min-w-0 flex-1">
                <div className="mb-2 flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        {field.type !== 'heading' && (
                            <span className="text-sm font-semibold text-slate-800">
                                {field.label}
                                {isRequired && <span className="ml-1 text-rose-500">*</span>}
                            </span>
                        )}
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                            {field.type}
                        </span>
                        {fieldKey && (
                            <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-[11px] text-indigo-700">
                                {fieldKey}
                            </span>
                        )}
                        {conditional?.field && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                                <GitBranch size={11} />
                                if {conditional.field}
                            </span>
                        )}
                    </div>

                    <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                        <button
                            type="button"
                            title="Duplicate field"
                            onClick={(e) => {
                                e.stopPropagation();
                                onDuplicate();
                            }}
                            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                        >
                            <Copy size={15} />
                        </button>
                        <button
                            type="button"
                            title="Delete field"
                            onClick={(e) => {
                                e.stopPropagation();
                                onDelete();
                            }}
                            className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                            <Trash2 size={15} />
                        </button>
                    </div>
                </div>

                {field.help_text && field.type !== 'heading' && (
                    <p className="mb-2 text-xs text-slate-500">{field.help_text}</p>
                )}

                <div className="pointer-events-none opacity-75">
                    {field.type === 'heading' ? (
                        <div>
                            <h3 className="border-b border-slate-200 pb-1.5 text-lg font-bold text-slate-900">
                                {field.label}
                            </h3>
                            {field.help_text && (
                                <p className="mt-1 text-xs text-slate-500">{field.help_text}</p>
                            )}
                        </div>
                    ) : field.type === 'textarea' ? (
                        <textarea
                            className="w-full rounded-lg border-slate-300 bg-slate-50 text-sm shadow-sm"
                            rows={2}
                            disabled
                            placeholder={field.placeholder || 'Long text answer...'}
                        />
                    ) : field.type === 'dropdown' ? (
                        <select
                            className="w-full rounded-lg border-slate-300 bg-slate-50 text-sm text-slate-500 shadow-sm"
                            disabled
                        >
                            <option>{field.placeholder || 'Select an option...'}</option>
                            {(field.options || []).map((opt, i) => (
                                <option key={i}>{opt}</option>
                            ))}
                        </select>
                    ) : field.type === 'radio' || field.type === 'checkbox' ? (
                        <div className="space-y-1.5">
                            {(field.options || []).map((opt, i) => (
                                <div key={i} className="flex items-center gap-2">
                                    <input
                                        type={field.type === 'radio' ? 'radio' : 'checkbox'}
                                        disabled
                                        className="border-slate-300 text-indigo-600"
                                    />
                                    <span className="text-sm text-slate-600">{opt}</span>
                                </div>
                            ))}
                        </div>
                    ) : field.type === 'rating' ? (
                        <div className="flex items-center gap-1 py-1">
                            {[1, 2, 3, 4, 5].map((s) => (
                                <Star key={s} size={20} className="text-amber-400" />
                            ))}
                        </div>
                    ) : field.type === 'file' ? (
                        <div className="flex items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-500">
                            <Upload size={14} />
                            <span>File upload (max 5MB)</span>
                        </div>
                    ) : (
                        <input
                            type={field.type === 'phone' ? 'tel' : field.type}
                            className="w-full rounded-lg border-slate-300 bg-slate-50 text-sm shadow-sm"
                            disabled
                            placeholder={field.placeholder || `Enter ${field.type}...`}
                        />
                    )}
                </div>
            </div>
        </div>
    );
}

export default function FormBuilderCanvas({
    fields,
    setFields,
    selectedFieldId,
    setSelectedFieldId,
}) {
    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    const fieldIds = fields.map((f, idx) => getFieldStableId(f, idx));

    const handleDragEnd = (event) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;

        setFields((items) => {
            const oldIndex = items.findIndex((f, i) => getFieldStableId(f, i) === active.id);
            const newIndex = items.findIndex((f, i) => getFieldStableId(f, i) === over.id);
            if (oldIndex === -1 || newIndex === -1) return items;
            return arrayMove(items, oldIndex, newIndex);
        });
    };

    const handleDelete = (idToRemove) => {
        setFields((prev) => prev.filter((f, idx) => getFieldStableId(f, idx) !== idToRemove));
        if (selectedFieldId === idToRemove) {
            setSelectedFieldId(null);
        }
    };

    const handleDuplicate = (fieldToCopy, index) => {
        const suffix = Date.now().toString().slice(-4);
        const newKey = `${getFieldKey(fieldToCopy) || 'field'}_${suffix}`;
        const clone = {
            ...fieldToCopy,
            id: undefined,
            _uid: `copy_${Date.now()}`,
            key: newKey,
            name: newKey,
            label: `${fieldToCopy.label} (Copy)`,
        };
        const updated = [...fields];
        updated.splice(index + 1, 0, clone);
        setFields(updated);
        setSelectedFieldId(getFieldStableId(clone, index + 1));
    };

    return (
        <div
            className="mx-auto min-h-full max-w-2xl pb-28"
            onClick={() => setSelectedFieldId(null)}
        >
            {fields.length === 0 ? (
                <div className="flex h-72 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/80 p-8 text-center text-slate-500">
                    <p className="text-base font-medium text-slate-700">Your canvas is empty</p>
                    <p className="mt-1 text-sm">
                        Add fields from the sidebar, edit the JSON Schema, or ask AI to generate fields above.
                    </p>
                </div>
            ) : (
                <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEnd}
                >
                    <SortableContext items={fieldIds} strategy={verticalListSortingStrategy}>
                        {fields.map((field, idx) => {
                            const stableId = getFieldStableId(field, idx);
                            return (
                                <SortableField
                                    key={stableId}
                                    field={field}
                                    stableId={stableId}
                                    isSelected={selectedFieldId === stableId}
                                    onSelect={() => setSelectedFieldId(stableId)}
                                    onDelete={() => handleDelete(stableId)}
                                    onDuplicate={() => handleDuplicate(field, idx)}
                                />
                            );
                        })}
                    </SortableContext>
                </DndContext>
            )}
        </div>
    );
}
