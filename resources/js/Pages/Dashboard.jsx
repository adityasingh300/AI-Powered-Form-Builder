import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link } from '@inertiajs/react';
import { useState, useEffect } from 'react';
import axios from 'axios';
import {
    Sparkles,
    Upload,
    Plus,
    Search,
    ExternalLink,
    Copy,
    Trash2,
    Edit3,
    BarChart2,
    CopyPlus,
    Globe,
    Lock,
    Webhook,
    X,
    CheckCircle2,
    AlertCircle,
} from 'lucide-react';

const SAMPLE_PROMPTS = [
    'Job application form with resume upload and experience level',
    'Event registration form with dietary preferences and tracks',
    'Customer feedback survey with star rating and recommendations',
    'Bug report ticket form with severity dropdown and screenshot upload',
];

export default function Dashboard({ auth }) {
    const [forms, setForms] = useState([]);
    const [loadingForms, setLoadingForms] = useState(true);
    const [aiPrompt, setAiPrompt] = useState('');
    const [aiLoading, setAiLoading] = useState(false);
    const [importLoading, setImportLoading] = useState(false);
    const [importData, setImportData] = useState(null);
    const [importSaving, setImportSaving] = useState(false);

    const [searchTerm, setSearchTerm] = useState('');
    const [visibilityFilter, setVisibilityFilter] = useState('all');

    const [showNewModal, setShowNewModal] = useState(false);
    const [newFormName, setNewFormName] = useState('');
    const [newFormDesc, setNewFormDesc] = useState('');
    const [creatingBlank, setCreatingBlank] = useState(false);

    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [toast, setToast] = useState(null);

    const showToast = (message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 4000);
    };

    useEffect(() => {
        fetchForms();
    }, []);

    const fetchForms = async () => {
        setLoadingForms(true);
        try {
            const response = await axios.get('/api/forms', { withCredentials: true });
            setForms(response.data);
        } catch (error) {
            console.error('Failed to load forms:', error?.response?.data ?? error);
            showToast('Unable to load forms. Please refresh.', 'error');
        } finally {
            setLoadingForms(false);
        }
    };

    const handleAIGenerate = async (promptOverride = null) => {
        const activePrompt = (promptOverride ?? aiPrompt).trim();
        if (!activePrompt) return;

        setAiLoading(true);
        try {
            const response = await axios.post(
                '/api/forms/generate',
                { prompt: activePrompt },
                { withCredentials: true }
            );

            if (response.data.status === 'completed') {
                setAiPrompt('');
                await fetchForms();
                const modeLabel =
                    response.data.mode === 'local_fallback'
                        ? 'Smart Local Architect'
                        : 'Gemini AI';
                showToast(`Generated "${response.data.form?.name}" via ${modeLabel}!`);
            }
        } catch (error) {
            console.error('Error generating form', error?.response?.data ?? error);
            const msg =
                error?.response?.data?.message ??
                `Generation failed (HTTP ${error?.response?.status ?? 'unknown'})`;
            showToast(msg, 'error');
        } finally {
            setAiLoading(false);
        }
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setImportLoading(true);
        const formData = new FormData();
        formData.append('file', file);

        try {
            await axios.get('/sanctum/csrf-cookie', { withCredentials: true });
            const response = await axios.post('/api/forms/import', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            setImportData(response.data);
        } catch (error) {
            console.error('Import failed', error);
            showToast(
                error?.response?.data?.message ?? 'Failed to import document.',
                'error'
            );
        } finally {
            setImportLoading(false);
            e.target.value = '';
        }
    };

    const handleImportSubmit = async () => {
        if (!importData) return;
        setImportSaving(true);
        try {
            await axios.get('/sanctum/csrf-cookie', { withCredentials: true });
            const response = await axios.post('/api/forms', {
                name: importData.name || 'Imported Form',
                description: 'Imported from document',
                is_public: true,
                fields: importData.fields || [],
            });
            setImportData(null);
            window.location.href = `/forms/${response.data.id}/edit`;
        } catch (error) {
            console.error('Save imported form failed', error);
            showToast('Failed to save imported form.', 'error');
            setImportSaving(false);
        }
    };

    const handleCreateBlank = async (e) => {
        e.preventDefault();
        if (!newFormName.trim()) return;
        setCreatingBlank(true);
        try {
            const response = await axios.post(
                '/api/forms',
                {
                    name: newFormName.trim(),
                    description: newFormDesc.trim() || null,
                    is_public: true,
                    fields: [],
                },
                { withCredentials: true }
            );
            window.location.href = `/forms/${response.data.id}/edit`;
        } catch (error) {
            showToast(
                error?.response?.data?.message ?? 'Failed to create form.',
                'error'
            );
            setCreatingBlank(false);
        }
    };

    const handleDuplicate = async (form) => {
        try {
            const response = await axios.post(
                `/api/forms/${form.id}/duplicate`,
                {},
                { withCredentials: true }
            );
            setForms((prev) => [response.data, ...prev]);
            showToast(`Duplicated "${form.name}".`);
        } catch (error) {
            showToast('Failed to duplicate form.', 'error');
        }
    };

    const handleDeleteConfirm = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            await axios.delete(`/api/forms/${deleteTarget.id}`, { withCredentials: true });
            setForms((prev) => prev.filter((f) => f.id !== deleteTarget.id));
            showToast(`Deleted "${deleteTarget.name}".`);
            setDeleteTarget(null);
        } catch (error) {
            showToast('Failed to delete form.', 'error');
        } finally {
            setDeleting(false);
        }
    };

    const handleCopyLink = async (form) => {
        const sharePath = form.public_token ? `/f/${form.public_token}` : `/forms/${form.id}`;
        const url = `${window.location.origin}${sharePath}`;
        try {
            await navigator.clipboard.writeText(url);
            showToast('Shareable link copied to clipboard!');
        } catch {
            showToast(`Share URL: ${url}`);
        }
    };

    const totalViews = forms.reduce((acc, f) => acc + (f.views_count || 0), 0);
    const totalSubmissions = forms.reduce((acc, f) => acc + (f.submissions_count || 0), 0);
    const avgConversion =
        totalViews > 0 ? Math.min(100, Math.round((totalSubmissions / totalViews) * 100)) : 0;

    const filteredForms = forms.filter((f) => {
        const matchesSearch =
            !searchTerm.trim() ||
            f.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            f.description?.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesVisibility =
            visibilityFilter === 'all' ||
            (visibilityFilter === 'public' && f.is_public) ||
            (visibilityFilter === 'private' && !f.is_public);
        return matchesSearch && matchesVisibility;
    });

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900">
                            Workspace Dashboard
                        </h2>
                        <p className="text-xs text-slate-500">
                            Generate with AI, import documents, or manage active forms and submissions.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowNewModal(true)}
                        className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                    >
                        <Plus size={16} />
                        New Blank Form
                    </button>
                </div>
            }
        >
            <Head title="Dashboard" />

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

            <div className="py-8">
                <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
                    {/* KPI Summary Cards */}
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                Total Forms
                            </p>
                            <p className="mt-2 text-3xl font-bold text-slate-900">{forms.length}</p>
                        </div>
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                Public Forms
                            </p>
                            <p className="mt-2 text-3xl font-bold text-indigo-600">
                                {forms.filter((f) => f.is_public).length}
                            </p>
                        </div>
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                Total Views
                            </p>
                            <p className="mt-2 text-3xl font-bold text-slate-900">{totalViews}</p>
                        </div>
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                Submissions ({avgConversion}% conv.)
                            </p>
                            <p className="mt-2 text-3xl font-bold text-emerald-600">
                                {totalSubmissions}
                            </p>
                        </div>
                    </div>

                    {/* AI Generator & Hybrid Document Importer */}
                    <div className="grid gap-6 lg:grid-cols-3">
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm lg:col-span-2">
                            <div className="mb-3 flex items-center gap-2">
                                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                                    <Sparkles size={18} />
                                </span>
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">
                                        AI Form Architect
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        Describe the form you want — creates fields, options, and validation automatically.
                                    </p>
                                </div>
                            </div>

                            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                                <input
                                    type="text"
                                    className="w-full rounded-xl border-slate-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                    placeholder="E.g. A registration form for a coding bootcamp with dietary info..."
                                    value={aiPrompt}
                                    onChange={(e) => setAiPrompt(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && handleAIGenerate()}
                                />
                                <button
                                    type="button"
                                    onClick={() => handleAIGenerate()}
                                    disabled={aiLoading || importLoading || !aiPrompt.trim()}
                                    className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
                                >
                                    <Sparkles size={16} />
                                    {aiLoading ? 'Generating...' : 'Generate Form'}
                                </button>
                            </div>

                            <div className="mt-3 flex flex-wrap gap-2">
                                {SAMPLE_PROMPTS.map((sample) => (
                                    <button
                                        key={sample}
                                        type="button"
                                        onClick={() => {
                                            setAiPrompt(sample);
                                            handleAIGenerate(sample);
                                        }}
                                        disabled={aiLoading}
                                        className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                                    >
                                        {sample}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
                            <div>
                                <div className="mb-3 flex items-center gap-2">
                                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                                        <Upload size={18} />
                                    </span>
                                    <div>
                                        <h3 className="text-base font-bold text-slate-900">
                                            Import Word / Excel
                                        </h3>
                                        <p className="text-xs text-slate-500">
                                            Hybrid parser + field type inference
                                        </p>
                                    </div>
                                </div>
                                <p className="text-xs leading-relaxed text-slate-600">
                                    Supports <code className="rounded bg-slate-100 px-1">.docx</code>,{' '}
                                    <code className="rounded bg-slate-100 px-1">.xlsx</code>,{' '}
                                    <code className="rounded bg-slate-100 px-1">.xls</code>, and{' '}
                                    <code className="rounded bg-slate-100 px-1">.csv</code> up to 10 MB.
                                </p>
                            </div>

                            <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-5 text-center transition hover:border-violet-400 hover:bg-violet-50/40">
                                <Upload size={20} className="text-violet-600" />
                                <span className="mt-1.5 text-sm font-semibold text-slate-700">
                                    {importLoading ? 'Analyzing Document...' : 'Choose Document to Import'}
                                </span>
                                <span className="mt-0.5 text-xs text-slate-400">
                                    Preview & customize before saving
                                </span>
                                <input
                                    type="file"
                                    accept=".docx,.doc,.xlsx,.xls,.csv"
                                    onChange={handleFileUpload}
                                    className="hidden"
                                    disabled={aiLoading || importLoading}
                                />
                            </label>
                        </div>
                    </div>

                    {/* Forms List */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
                            <h3 className="text-base font-bold text-slate-900">
                                My Forms ({filteredForms.length})
                            </h3>

                            <div className="flex flex-wrap items-center gap-3">
                                <div className="relative">
                                    <Search
                                        size={15}
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                    />
                                    <input
                                        type="text"
                                        placeholder="Search forms..."
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        className="rounded-xl border-slate-300 pl-9 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                    />
                                </div>

                                <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-medium">
                                    {['all', 'public', 'private'].map((filter) => (
                                        <button
                                            key={filter}
                                            type="button"
                                            onClick={() => setVisibilityFilter(filter)}
                                            className={`rounded-lg px-3 py-1 capitalize transition ${
                                                visibilityFilter === filter
                                                    ? 'bg-white text-indigo-700 shadow-sm'
                                                    : 'text-slate-600 hover:text-slate-900'
                                            }`}
                                        >
                                            {filter}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {loadingForms ? (
                            <div className="p-12 text-center text-sm text-slate-500">
                                Loading your forms...
                            </div>
                        ) : filteredForms.length === 0 ? (
                            <div className="p-12 text-center">
                                <p className="text-sm font-medium text-slate-700">
                                    {forms.length === 0
                                        ? 'No forms created yet.'
                                        : 'No forms match your search.'}
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                    Generate one with AI above or click &ldquo;New Blank Form&rdquo; to start from scratch.
                                </p>
                            </div>
                        ) : (
                            <ul className="divide-y divide-slate-100">
                                {filteredForms.map((form) => {
                                    const conv =
                                        form.views_count > 0
                                            ? Math.min(
                                                  100,
                                                  Math.round(
                                                      ((form.submissions_count || 0) /
                                                          form.views_count) *
                                                          100
                                                  )
                                              )
                                            : 0;
                                    return (
                                        <li
                                            key={form.id}
                                            className="flex flex-col justify-between gap-4 px-6 py-4 transition hover:bg-slate-50/70 md:flex-row md:items-center"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <Link
                                                        href={`/forms/${form.id}/edit`}
                                                        className="truncate text-base font-semibold text-slate-900 hover:text-indigo-600"
                                                    >
                                                        {form.name}
                                                    </Link>
                                                    <span
                                                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                                            form.is_public
                                                                ? 'bg-emerald-50 text-emerald-700'
                                                                : 'bg-slate-100 text-slate-600'
                                                        }`}
                                                    >
                                                        {form.is_public ? (
                                                            <Globe size={11} />
                                                        ) : (
                                                            <Lock size={11} />
                                                        )}
                                                        {form.is_public ? 'Public' : 'Private'}
                                                    </span>
                                                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                                                        v{form.version || 1}
                                                    </span>
                                                    {form.webhook_url && (
                                                        <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-700">
                                                            <Webhook size={11} /> Webhook
                                                        </span>
                                                    )}
                                                </div>

                                                {form.description && (
                                                    <p className="mt-1 truncate text-xs text-slate-500">
                                                        {form.description}
                                                    </p>
                                                )}

                                                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                                                    <span>{form.fields?.length || 0} fields</span>
                                                    <span>{form.views_count || 0} views</span>
                                                    <span>
                                                        {form.submissions_count || 0} submissions
                                                    </span>
                                                    {form.views_count > 0 && (
                                                        <span>{conv}% conversion</span>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2">
                                                <Link
                                                    href={`/forms/${form.id}/edit`}
                                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                                                >
                                                    <Edit3 size={14} /> Edit
                                                </Link>
                                                <Link
                                                    href={`/forms/${form.id}/submissions`}
                                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                                                >
                                                    <BarChart2 size={14} /> Submissions
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => handleCopyLink(form)}
                                                    title="Copy share link"
                                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                                                >
                                                    <Copy size={14} /> Share
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDuplicate(form)}
                                                    title="Duplicate form"
                                                    className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                                                >
                                                    <CopyPlus size={14} />
                                                </button>
                                                <a
                                                    href={`/forms/${form.id}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    title="Open public form"
                                                    className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1.5 text-blue-600 hover:bg-blue-50"
                                                >
                                                    <ExternalLink size={14} />
                                                </a>
                                                <button
                                                    type="button"
                                                    onClick={() => setDeleteTarget(form)}
                                                    title="Delete form"
                                                    className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </div>
                </div>
            </div>

            {/* Import Review Modal */}
            {importData && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
                    <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                            <div>
                                <h3 className="text-lg font-bold text-slate-900">
                                    Review Imported Fields
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Mode: {importData.mode === 'hybrid_ai' ? 'Hybrid AI Refinement' : 'Deterministic + Smart Type Inference'}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setImportData(null)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-6">
                            <div className="mb-4">
                                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    Form Name
                                </label>
                                <input
                                    type="text"
                                    value={importData.name || ''}
                                    onChange={(e) =>
                                        setImportData((prev) => ({ ...prev, name: e.target.value }))
                                    }
                                    className="w-full rounded-xl border-slate-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                />
                            </div>

                            <div className="overflow-hidden rounded-xl border border-slate-200">
                                <table className="min-w-full divide-y divide-slate-200">
                                    <thead className="bg-slate-50">
                                        <tr>
                                            <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-slate-500">
                                                Label
                                            </th>
                                            <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-slate-500">
                                                Inferred Type
                                            </th>
                                            <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-slate-500">
                                                Required
                                            </th>
                                            <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-slate-500">
                                                Options
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 bg-white">
                                        {(importData.fields || []).map((f, i) => (
                                            <tr key={i}>
                                                <td className="px-4 py-2.5 text-sm font-medium text-slate-900">
                                                    {f.label}
                                                </td>
                                                <td className="px-4 py-2.5 text-sm">
                                                    <span className="inline-flex items-center rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                                                        {f.type}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-2.5 text-sm text-slate-600">
                                                    {f.required ? 'Yes' : 'No'}
                                                </td>
                                                <td className="px-4 py-2.5 text-xs text-slate-500">
                                                    {f.options?.length ? f.options.join(', ') : '—'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
                            <button
                                type="button"
                                onClick={() => setImportData(null)}
                                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleImportSubmit}
                                disabled={importSaving}
                                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                            >
                                {importSaving ? 'Opening Builder...' : 'Import & Open Builder'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Create Blank Form Modal */}
            {showNewModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                    <form
                        onSubmit={handleCreateBlank}
                        className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                            <h3 className="text-lg font-bold text-slate-900">Create Blank Form</h3>
                            <button
                                type="button"
                                onClick={() => setShowNewModal(false)}
                                className="text-slate-400 hover:text-slate-600"
                            >
                                <X size={18} />
                            </button>
                        </div>
                        <div className="space-y-4 p-6">
                            <div>
                                <label className="mb-1 block text-sm font-medium text-slate-700">
                                    Form Title
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={newFormName}
                                    onChange={(e) => setNewFormName(e.target.value)}
                                    placeholder="E.g. Customer Onboarding Questionnaire"
                                    className="w-full rounded-xl border-slate-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                />
                            </div>
                            <div>
                                <label className="mb-1 block text-sm font-medium text-slate-700">
                                    Description (optional)
                                </label>
                                <textarea
                                    rows={3}
                                    value={newFormDesc}
                                    onChange={(e) => setNewFormDesc(e.target.value)}
                                    placeholder="Brief summary shown to respondents..."
                                    className="w-full rounded-xl border-slate-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                />
                            </div>
                        </div>
                        <div className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
                            <button
                                type="button"
                                onClick={() => setShowNewModal(false)}
                                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={creatingBlank || !newFormName.trim()}
                                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                            >
                                {creatingBlank ? 'Creating...' : 'Create & Edit'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                    <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white p-6 shadow-2xl">
                        <h3 className="text-lg font-bold text-slate-900">Delete Form?</h3>
                        <p className="mt-2 text-sm text-slate-600">
                            Are you sure you want to permanently delete{' '}
                            <span className="font-semibold text-slate-900">
                                &ldquo;{deleteTarget.name}&rdquo;
                            </span>
                            ? All fields, versions, and collected submissions will be removed.
                        </p>
                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setDeleteTarget(null)}
                                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleDeleteConfirm}
                                disabled={deleting}
                                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                            >
                                {deleting ? 'Deleting...' : 'Delete Permanently'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AuthenticatedLayout>
    );
}
