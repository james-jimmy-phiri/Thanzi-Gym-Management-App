import { ReactNode } from 'react';

interface StatCardProps {
    label: string;
    value: string | number;
    hint?: string;
    icon?: ReactNode;
}

export default function StatCard({ label, value, hint, icon }: StatCardProps) {
    return (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm transition hover:shadow-md dark:border-night-line dark:bg-night-800 dark:shadow-none">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-gray-500 dark:text-night-variant">
                        {label}
                    </p>
                    <p className="mt-2 text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
                        {value}
                    </p>
                    {hint && (
                        <p className="mt-1 truncate text-xs text-gray-500 dark:text-night-variant">
                            {hint}
                        </p>
                    )}
                </div>
                {icon && (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-strong)] dark:text-[var(--accent)] [&>svg]:h-5 [&>svg]:w-5">
                        {icon}
                    </span>
                )}
            </div>
        </div>
    );
}
