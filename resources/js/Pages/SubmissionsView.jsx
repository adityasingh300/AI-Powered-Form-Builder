import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';
import {
    Download,
    ArrowLeft,
    Search,
    X,
    Star,
    Eye,
    Edit3,
    FileText,
} from 'lucide-react';
import { getFieldKey } from '@/utils/formHelpers';

export default function SubmissionsView({
    auth,
    form,
    submissions,
    analytics,
    filters = {},
}) {
    const [searchQuery, setSearchQuery] = useState(filters.search || '');
    const [selectedSubmission, setSelectedSubmission] = useState(null);

    const allInputFields = (form.fields || []).filter((f) => f.type !== 'heading');
    const previewFields = allInputFields.slice(0, 5);

    const totalSubmissions = analytics?.total_submissions ?? submissions.total ?? 0;
    const viewsCount = analytics?.views_count ?? form.views_count ?? 0;
    const conversionRate = analytics?.conversion_rate ?? 0;
    const choiceDistributions = analytics?.choice_distributions ?? [];
    const ratingSummaries = analytics?.rating_summaries ?? [];
    const dailySubmissions = analytics?.daily_submissions ?? [];

    const maxDailyCount = Math.max(1, ...dailySubmissions.map((d) => d.count));

    const handleSearch = (e) => {
        e.preventDefault();
        router.get(
            route('forms.submissions', form.id),
            searchQuery.trim() ? { search: searchQuery.trim() } : {},
            { preserveScroll: true }
        );
    };

    const handleClearSearch = () => {
        setSearchQuery('');
        router.get(route('forms.submissions', form.id), {}, { preserveScroll: true });
    };

    const exportHref = searchQuery.trim()
        ? `/api/forms/${form.id}/export?search=${encodeURIComponent(searchQuery.trim())}`
        : `/api/forms/${form.id}/export`;

    const parseSubmissionData = (sub) =>
        typeof sub.data === 'string' ? JSON.parse(sub.data || '{}') : sub.data || {};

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
                        <div>
                            <h2 className="text-lg font-bold text-slate-900">
                                {form.name} &mdash; Submissions
                            </h2>
                            <p className="text-xs text-slate-500">
                                Real-time response analytics, search, and CSV export
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <Link
                            href={route('forms.edit', form.id)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                            <Edit3 size={14} /> Edit Form
                        </Link>
                        <a
                            href={exportHref}
                            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
                        >
                            <Download size={15} />
                            Export CSV
                        </a>
                    </div>
                </div>
            }
        >
            <Head title={`${form.name} - Submissions`} />

            <div className="py-8">
                <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
                    {/* KPI Cards */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                Total Submissions
                            </p>
                            <p className="mt-2 text-3xl font-bold text-indigo-700">
                                {totalSubmissions}
                            </p>
                        </div>
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                Public Page Views
                            </p>
                            <p className="mt-2 text-3xl font-bold text-slate-900">{viewsCount}</p>
                        </div>
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                Conversion Rate
                            </p>
                            <p className="mt-2 text-3xl font-bold text-emerald-600">
                                {conversionRate}%
                            </p>
                        </div>
                    </div>

                    {/* 14-Day Activity + Choice & Rating Analytics */}
                    <div className="grid gap-6 lg:grid-cols-2">
                        {dailySubmissions.length > 0 && (
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
                                <h3 className="text-sm font-bold text-slate-900">
                                    14-Day Submission Trend
                                </h3>
                                <p className="mb-4 text-xs text-slate-500">
                                    Daily submission volume across the past two weeks
                                </p>
                                <div className="flex h-36 items-end gap-1.5 pt-2">
                                    {dailySubmissions.map((day) => {
                                        const pct = Math.round((day.count / maxDailyCount) * 100);
                                        return (
                                            <div
                                                key={day.date}
                                                className="group flex flex-1 flex-col items-center justify-end gap-1.5"
                                                title={`${day.label}: ${day.count} submissions`}
                                            >
                                                <span className="text-[10px] font-semibold text-slate-500 opacity-0 transition group-hover:opacity-100">
                                                    {day.count}
                                                </span>
                                                <div className="flex h-24 w-full items-end rounded-md bg-slate-100 p-0.5">
                                                    <div
                                                        className="w-full rounded-sm bg-indigo-500 transition-all"
                                                        style={{
                                                            height:
                                                                day.count > 0
                                                                    ? `${Math.max(10, pct)}%`
                                                                    : '0%',
                                                        }}
                                                    />
                                                </div>
                                                <span className="text-[10px] text-slate-400">
                                                    {day.label.split(' ')[1]}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {ratingSummaries.map((rating) => (
                            <div
                                key={rating.key}
                                className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm"
                            >
                                <div className="flex items-start justify-between">
                                    <div>
                                        <h3 className="text-sm font-bold text-slate-900">
                                            {rating.label}
                                        </h3>
                                        <p className="text-xs text-slate-500">
                                            {rating.count} ratings collected
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-amber-700">
                                        <Star size={16} className="fill-amber-400 text-amber-400" />
                                        <span className="text-lg font-bold">{rating.average}</span>
                                        <span className="text-xs">/ 5</span>
                                    </div>
                                </div>
                                <div className="mt-4 space-y-2">
                                    {[5, 4, 3, 2, 1].map((star) => {
                                        const count = rating.stars?.[star] ?? 0;
                                        const pct =
                                            rating.count > 0
                                                ? Math.round((count / rating.count) * 100)
                                                : 0;
                                        return (
                                            <div key={star} className="flex items-center gap-2 text-xs">
                                                <span className="w-10 font-medium text-slate-600">
                                                    {star} ★
                                                </span>
                                                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                                                    <div
                                                        className="h-full rounded-full bg-amber-400"
                                                        style={{ width: `${pct}%` }}
                                                    />
                                                </div>
                                                <span className="w-12 text-right text-slate-500">
                                                    {count} ({pct}%)
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>

                    {choiceDistributions.length > 0 && (
                        <div className="grid gap-6 md:grid-cols-2">
                            {choiceDistributions.map((dist) => (
                                <div
                                    key={dist.key}
                                    className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm"
                                >
                                    <div className="mb-3 flex items-center justify-between">
                                        <h3 className="text-sm font-bold text-slate-900">
                                            {dist.label}
                                        </h3>
                                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                            {dist.type}
                                        </span>
                                    </div>
                                    <div className="space-y-2.5">
                                        {dist.options.map((opt) => (
                                            <div key={opt.label}>
                                                <div className="mb-1 flex items-center justify-between text-xs">
                                                    <span className="font-medium text-slate-700">
                                                        {opt.label}
                                                    </span>
                                                    <span className="font-semibold text-indigo-700">
                                                        {opt.count} ({opt.percentage}%)
                                                    </span>
                                                </div>
                                                <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-50">
                                                    <div
                                                        className="h-full rounded-full bg-indigo-600 transition-all"
                                                        style={{ width: `${opt.percentage}%` }}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Submissions Table */}
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
                            <h3 className="text-base font-bold text-slate-900">
                                Responses ({submissions.total})
                            </h3>
                            <form onSubmit={handleSearch} className="flex items-center gap-2">
                                <div className="relative">
                                    <Search
                                        size={15}
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                    />
                                    <input
                                        type="text"
                                        placeholder="Search responses..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="rounded-xl border-slate-300 pl-9 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                                >
                                    Search
                                </button>
                                {filters.search && (
                                    <button
                                        type="button"
                                        onClick={handleClearSearch}
                                        className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
                                    >
                                        Clear
                                    </button>
                                )}
                            </form>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-slate-200">
                                <thead className="bg-slate-50">
                                    <tr>
                                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                                            Submitted
                                        </th>
                                        {previewFields.map((field) => (
                                            <th
                                                key={getFieldKey(field)}
                                                className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500"
                                            >
                                                {field.label}
                                            </th>
                                        ))}
                                        <th className="px-6 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                                            Details
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 bg-white">
                                    {submissions.data.map((submission) => {
                                        const data = parseSubmissionData(submission);
                                        return (
                                            <tr
                                                key={submission.id}
                                                onClick={() => setSelectedSubmission(submission)}
                                                className="cursor-pointer transition hover:bg-slate-50"
                                            >
                                                <td className="whitespace-nowrap px-6 py-4 text-xs text-slate-500">
                                                    {new Date(submission.created_at).toLocaleString()}
                                                </td>
                                                {previewFields.map((field) => {
                                                    const key = getFieldKey(field);
                                                    let val = data[key];
                                                    if (Array.isArray(val)) val = val.join(', ');
                                                    if (typeof val === 'boolean') val = val ? 'Yes' : 'No';
                                                    return (
                                                        <td
                                                            key={key}
                                                            className="max-w-[200px] truncate whitespace-nowrap px-6 py-4 text-sm text-slate-900"
                                                        >
                                                            {val !== undefined && val !== null && val !== ''
                                                                ? String(val)
                                                                : '—'}
                                                        </td>
                                                    );
                                                })}
                                                <td className="whitespace-nowrap px-6 py-4 text-right">
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setSelectedSubmission(submission);
                                                        }}
                                                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                                                    >
                                                        <Eye size={13} /> Inspect
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {submissions.data.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan={previewFields.length + 2}
                                                className="px-6 py-12 text-center text-sm text-slate-500"
                                            >
                                                {filters.search
                                                    ? 'No submissions match your search filter.'
                                                    : 'No submissions recorded yet.'}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {submissions.total > submissions.per_page && (
                            <div className="flex items-center justify-between border-t border-slate-200 bg-white px-6 py-3">
                                <p className="text-xs text-slate-600">
                                    Showing <span className="font-semibold">{submissions.from}</span> to{' '}
                                    <span className="font-semibold">{submissions.to}</span> of{' '}
                                    <span className="font-semibold">{submissions.total}</span> results
                                </p>
                                <div className="flex gap-2">
                                    {submissions.prev_page_url && (
                                        <Link
                                            href={submissions.prev_page_url}
                                            className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                        >
                                            Previous
                                        </Link>
                                    )}
                                    {submissions.next_page_url && (
                                        <Link
                                            href={submissions.next_page_url}
                                            className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                        >
                                            Next
                                        </Link>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Full Submission Detail Modal */}
            {selectedSubmission && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                    <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                            <div>
                                <h3 className="text-lg font-bold text-slate-900">
                                    Submission #{selectedSubmission.id}
                                </h3>
                                <p className="text-xs text-slate-500">
                                    {new Date(selectedSubmission.created_at).toLocaleString()} &middot; IP:{' '}
                                    {selectedSubmission.ip_address || 'unknown'}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedSubmission(null)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="flex-1 space-y-4 overflow-y-auto p-6">
                            {(() => {
                                const data = parseSubmissionData(selectedSubmission);
                                return allInputFields.map((field) => {
                                    const key = getFieldKey(field);
                                    const val = data[key];
                                    const formatted = Array.isArray(val)
                                        ? val.join(', ')
                                        : typeof val === 'boolean'
                                        ? val
                                            ? 'Yes'
                                            : 'No'
                                        : val;

                                    return (
                                        <div
                                            key={key}
                                            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                                        >
                                            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                                {field.label}
                                            </div>
                                            <div className="mt-1 text-sm text-slate-900">
                                                {field.type === 'file' && formatted ? (
                                                    <a
                                                        href={`/storage/${formatted}`}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="inline-flex items-center gap-1.5 font-medium text-indigo-600 hover:underline"
                                                    >
                                                        <FileText size={14} /> {formatted}
                                                    </a>
                                                ) : formatted !== undefined &&
                                                  formatted !== null &&
                                                  formatted !== '' ? (
                                                    <span className="whitespace-pre-wrap">
                                                        {String(formatted)}
                                                    </span>
                                                ) : (
                                                    <span className="text-slate-400">Not provided</span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                });
                            })()}
                        </div>

                        <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-6 py-3">
                            <button
                                type="button"
                                onClick={() => setSelectedSubmission(null)}
                                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AuthenticatedLayout>
    );
}
