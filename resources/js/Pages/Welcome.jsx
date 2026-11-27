import ApplicationLogo from '@/Components/ApplicationLogo';
import { Head, Link } from '@inertiajs/react';
import {
    Sparkles,
    Layers,
    FileSpreadsheet,
    Code2,
    GitBranch,
    Webhook,
    BarChart3,
    ArrowRight,
    CheckCircle2,
    SlidersHorizontal,
} from 'lucide-react';

const FEATURES = [
    {
        icon: Sparkles,
        title: 'AI Form Architect',
        description:
            'Describe any workflow in plain English to generate complete multi-field schemas or refine existing forms with Gemini AI and local fallback.',
        color: 'bg-indigo-50 text-indigo-600',
    },
    {
        icon: FileSpreadsheet,
        title: 'Hybrid Document Import',
        description:
            'Upload .docx, .xlsx, .xls, or .csv files. Extracts fields deterministically with PhpWord & PhpSpreadsheet, then infers types, options, and validation.',
        color: 'bg-violet-50 text-violet-600',
    },
    {
        icon: Code2,
        title: 'Two-Way Visual & JSON Sync',
        description:
            'Drag-and-drop canvas backed by an integrated Monaco JSON Schema editor. Every visual tweak or raw JSON edit stays seamlessly synchronized.',
        color: 'bg-sky-50 text-sky-600',
    },
    {
        icon: SlidersHorizontal,
        title: 'Conditional Logic & Validation',
        description:
            'Show or hide fields dynamically based on answers, and enforce matching client + Laravel server-side rules across all 12 field types.',
        color: 'bg-emerald-50 text-emerald-600',
    },
    {
        icon: GitBranch,
        title: 'Versioning & One-Click Rollback',
        description:
            'Every schema update or AI edit snapshots a version history entry so you can inspect changes and restore any previous version safely.',
        color: 'bg-amber-50 text-amber-600',
    },
    {
        icon: Webhook,
        title: 'Webhooks, Analytics & CSV Export',
        description:
            'Dispatch queued JSON webhooks on every submission, track conversion rates and choice breakdowns, search responses, and export clean CSVs.',
        color: 'bg-rose-50 text-rose-600',
    },
];

