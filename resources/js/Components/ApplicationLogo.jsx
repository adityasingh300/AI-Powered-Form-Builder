export default function ApplicationLogo({ className = 'h-9 w-9', showText = false, textClassName = '' }) {
    return (
        <span className="inline-flex items-center gap-2.5">
            <svg
                className={className}
                viewBox="0 0 40 40"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
            >
                <defs>
                    <linearGradient id="formcraft_grad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#4F46E5" />
                        <stop offset="100%" stopColor="#7C3AED" />
                    </linearGradient>
                </defs>
                <rect width="40" height="40" rx="11" fill="url(#formcraft_grad)" />
                <rect x="9" y="10" width="14" height="3.2" rx="1.6" fill="white" />
                <rect x="9" y="17.5" width="22" height="3.2" rx="1.6" fill="white" fillOpacity="0.9" />
                <rect x="9" y="25" width="16" height="3.2" rx="1.6" fill="white" fillOpacity="0.8" />
                <path
                    d="M29.5 7.5L30.8 10.7L34 12L30.8 13.3L29.5 16.5L28.2 13.3L25 12L28.2 10.7L29.5 7.5Z"
                    fill="#FDE047"
                />
            </svg>
            {showText && (
                <span className={`font-bold tracking-tight text-slate-900 ${textClassName}`}>
                    FormCraft <span className="text-indigo-600">AI</span>
                </span>
            )}
        </span>
    );
}
