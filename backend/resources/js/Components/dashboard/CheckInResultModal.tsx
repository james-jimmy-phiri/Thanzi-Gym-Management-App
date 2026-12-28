import Modal from '@/Components/Modal';
import StatusBadge from '@/Components/StatusBadge';
import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    CalendarClock,
    CheckCircle2,
    Clock,
    CreditCard,
    ExternalLink,
    Hash,
    Info,
    Phone,
    Receipt,
    ShieldAlert,
    Wallet,
} from 'lucide-react';

export interface CheckInResult {
    success: boolean;
    duplicate: boolean;
    checked_in_at?: string | null;
    source?: string | null;
    member: {
        id: number;
        name: string;
        member_number: string;
        phone?: string | null;
        status: string;
        avatar_path?: string | null;
        outstanding_balance?: number | null;
    };
    subscription: {
        plan?: string | null;
        status: string;
        frequency?: string | null;
        agreed_rate?: string | number | null;
        starts_on?: string | null;
        ends_on?: string | null;
        days_left?: number | null;
    } | null;
    warning:
        | 'no_subscription'
        | 'subscription_expired'
        | 'subscription_expiring'
        | null;
    can_see_finance?: boolean;
    can_bill?: boolean;
}

const fmtDate = (value?: string | null) => {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
};

const fmtTime = (value?: string | null) => {
    if (!value) return null;
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
};

