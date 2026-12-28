import CheckInResultModal, {
    CheckInResult,
} from '@/Components/dashboard/CheckInResultModal';
import { router } from '@inertiajs/react';
import axios from 'axios';
import {
    AlertCircle,
    ArrowRight,
    CheckCircle2,
    QrCode,
    Search,
    UserCheck,
    X,
} from 'lucide-react';
import { FormEvent, lazy, Suspense, useRef, useState } from 'react';

const QrScannerModal = lazy(
    () => import('@/Components/dashboard/QrScannerModal'),
);

export default function CheckInPanel({
    currency,
    reloadProps = ['stats', 'todayBreakdown', 'attendanceSeries', 'recentMembers', 'activity'],
}: {
    currency: string;
    reloadProps?: string[];
}) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [identifier, setIdentifier] = useState('');
    const [scanning, setScanning] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [lastCheckedIn, setLastCheckedIn] = useState<{
        name: string;
        duplicate: boolean;
    } | null>(null);
    const [result, setResult] = useState<CheckInResult | null>(null);

    const submit = async (
        value: string,
        source: 'manual' | 'qr' | 'barcode',
    ) => {
        const trimmed = value.trim();
        if (!trimmed || submitting) {
            return;
        }

        setSubmitting(true);
        setError(null);

        try {
            const { data } = await axios.post<CheckInResult>(
                route('dashboard.check-in'),
                { identifier: trimmed, source },
            );
            setResult(data);
            setLastCheckedIn({
                name: data.member.name,
                duplicate: data.duplicate,
            });
            setIdentifier('');

            // Refresh live stats on whichever page hosts this panel.
            router.reload({ only: reloadProps });
        } catch (err) {
            if (axios.isAxiosError(err) && err.response?.status === 422) {
                const errors = err.response.data?.errors;
                setError(
                    errors?.identifier?.[0] ??
                        err.response.data?.message ??
                        'Check-in failed. Check the member ID and try again.',
                );
            } else if (axios.isAxiosError(err) && err.response?.status === 403) {
                setError('You do not have permission to check members in.');
            } else {
                setError('Something went wrong. Please try again.');
            }
        } finally {
            setSubmitting(false);
        }
    };

    const onSubmit = (event: FormEvent) => {
        event.preventDefault();
        submit(identifier, 'manual');
    };

    const onScan = (text: string, format: string) => {
        setScanning(false);
        submit(text, format === 'QR_CODE' ? 'qr' : 'barcode');
    };

    const handleCloseResult = () => {
        setResult(null);
        // Re-focus input so receptionists/scanners can immediately scan the next member.
        setTimeout(() => inputRef.current?.focus(), 60);
    };

    return (
        <section className="relative overflow-hidden rounded-2xl border border-line bg-white p-6 shadow-sm transition-shadow hover:shadow-md dark:border-night-line dark:bg-night-800 sm:p-8">
            {/* Subtle top accent bar */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-brand via-link to-emerald-500" />

            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand dark:bg-night-primary/15 dark:text-night-primary">
                        <UserCheck className="h-5 w-5" />
                    </span>
                    <div>
                        <h2 className="font-headline text-title-md text-ink dark:text-night-ink">
                            Quick Member Check-In
                        </h2>
                        <p className="text-body-sm text-ink-variant dark:text-night-variant">
                            Type a Membership ID, scan with a barcode reader, or scan a member&apos;s QR code
                        </p>
                    </div>
                </div>

                {lastCheckedIn && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Last: {lastCheckedIn.name}
                        {lastCheckedIn.duplicate ? ' (already in)' : ''}
                    </span>
                )}
            </div>

            <form
                onSubmit={onSubmit}
                className="flex flex-col gap-3 sm:flex-row sm:items-stretch"
            >
                {/* Search / ID / Barcode input with inline QR scan button */}
                <div className="relative flex flex-1 items-center">
                    <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-outline dark:text-night-variant" />
                    <input
                        ref={inputRef}
                        type="text"
                        value={identifier}
                        onChange={(e) => {
                            setIdentifier(e.target.value);
                            if (error) setError(null);
                        }}
                        placeholder="Enter Membership ID (e.g. THZ-0001) or scan barcode…"
                        autoComplete="off"
                        spellCheck={false}
                        className="h-12 w-full rounded-xl border border-line bg-canvas pl-10 pr-24 text-body-md text-ink placeholder:text-outline focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 dark:border-night-line dark:bg-night-900 dark:text-night-ink dark:placeholder:text-night-variant dark:focus:border-night-primary dark:focus:bg-night-900 dark:focus:ring-night-primary/20"
                    />
                    <div className="absolute right-1.5 flex items-center gap-1">
                        {identifier && (
                            <button
                                type="button"
                                onClick={() => setIdentifier('')}
                                title="Clear input"
                                aria-label="Clear input"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-outline transition-colors hover:bg-surface-low hover:text-ink dark:hover:bg-night-700 dark:hover:text-night-ink"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setScanning(true)}
                            title="Scan member QR code or barcode with camera"
                            aria-label="Scan QR code"
                            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-white px-2.5 text-xs font-semibold text-brand shadow-sm transition-colors hover:border-brand/40 hover:bg-brand/5 dark:border-night-line dark:bg-night-700 dark:text-night-primary dark:hover:bg-night-600"
                        >
                            <QrCode className="h-4 w-4" />
                            <span className="hidden sm:inline">Scan</span>
                        </button>
                    </div>
                </div>

                <button
                    type="submit"
                    disabled={submitting || !identifier.trim()}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand px-6 font-label text-label-md uppercase tracking-wider text-white shadow-sm transition-all hover:bg-brand-dark focus:outline-none focus:ring-2 focus:ring-brand/30 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-night-primary dark:text-night-950 dark:hover:opacity-90"
                >
                    {submitting ? (
                        <>
                            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                            Checking…
                        </>
                    ) : (
                        <>
                            Check in
                            <ArrowRight className="h-4 w-4" />
                        </>
                    )}
                </button>
            </form>

            {error && (
                <div
                    role="alert"
                    className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-body-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                >
                    <span className="flex items-center gap-2">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        {error}
                    </span>
                    <button
                        type="button"
                        onClick={() => setError(null)}
                        aria-label="Dismiss error"
                        className="rounded p-0.5 hover:bg-red-100 dark:hover:bg-red-500/20"
                    >
                        <X className="h-3.5 w-3.5" />
                    </button>
                </div>
            )}

            <Suspense fallback={null}>
                <QrScannerModal
                    show={scanning}
                    onClose={() => setScanning(false)}
                    onResult={onScan}
                />
            </Suspense>
            <CheckInResultModal
                result={result}
                currency={currency}
                onClose={handleCloseResult}
            />
        </section>
    );
}
