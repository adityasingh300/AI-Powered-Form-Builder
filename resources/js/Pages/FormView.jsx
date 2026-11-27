import { Head } from '@inertiajs/react';
import { useState } from 'react';
import axios from 'axios';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import FormRenderer from '@/Components/FormRenderer';
import { getFieldKey, isFieldVisible } from '@/utils/formHelpers';

export default function FormView({ form }) {
    const [formData, setFormData] = useState({});
    const [errors, setErrors] = useState({});
    const [submitted, setSubmitted] = useState(false);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setErrors({});

        const submissionData = new FormData();
        const visibleKeys = new Set(
            (form.fields || [])
                .filter((f) => f.type !== 'heading' && isFieldVisible(f, formData))
                .map((f) => getFieldKey(f))
        );

        Object.entries(formData).forEach(([key, val]) => {
            if (!visibleKeys.has(key) || val === null || val === undefined) {
                return;
            }
            if (Array.isArray(val)) {
                val.forEach((item) => submissionData.append(`data[${key}][]`, item));
            } else if (val instanceof File) {
                submissionData.append(`data[${key}]`, val);
            } else if (String(val) !== '') {
                submissionData.append(`data[${key}]`, val);
            }
        });

        try {
            await axios.post(`/api/forms/${form.id}/submissions`, submissionData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            setSubmitted(true);
        } catch (error) {
            console.error('Submission failed', error);
            if (error.response?.data?.errors) {
                const formattedErrors = {};
                Object.keys(error.response.data.errors).forEach((key) => {
                    const fieldName = key.replace(/^data\./, '').replace(/\.\d+$/, '');
                    formattedErrors[fieldName] = error.response.data.errors[key][0];
                });
                setErrors(formattedErrors);
            } else {
                setErrors({
                    _general:
                        error.response?.data?.message ||
                        'An error occurred during submission. Please check your inputs and try again.',
                });
            }
        } finally {
            setLoading(false);
        }
    };

    if (submitted) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
                <Head title={`Submitted - ${form.name}`} />
                <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-lg">
                    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                        <CheckCircle2 size={30} />
                    </div>
                    <h2 className="text-2xl font-bold text-slate-900">Response Recorded!</h2>
                    <p className="mt-2 text-sm text-slate-600">
                        Thank you for completing <span className="font-semibold">{form.name}</span>.
                    </p>
                    <button
                        type="button"
                        onClick={() => {
                            setFormData({});
                            setErrors({});
                            setSubmitted(false);
                        }}
                        className="mt-6 inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                        <RotateCcw size={15} /> Submit Another Response
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-100 to-slate-200/60 px-4 py-10 sm:px-6 lg:px-8">
            <Head title={form.name} />
            <FormRenderer
                form={form}
                formData={formData}
                setFormData={setFormData}
                errors={errors}
                loading={loading}
                onSubmit={handleSubmit}
            />
        </div>
    );
}