const initials = (name: string) =>
    name
        .split(' ')
        .map((p) => p[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

function subscriptionProgress(startsOn?: string | null, endsOn?: string | null): number | null {
    if (!startsOn || !endsOn) return null;
    const start = new Date(startsOn).getTime();
    const end = new Date(endsOn).getTime();
    const now = Date.now();
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return null;
    return Math.max(0, Math.min(100, Math.round(((now - start) / (end - start)) * 100)));
}

export default function CheckInResultModal({
    result,
    currency,
    onClose,
}: {
    result: CheckInResult | null;
    currency: string;
    onClose: () => void;
}) {
    if (!result) return null;

    const sub = result.subscription;
    const daysLeft = sub?.days_left;
    const progress = subscriptionProgress(sub?.starts_on, sub?.ends_on);
    const checkInTime = fmtTime(result.checked_in_at);
    const hasArrears =
        result.can_see_finance &&
        result.member.outstanding_balance != null &&
        result.member.outstanding_balance > 0;

    const variant = result.duplicate
        ? 'duplicate'
        : result.warning === 'subscription_expired' ||
            result.warning === 'no_subscription'
          ? 'danger'
          : result.warning === 'subscription_expiring'
            ? 'warning'
            : 'success';

    const hero = {
        success: {
            bg: 'bg-emerald-50 border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/30',
            iconWrap: 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/30',
            title: 'Check-in successful',
            subtitle: 'Active subscription verified — access granted.',
            icon: <CheckCircle2 className="h-7 w-7" />,
        },
        warning: {
            bg: 'bg-amber-50 border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/30',
            iconWrap: 'bg-amber-500 text-white shadow-sm shadow-amber-500/30',
            title: 'Checked in — Expiring soon',
            subtitle: 'Active subscription is close to ending. Remind member to renew.',
            icon: <AlertTriangle className="h-7 w-7" />,
        },
        danger: {
            bg: 'bg-red-50 border-red-200 dark:bg-red-500/10 dark:border-red-500/30',
            iconWrap: 'bg-red-500 text-white shadow-sm shadow-red-500/30',
            title:
                result.warning === 'subscription_expired'
                    ? 'Subscription expired'
                    : 'No active subscription',
            subtitle:
                result.warning === 'subscription_expired'
                    ? 'Attendance logged, but membership has lapsed. Follow up on renewal.'
                    : 'Attendance logged, but no active plan is on file for this member.',
            icon: <ShieldAlert className="h-7 w-7" />,
        },
        duplicate: {
            bg: 'bg-blue-50 border-blue-200 dark:bg-blue-500/10 dark:border-blue-500/30',
            iconWrap: 'bg-blue-500 text-white shadow-sm shadow-blue-500/30',
            title: 'Already checked in today',
            subtitle: `${result.member.name} is already marked present for today.`,
            icon: <Info className="h-7 w-7" />,
        },
    }[variant];

    const daysBadge =
        daysLeft === null || daysLeft === undefined
            ? null
            : daysLeft < 0
              ? 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300'
              : daysLeft <= 7
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300';

    const barColor =
        daysLeft === null || daysLeft === undefined
            ? 'bg-brand'
            : daysLeft < 0
              ? 'bg-red-500'
              : daysLeft <= 7
                ? 'bg-amber-500'
                : 'bg-emerald-500';

    const daysLabel =
        daysLeft === null || daysLeft === undefined
            ? null
            : daysLeft < 0
              ? `Expired ${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? '' : 's'} ago`
              : daysLeft === 0
                ? 'Ends today'
                : `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`;

    return (
        <Modal show={!!result} onClose={onClose} maxWidth="md">
            <div className="overflow-hidden">
                {/* Status Hero Header */}
                <div className={`border-b px-6 py-5 text-center ${hero.bg}`}>
                    <div className="flex flex-col items-center">
                        <span
                            className={`flex h-14 w-14 items-center justify-center rounded-full ${hero.iconWrap}`}
                        >
                            {hero.icon}
                        </span>
                        <h3 className="mt-3 font-headline text-headline-sm text-ink dark:text-night-ink">
                            {hero.title}
                        </h3>
                        <p className="mt-0.5 text-body-sm text-ink-variant dark:text-night-variant">
                            {hero.subtitle}
                        </p>
                        {(checkInTime || result.source) && (
                            <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-ink-variant shadow-sm dark:bg-night-800/80 dark:text-night-variant">
                                <Clock className="h-3 w-3" />
                                {checkInTime ? `Checked in at ${checkInTime}` : 'Recorded today'}
                                {result.source ? ` · via ${result.source}` : ''}
                            </span>
                        )}
                    </div>
                </div>

                <div className="space-y-4 p-5">
                    {/* Member Summary Card */}
                    <div className="flex items-center gap-3.5 rounded-xl border border-line bg-surface-low/50 p-3.5 dark:border-night-line dark:bg-night-700/40">
                        {result.member.avatar_path ? (
                            <img
                                src={`/storage/${result.member.avatar_path}`}
                                alt=""
                                className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-white dark:ring-night-800"
                            />
                        ) : (
                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand/15 text-sm font-bold text-brand dark:bg-night-primary/20 dark:text-night-primary">
                                {initials(result.member.name)}
                            </span>
                        )}
                        <div className="min-w-0 flex-1">
                            <p className="truncate font-headline text-title-md text-ink dark:text-night-ink">
                                {result.member.name}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-body-sm text-ink-variant dark:text-night-variant">
                                <span className="inline-flex items-center gap-1 font-mono text-mono-sm tabular-nums">
                                    <Hash className="h-3 w-3" />
                                    {result.member.member_number}
                                </span>
                                {result.member.phone && (
                                    <span className="inline-flex items-center gap-1">
                                        <Phone className="h-3 w-3" />
                                        {result.member.phone}
                                    </span>
                                )}
                            </div>
                        </div>
                        <StatusBadge status={result.member.status} />
                    </div>

                    {/* Subscription Details Card */}
                    <div className="rounded-xl border border-line dark:border-night-line">
                        <div className="flex items-center justify-between border-b border-line px-4 py-2.5 dark:border-night-line">
                            <div className="flex items-center gap-2">
                                <CreditCard className="h-4 w-4 text-ink-variant dark:text-night-variant" />
                                <h4 className="font-label text-label-sm uppercase tracking-wider text-ink-variant dark:text-night-variant">
                                    Subscription details
                                </h4>
                            </div>
                            {sub?.status && <StatusBadge status={sub.status} />}
                        </div>

                        {sub ? (
                            <div className="space-y-3.5 px-4 py-3.5 text-body-sm">
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <p className="text-ink-variant dark:text-night-variant">
                                            Active plan
                                        </p>
                                        <p className="font-headline text-title-md text-ink dark:text-night-ink">
                                            {sub.plan ?? '—'}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-ink-variant dark:text-night-variant">
                                            Rate
                                        </p>
                                        <p className="font-semibold tabular-nums text-ink dark:text-night-ink">
                                            {sub.agreed_rate != null
                                                ? `${currency} ${Number(sub.agreed_rate).toLocaleString()}`
                                                : '—'}
                                            {sub.frequency ? (
                                                <span className="font-normal text-ink-variant dark:text-night-variant">
                                                    {' '}
                                                    / {sub.frequency.replaceAll('_', ' ')}
                                                </span>
                                            ) : null}
                                        </p>
                                    </div>
                                </div>

                                {/* Progress bar for subscription period */}
                                <div className="rounded-lg border border-line bg-canvas p-3 dark:border-night-line dark:bg-night-900/60">
                                    <div className="mb-1.5 flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-1.5 font-medium text-ink dark:text-night-ink">
                                            <CalendarClock className="h-3.5 w-3.5 text-ink-variant" />
                                            Ends {fmtDate(sub.ends_on)}
                                        </span>
                                        {daysBadge && daysLabel && (
                                            <span
                                                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${daysBadge}`}
                                            >
                                                {daysLabel}
                                            </span>
                                        )}
                                    </div>
                                    {progress !== null && (
                                        <>
                                            <div className="h-2 w-full overflow-hidden rounded-full bg-line dark:bg-night-700">
                                                <div
                                                    className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                                                    style={{ width: `${progress}%` }}
                                                />
                                            </div>
                                            <div className="mt-1 flex items-center justify-between text-[11px] text-ink-variant dark:text-night-variant">
                                                <span>Started {fmtDate(sub.starts_on)}</span>
                                                <span>{progress}% elapsed</span>
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <p className="px-4 py-4 text-body-sm text-ink-variant dark:text-night-variant">
                                No active membership plan found for this member. Assign a plan from their profile to start tracking expiry.
                            </p>
                        )}
                    </div>

                    {/* Optional Outstanding Balance alert (only shown to finance-permitted roles) */}
                    {hasArrears && (
                        <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-body-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                            <span className="inline-flex items-center gap-2 font-medium">
                                <Wallet className="h-4 w-4 shrink-0" />
                                Outstanding balance
                            </span>
                            <span className="font-semibold tabular-nums">
                                {currency}{' '}
                                {Number(
                                    result.member.outstanding_balance ?? 0,
                                ).toLocaleString()}
                            </span>
                        </div>
                    )}

                    {/* Action buttons */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <Link
                                href={route('members.show', result.member.id)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-body-sm font-medium text-ink transition-colors hover:bg-surface-low dark:border-night-line dark:bg-night-700 dark:text-night-ink dark:hover:bg-night-600"
                            >
                                <ExternalLink className="h-3.5 w-3.5" />
                                Profile
                            </Link>
                            {result.can_bill &&
                                (result.warning === 'subscription_expired' ||
                                    result.warning === 'subscription_expiring' ||
                                    !sub) && (
                                    <Link
                                        href={route('invoices.create', {
                                            member_id: result.member.id,
                                        })}
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-brand/30 bg-brand/5 px-3 py-2 text-body-sm font-medium text-brand transition-colors hover:bg-brand/10 dark:border-night-primary/30 dark:bg-night-primary/10 dark:text-night-primary"
                                    >
                                        <Receipt className="h-3.5 w-3.5" />
                                        Renew
                                    </Link>
                                )}
                            {result.can_bill && hasArrears && (
                                <Link
                                    href={route('payments.create', {
                                        member_id: result.member.id,
                                    })}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-body-sm font-medium text-emerald-700 transition-colors hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                                >
                                    <Wallet className="h-3.5 w-3.5" />
                                    Pay
                                </Link>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={onClose}
                            autoFocus
                            className="rounded-lg bg-brand px-5 py-2 font-label text-label-md uppercase tracking-wider text-white transition-colors hover:bg-brand-dark focus:outline-none focus:ring-2 focus:ring-brand/30 dark:bg-night-primary dark:text-night-950 dark:hover:opacity-90"
                        >
                            Done
                        </button>
                    </div>
                </div>
            </div>
        </Modal>
    );
}
