import Editor from '@monaco-editor/react';
import { useState, useEffect } from 'react';
import { Wand2 } from 'lucide-react';
import { normalizeFieldForEditor } from '@/utils/formHelpers';

export default function JsonSchemaEditor({ fields, setFields }) {
    const [jsonStr, setJsonStr] = useState(() => JSON.stringify(fields, null, 2));
    const [error, setError] = useState(null);

    useEffect(() => {
        try {
            const currentObj = JSON.parse(jsonStr || '[]');
            if (JSON.stringify(currentObj) !== JSON.stringify(fields)) {
                setJsonStr(JSON.stringify(fields, null, 2));
                setError(null);
            }
        } catch {
            if (!jsonStr) {
                setJsonStr(JSON.stringify(fields, null, 2));
            }
        }
    }, [fields]);

    const handleEditorChange = (value) => {
        const nextVal = value ?? '';
        setJsonStr(nextVal);
        try {
            const parsed = JSON.parse(nextVal);
            if (!Array.isArray(parsed)) {
                setError('Schema must be a JSON array of field objects.');
                return;
            }
            const normalized = parsed.map((item, idx) => normalizeFieldForEditor(item, idx));
            setFields(normalized);
            setError(null);
        } catch (err) {
            setError(err.message);
        }
    };

    const handleFormat = () => {
        try {
            const parsed = JSON.parse(jsonStr);
            setJsonStr(JSON.stringify(parsed, null, 2));
            setError(null);
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <div className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-800">JSON Schema Editor</h3>
                    <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {fields.length} fields
                    </span>
                </div>
                <div className="flex items-center gap-3">
                    {error && (
                        <span className="text-xs font-medium text-rose-600">{error}</span>
                    )}
                    <button
                        type="button"
                        onClick={handleFormat}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                        <Wand2 size={13} /> Format
                    </button>
                </div>
            </div>
            <div className="min-h-[420px] flex-grow">
                <Editor
                    height="100%"
                    defaultLanguage="json"
                    value={jsonStr}
                    onChange={handleEditorChange}
                    options={{
                        minimap: { enabled: false },
                        formatOnPaste: true,
                        fontSize: 13,
                        tabSize: 2,
                        scrollBeyondLastLine: false,
                    }}
                />
            </div>
        </div>
    );
}
