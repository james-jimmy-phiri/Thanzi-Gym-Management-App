import { ButtonHTMLAttributes } from 'react';

export default function PrimaryButton({
    className = '',
    disabled,
    children,
    ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
    return (
        <button
            {...props}
            className={
                `inline-flex items-center rounded-xl border border-transparent bg-[var(--accent)] px-4 py-2 text-xs font-semibold uppercase tracking-widest text-[var(--accent-ink)] shadow-sm transition duration-150 ease-in-out hover:bg-[var(--accent-strong)] hover:text-white hover:shadow focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:ring-offset-2 active:scale-[0.98] active:opacity-90 ${
                    disabled && 'opacity-25'
                } ` + className
            }
            disabled={disabled}
        >
            {children}
        </button>
    );
}
