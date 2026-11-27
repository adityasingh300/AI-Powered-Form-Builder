import ApplicationLogo from '@/Components/ApplicationLogo';
import { Link } from '@inertiajs/react';

export default function GuestLayout({ children }) {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-indigo-50/40 to-violet-50/40 px-4 py-8">
            <div className="mb-6">
                <Link href="/">
                    <ApplicationLogo className="h-11 w-11" showText textClassName="text-2xl" />
                </Link>
            </div>

            <div className="w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-white px-6 py-7 shadow-xl shadow-slate-200/50 sm:max-w-md sm:px-8">
                {children}
            </div>
        </div>
    );
}