export default function Welcome({ auth }) {
    return (
        <>
            <Head title="FormCraft AI — AI-Powered Form Builder" />
            <div className="min-h-screen bg-slate-50 text-slate-900">
                {/* Navigation */}
                <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur">
                    <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
                        <Link href="/">
                            <ApplicationLogo className="h-9 w-9" showText textClassName="text-lg" />
                        </Link>
                        <nav className="flex items-center gap-3">
                            {auth.user ? (
                                <Link
                                    href={route('dashboard')}
                                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                                >
                                    Open Dashboard
                                    <ArrowRight size={16} />
                                </Link>
                            ) : (
                                <>
                                    <Link
                                        href={route('login')}
                                        className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
                                    >
                                        Log in
                                    </Link>
                                    <Link
                                        href={route('register')}
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                                    >
                                        Get Started
                                        <ArrowRight size={16} />
                                    </Link>
                                </>
                            )}
                        </nav>
                    </div>
                </header>

                {/* Hero */}
                <section className="relative overflow-hidden border-b border-slate-200/70 bg-gradient-to-b from-white via-indigo-50/30 to-slate-50 py-16 sm:py-24">
                    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                        <div className="grid items-center gap-12 lg:grid-cols-2">
                            <div>
                                <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700">
                                    <Sparkles size={14} />
                                    Laravel + React + Inertia + Gemini AI
                                </div>
                                <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
                                    Design smart forms in{' '}
                                    <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                                        seconds
                                    </span>
                                    .
                                </h1>
                                <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600">
                                    Generate structured schemas from natural language prompts, import existing Word or Excel documents, fine-tune with drag-and-drop or Monaco JSON, and collect validated responses with live analytics.
                                </p>

                                <div className="mt-8 flex flex-wrap items-center gap-4">
                                    <Link
                                        href={auth.user ? route('dashboard') : route('register')}
                                        className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700"
                                    >
                                        {auth.user ? 'Go to My Forms' : 'Start Building Free'}
                                        <ArrowRight size={18} />
                                    </Link>
                                    {!auth.user && (
                                        <Link
                                            href={route('login')}
                                            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                                        >
                                            Sign In
                                        </Link>
                                    )}
                                </div>

                                <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
                                    <span className="inline-flex items-center gap-1.5">
                                        <CheckCircle2 size={16} className="text-emerald-600" /> 12 Field Types
                                    </span>
                                    <span className="inline-flex items-center gap-1.5">
                                        <CheckCircle2 size={16} className="text-emerald-600" /> Conditional Show-If Rules
                                    </span>
                                    <span className="inline-flex items-center gap-1.5">
                                        <CheckCircle2 size={16} className="text-emerald-600" /> Version Rollback & Webhooks
                                    </span>
                                </div>
                            </div>

                            {/* Interactive Preview Card */}
                            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl shadow-slate-200/70">
                                <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                                    <div className="flex items-center gap-2">
                                        <span className="h-3 w-3 rounded-full bg-rose-400" />
                                        <span className="h-3 w-3 rounded-full bg-amber-400" />
                                        <span className="h-3 w-3 rounded-full bg-emerald-400" />
                                        <span className="ml-2 text-xs font-medium text-slate-400">
                                            schema-architect.json
                                        </span>
                                    </div>
                                    <span className="rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                                        2-Way Synced
                                    </span>
                                </div>

                                <div className="rounded-xl bg-slate-900 p-4 font-mono text-xs leading-relaxed text-indigo-200">
                                    <div className="text-slate-400">// Prompt: &quot;Engineering role application with conditional relocation&quot;</div>
                                    <div className="mt-2">
                                        {'{'} <span className="text-emerald-300">&quot;name&quot;</span>: <span className="text-amber-200">&quot;work_mode&quot;</span>, <span className="text-emerald-300">&quot;type&quot;</span>: <span className="text-amber-200">&quot;radio&quot;</span>, <span className="text-emerald-300">&quot;options&quot;</span>: [<span className="text-amber-200">&quot;Remote&quot;</span>, <span className="text-amber-200">&quot;On-Site&quot;</span>] {'}'},
                                    </div>
                                    <div>
                                        {'{'} <span className="text-emerald-300">&quot;name&quot;</span>: <span className="text-amber-200">&quot;relocation_ready&quot;</span>, <span className="text-emerald-300">&quot;show_if&quot;</span>: {'{'} <span className="text-emerald-300">&quot;field&quot;</span>: <span className="text-amber-200">&quot;work_mode&quot;</span>, <span className="text-emerald-300">&quot;equals&quot;</span>: <span className="text-amber-200">&quot;On-Site&quot;</span> {'}'} {'}'}
                                    </div>
                                </div>

                                <div className="mt-5 grid grid-cols-3 gap-3">
                                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                                        <Layers size={18} className="text-indigo-600" />
                                        <div className="mt-2 text-xs font-semibold text-slate-800">Drag & Drop</div>
                                        <div className="text-[11px] text-slate-500">Visual reorder</div>
                                    </div>
                                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                                        <BarChart3 size={18} className="text-emerald-600" />
                                        <div className="mt-2 text-xs font-semibold text-slate-800">Analytics</div>
                                        <div className="text-[11px] text-slate-500">Live charts</div>
                                    </div>
                                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                                        <Webhook size={18} className="text-violet-600" />
                                        <div className="mt-2 text-xs font-semibold text-slate-800">Webhooks</div>
                                        <div className="text-[11px] text-slate-500">JSON events</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Features Grid */}
                <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
                    <div className="mx-auto max-w-2xl text-center">
                        <h2 className="text-3xl font-bold tracking-tight text-slate-900">
                            Everything needed from prompt to production data
                        </h2>
                        <p className="mt-3 text-slate-600">
                            Built with strict server-side schema validation, full version snapshots, and rich response analytics.
                        </p>
                    </div>

                    <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {FEATURES.map((feat) => {
                            const Icon = feat.icon;
                            return (
                                <div
                                    key={feat.title}
                                    className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                                >
                                    <div className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${feat.color}`}>
                                        <Icon size={22} />
                                    </div>
                                    <h3 className="mt-4 text-lg font-semibold text-slate-900">{feat.title}</h3>
                                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{feat.description}</p>
                                </div>
                            );
                        })}
                    </div>
                </section>

                {/* Footer */}
                <footer className="border-t border-slate-200 bg-white py-8 text-center text-sm text-slate-500">
                    FormCraft AI &mdash; Built by <span className="font-semibold text-slate-700">Aditya Kumar</span>
                </footer>
            </div>
        </>
    );
}
