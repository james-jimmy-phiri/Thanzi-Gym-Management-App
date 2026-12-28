import { Camera, X } from 'lucide-react';
import { useEffect, useState } from 'react';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASSES: Record<AvatarSize, string> = {
    xs: 'h-7 w-7 text-[11px]',
    sm: 'h-9 w-9 text-xs',
    md: 'h-11 w-11 text-sm',
    lg: 'h-14 w-14 text-base',
    xl: 'h-20 w-20 text-xl',
};

function getInitials(name?: string | null): string {
    if (!name) return '?';
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Avatar({
    src,
    name,
    size = 'sm',
    className = '',
}: {
    src?: string | null;
    name?: string | null;
    size?: AvatarSize;
    className?: string;
}) {
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        setFailed(false);
    }, [src]);

    const sizeCls = SIZE_CLASSES[size];

    if (src && !failed) {
        return (
            <img
                src={src}
                alt={name ?? 'Avatar'}
                onError={() => setFailed(true)}
                className={`${sizeCls} shrink-0 rounded-full object-cover ring-1 ring-line dark:ring-night-line ${className}`}
            />
        );
    }

    return (
        <span
            aria-label={name ?? 'Avatar'}
            className={`${sizeCls} flex shrink-0 items-center justify-center rounded-full bg-brand/10 font-semibold text-brand ring-1 ring-brand/15 dark:bg-night-primary/15 dark:text-night-primary dark:ring-night-primary/25 ${className}`}
        >
            {getInitials(name)}
        </span>
    );
}

export function AvatarUpload({
    currentUrl,
    name,
    file,
    removed = false,
    onChange,
    onRemove,
    error,
    label = 'Profile photo',
    hint = 'PNG, JPG or WEBP up to 4 MB.',
}: {
    currentUrl?: string | null;
    name?: string | null;
    file: File | null;
    removed?: boolean;
    onChange: (file: File | null) => void;
    onRemove?: () => void;
    error?: string;
    label?: string;
    hint?: string;
}) {
    const [preview, setPreview] = useState<string | null>(null);

    useEffect(() => {
        if (!file) {
            setPreview(null);
            return;
        }
        const url = URL.createObjectURL(file);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);

    const displayUrl = preview ?? (removed ? null : currentUrl ?? null);

    return (
        <div>
            <label className="block text-body-sm font-medium text-ink dark:text-night-ink">
                {label}
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-4">
                <Avatar src={displayUrl} name={name} size="lg" />
                <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-surface-low dark:border-night-line dark:bg-night-800 dark:text-night-ink dark:hover:bg-night-700">
                        <Camera className="h-3.5 w-3.5" />
                        {displayUrl ? 'Change photo' : 'Upload photo'}
                        <input
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            onChange={(e) => onChange(e.target.files?.[0] ?? null)}
                        />
                    </label>
                    {displayUrl && onRemove && (
                        <button
                            type="button"
                            onClick={() => {
                                onChange(null);
                                onRemove();
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 dark:border-night-line dark:text-red-400 dark:hover:bg-red-500/10"
                        >
                            <X className="h-3.5 w-3.5" />
                            Remove
                        </button>
                    )}
                </div>
            </div>
            <p className="mt-1 text-xs text-ink-variant dark:text-night-variant">{hint}</p>
            {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
        </div>
    );
}
