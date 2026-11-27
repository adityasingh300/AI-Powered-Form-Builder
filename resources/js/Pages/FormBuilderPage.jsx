import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import axios from 'axios';
import FormBuilderCanvas from '@/Components/FormBuilder/FormBuilderCanvas';
import JsonSchemaEditor from '@/Components/FormBuilder/JsonSchemaEditor';
import FieldConfigSidebar from '@/Components/FormBuilder/FieldConfigSidebar';
import FormRenderer from '@/Components/FormRenderer';
import { normalizeFieldForEditor } from '@/utils/formHelpers';
import {
    Save,
    Sparkles,
    ArrowLeft,
    Copy,
    ExternalLink,
    History,
    RotateCcw,
    Eye,
    Code2,
    LayoutTemplate,
    Settings as SettingsIcon,
    CheckCircle2,
    AlertCircle,
    Globe,
    Lock,
} from 'lucide-react';

export default function FormBuilderPage({ auth, form: initialForm }) {
    const [fields, setFields] = useState(() =>
        (initialForm.fields || []).map((f, idx) => normalizeFieldForEditor(f, idx))
    );
    const [formName, setFormName] = useState(initialForm.name);
    const [formDescription, setFormDescription] = useState(initialForm.description || '');
    const [isPublic, setIsPublic] = useState(Boolean(initialForm.is_public));
    const [webhookUrl, setWebhookUrl] = useState(initialForm.webhook_url || '');
    const [versions, setVersions] = useState(initialForm.versions || []);

    const [activeTab, setActiveTab] = useState('visual');
    const [selectedFieldId, setSelectedFieldId] = useState(null);
    const [isSaving, setIsSaving] = useState(false);
    const [aiPrompt, setAiPrompt] = useState('');
    const [isAIGenerating, setIsAIGenerating] = useState(false);
    const [restoringVersionId, setRestoringVersionId] = useState(null);

    const [previewData, setPreviewData] = useState({});
    const [previewStatus, setPreviewStatus] = useState(null);
    const [toast, setToast] = useState(null);

    const showToast = (message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 4000);
    };

    const previewFormObject = useMemo(
        () => ({
            ...initialForm,
            name: formName,
            description: formDescription,
            fields,
        }),
        [initialForm, formName, formDescription, fields]
    );

    const syncStateFromServerForm = (serverForm) => {
        if (!serverForm) return;
        setFormName(serverForm.name ?? formName);
        setFormDescription(serverForm.description ?? '');
        setIsPublic(Boolean(serverForm.is_public));
        setWebhookUrl(serverForm.webhook_url ?? '');
        setFields((serverForm.fields || []).map((f, idx) => normalizeFieldForEditor(f, idx)));
        if (Array.isArray(serverForm.versions)) {
            setVersions(serverForm.versions);
        }
    };

    const handleSave = async () => {
        setIsSaving(true);
        try {
            const response = await axios.put(
                `/api/forms/${initialForm.id}`,
                {
                    name: formName,
                    description: formDescription || null,
                    is_public: isPublic,
                    webhook_url: webhookUrl.trim() || null,
                    fields,
                },
                { withCredentials: true }
            );
            syncStateFromServerForm(response.data);
            showToast('Form and version snapshot saved!');
        } catch (error) {
            console.error('Error saving form', error);
            const msg = error?.response?.data?.message || 'Failed to save form.';
            showToast(msg, 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleAIModify = async () => {
        if (!aiPrompt.trim()) return;
        setIsAIGenerating(true);
        try {
            const response = await axios.post(
                '/api/forms/generate',
                {
                    prompt: aiPrompt.trim(),
                    form_id: initialForm.id,
                    fields,
                },
                { withCredentials: true }
            );

            if (response.data.status === 'completed' && response.data.form) {
                syncStateFromServerForm(response.data.form);
                setAiPrompt('');
                setSelectedFieldId(null);
                showToast('AI updated the form schema and recorded a new version!');
            }
        } catch (error) {
            console.error('Error modifying form', error);
            const msg = error?.response?.data?.message || 'AI modification failed.';
            showToast(msg, 'error');
        } finally {
            setIsAIGenerating(false);
        }
    };

    const handleRestoreVersion = async (version) => {
        setRestoringVersionId(version.id);
        try {
            const response = await axios.post(
                `/api/forms/${initialForm.id}/versions/${version.id}/restore`,
                {},
                { withCredentials: true }
            );
            syncStateFromServerForm(response.data);
            setSelectedFieldId(null);
            showToast(`Restored schema to version v${version.version_number}!`);
        } catch (error) {
            showToast('Failed to restore version.', 'error');
        } finally {
            setRestoringVersionId(null);
        }
    };

    const handleCopyShareUrl = async (useToken = true) => {
        const path =
            useToken && initialForm.public_token
                ? `/f/${initialForm.public_token}`
                : `/forms/${initialForm.id}`;
        const url = `${window.location.origin}${path}`;
        try {
            await navigator.clipboard.writeText(url);
            showToast('Share link copied to clipboard!');
        } catch {
            showToast(`Share URL: ${url}`);
        }
    };

    const handlePreviewSubmit = (e) => {
        e.preventDefault();
        setPreviewStatus(
            `Preview validation passed! Captured keys: ${Object.keys(previewData).join(', ') || 'none'}`
        );
    };

    const tabs = [
        { id: 'visual', label: 'Visual Builder', icon: LayoutTemplate },
        { id: 'preview', label: 'Live Preview', icon: Eye },
        { id: 'json', label: 'JSON Schema', icon: Code2 },
        { id: 'versions', label: `Versions (${versions.length})`, icon: History },
        { id: 'settings', label: 'Settings', icon: SettingsIcon },
    ];

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <Link
                            href={route('dashboard')}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                        >
                            <ArrowLeft size={14} /> Dashboard
                        </Link>
                        <h2 className="text-lg font-bold text-slate-900">Form Studio</h2>
                        <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                isPublic
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-slate-100 text-slate-600'
                            }`}
                        >
                            {isPublic ? <Globe size={12} /> : <Lock size={12} />}
                            {isPublic ? 'Public' : 'Private'}
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => handleCopyShareUrl(true)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                            <Copy size={14} /> Copy Share Link
                        </button>
                        <a
                            href={`/forms/${initialForm.id}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                            <ExternalLink size={14} /> Open Public
                        </a>
                        <button
                            type="button"
                            onClick={handleSave}
                            disabled={isSaving}
                            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
                        >
                            <Save size={16} />
                            {isSaving ? 'Saving...' : 'Save Form'}
                        </button>
                    </div>
                </div>
            }
        >
            <Head title={`Edit Form - ${formName}`} />

            {toast && (
                <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border bg-white px-4 py-3 text-sm font-medium shadow-lg">
                    {toast.type === 'error' ? (
                        <AlertCircle size={18} className="text-rose-500" />
                    ) : (
                        <CheckCircle2 size={18} className="text-emerald-600" />
                    )}
                    <span className="text-slate-800">{toast.message}</span>
                </div>
            )}

            <div className="py-5">
                <div className="mx-auto flex max-w-7xl flex-col px-4 sm:px-6 lg:px-8">
                    {/* Top Editor Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-t-2xl border border-slate-200 bg-white p-4 shadow-xs">
                        <div className="min-w-[200px] flex-1">
                            <input
                                type="text"
                                value={formName}
                                onChange={(e) => setFormName(e.target.value)}
                                className="w-full border-none p-0 text-xl font-bold text-slate-900 focus:ring-0"
                                placeholder="Untitled Form"
                            />
                        </div>

                        <div className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/60 px-2.5 py-1.5">
                            <Sparkles size={15} className="text-indigo-600 shrink-0" />
                            <input
                                type="text"
                                value={aiPrompt}
                                onChange={(e) => setAiPrompt(e.target.value)}
                                placeholder="Ask AI to modify (e.g. Add phone required)"
                                className="w-56 border-none bg-transparent p-0 text-xs text-slate-800 placeholder-slate-400 focus:ring-0 sm:w-64"
                                onKeyDown={(e) => e.key === 'Enter' && handleAIModify()}
                            />
                            <button
                                type="button"
                                onClick={handleAIModify}
                                disabled={isAIGenerating || !aiPrompt.trim()}
                                className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                            >
                                {isAIGenerating ? 'Applying...' : 'Ask AI'}
                            </button>
                        </div>

                        <div className="flex flex-wrap rounded-xl bg-slate-100 p-1">
                            {tabs.map((tab) => {
                                const Icon = tab.icon;
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                            activeTab === tab.id
                                                ? 'bg-white text-indigo-700 shadow-xs'
                                                : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                    >
                                        <Icon size={14} />
                                        {tab.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Main Tab Body */}
                    <div className="min-h-[620px] overflow-hidden rounded-b-2xl border border-t-0 border-slate-200 bg-white shadow-sm">
                        {activeTab === 'visual' && (
                            <div className="flex h-[650px] flex-col lg:flex-row">
                                <div className="flex-1 overflow-y-auto bg-slate-50/60 p-6">
                                    <FormBuilderCanvas
                                        fields={fields}
                                        setFields={setFields}
                                        selectedFieldId={selectedFieldId}
                                        setSelectedFieldId={setSelectedFieldId}
                                    />
                                </div>
                                <div className="w-full border-t border-slate-200 bg-white lg:w-96 lg:border-l lg:border-t-0">
                                    <FieldConfigSidebar
                                        fields={fields}
                                        setFields={setFields}
                                        selectedFieldId={selectedFieldId}
                                        setSelectedFieldId={setSelectedFieldId}
                                    />
                                </div>
                            </div>
                        )}

                        {activeTab === 'preview' && (
                            <div className="bg-slate-100/80 p-6 sm:p-10">
                                <div className="mx-auto mb-4 flex max-w-2xl items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs text-indigo-800">
                                    <span>
                                        Interactive sandbox preview — test conditional fields, ratings, and HTML validation before publishing.
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setPreviewData({});
                                            setPreviewStatus(null);
                                        }}
                                        className="font-semibold underline"
                                    >
                                        Reset
                                    </button>
                                </div>

                                {previewStatus && (
                                    <div className="mx-auto mb-4 max-w-2xl rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                                        {previewStatus}
                                    </div>
                                )}

                                <FormRenderer
                                    form={previewFormObject}
                                    formData={previewData}
                                    setFormData={setPreviewData}
                                    onSubmit={handlePreviewSubmit}
                                    previewMode
                                />
                            </div>
                        )}

                        {activeTab === 'json' && (
                            <div className="h-[650px] p-4">
                                <JsonSchemaEditor fields={fields} setFields={setFields} />
                            </div>
                        )}

                        {activeTab === 'versions' && (
                            <div className="p-6 sm:p-8">
                                <div className="mb-6 flex items-center justify-between">
                                    <div>
                                        <h3 className="text-lg font-bold text-slate-900">
                                            Schema Version History
                                        </h3>
                                        <p className="text-xs text-slate-500">
                                            Snapshots are recorded automatically on saves, AI edits, and rollbacks.
                                        </p>
                                    </div>
                                </div>

                                {versions.length === 0 ? (
                                    <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
                                        No saved versions yet. Click &ldquo;Save Form&rdquo; to create your first version snapshot.
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {versions.map((ver, idx) => {
                                            const verFields = ver.schema?.fields || [];
                                            return (
                                                <div
                                                    key={ver.id}
                                                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4"
                                                >
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-xs font-bold text-indigo-700">
                                                                v{ver.version_number}
                                                            </span>
                                                            {idx === 0 && (
                                                                <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                                                    Latest
                                                                </span>
                                                            )}
                                                            <span className="text-sm font-semibold text-slate-800">
                                                                {ver.change_summary || 'Schema snapshot'}
                                                            </span>
                                                        </div>
                                                        <div className="mt-1 flex gap-3 text-xs text-slate-500">
                                                            <span>{verFields.length} fields</span>
                                                            <span>
                                                                {ver.created_at
                                                                    ? new Date(ver.created_at).toLocaleString()
                                                                    : ''}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <button
                                                        type="button"
                                                        onClick={() => handleRestoreVersion(ver)}
                                                        disabled={restoringVersionId === ver.id}
                                                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-400 hover:text-indigo-700 disabled:opacity-50"
                                                    >
                                                        <RotateCcw size={14} />
                                                        {restoringVersionId === ver.id
                                                            ? 'Restoring...'
                                                            : 'Restore Snapshot'}
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'settings' && (
                            <div className="p-6 sm:p-8">
                                <h3 className="mb-6 text-lg font-bold text-slate-900">
                                    Form Configuration & Integrations
                                </h3>

                                <div className="max-w-2xl space-y-6">
                                    <div>
                                        <label className="mb-1 block text-sm font-semibold text-slate-700">
                                            Form Description
                                        </label>
                                        <textarea
                                            value={formDescription}
                                            onChange={(e) => setFormDescription(e.target.value)}
                                            placeholder="Shown at the top of your public form..."
                                            rows={3}
                                            className="w-full rounded-xl border-slate-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                        />
                                    </div>

                                    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
                                        <div>
                                            <div className="text-sm font-semibold text-slate-800">
                                                Public Form Visibility
                                            </div>
                                            <p className="text-xs text-slate-500">
                                                When disabled, only you can view or submit this form.
                                            </p>
                                        </div>
                                        <label className="inline-flex cursor-pointer items-center gap-2">
                                            <input
                                                type="checkbox"
                                                checked={isPublic}
                                                onChange={(e) => setIsPublic(e.target.checked)}
                                                className="h-5 w-5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                            />
                                            <span className="text-sm font-medium text-slate-700">
                                                {isPublic ? 'Public' : 'Private'}
                                            </span>
                                        </label>
                                    </div>

                                    {initialForm.public_token && (
                                        <div className="rounded-xl border border-slate-200 p-4">
                                            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                                                Shareable Public Token URL
                                            </label>
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="text"
                                                    readOnly
                                                    value={`${window.location.origin}/f/${initialForm.public_token}`}
                                                    className="w-full rounded-lg border-slate-200 bg-slate-50 font-mono text-xs text-slate-600"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => handleCopyShareUrl(true)}
                                                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                                >
                                                    Copy
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    <div>
                                        <label className="mb-1 block text-sm font-semibold text-slate-700">
                                            Outbound Webhook URL (Trigger on Submit)
                                        </label>
                                        <input
                                            type="url"
                                            value={webhookUrl}
                                            onChange={(e) => setWebhookUrl(e.target.value)}
                                            placeholder="https://hooks.example.com/form-submissions"
                                            className="w-full rounded-xl border-slate-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                        />
                                        <p className="mt-1.5 text-xs text-slate-500">
                                            Sends an asynchronous JSON POST payload with event{' '}
                                            <code className="rounded bg-slate-100 px-1">
                                                form.submitted
                                            </code>{' '}
                                            whenever a response passes server validation. Remember to click{' '}
                                            <span className="font-semibold">Save Form</span>.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
