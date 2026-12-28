import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import AttendanceCalendar, { CalendarDayInfo } from '@/Components/AttendanceCalendar';
import { Avatar, AvatarUpload } from '@/Components/Avatar';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import StatusBadge from '@/Components/StatusBadge';
import TextInput from '@/Components/TextInput';
import { PageProps } from '@/types';
import { useAppearance } from '@/theme';
import { Head, useForm } from '@inertiajs/react';
import {
    BadgeCheck,
    CalendarCheck,
    CalendarClock,
    CreditCard,
    Dumbbell,
    Flame,
    QrCode,
    Receipt,
    Target,
    TrendingUp,
    User,
    Wallet,
} from 'lucide-react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { AnimatePresence, motion } from 'framer-motion';
import QRCode from 'qrcode';
import { FormEvent, useEffect, useRef, useState } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
interface AttendanceItem {
    id: number;
    date?: string | null;
    session: string;
    status: string;
    source: string;
    marked_at?: string | null;
}

interface InvoiceItem {
    id: number;
    invoice_number: string;
    total: number;
    balance: number;
    status: string;
    due_on?: string | null;
}

interface PaymentItem {
    id: number;
    receipt_number: string;
    amount: number;
    method: string;
    paid_on?: string | null;
    status: string;
}

interface GoalItem {
    id: number;
    goal: string;
    baseline?: string | null;
    target?: string | null;
    target_on?: string | null;
    status: string;
}

interface ProgressEntryItem {
    id: number;
    metric: string;
    value: string;
    unit?: string | null;
    measured_on?: string | null;
}

type MeProps = PageProps<{
    member: any;
    qrPayload?: string;
    plan?: { name: string; amount: string | number; frequency: string } | null;
    membershipStarts?: string | null;
    membershipEnds?: string | null;
    membershipDaysLeft?: number | null;
    trainer?: { name: string; phone?: string | null } | null;
    outstandingBalance?: number;
    visitsThisMonth?: number;
    visitsThisWeek?: number;
    currentStreak?: number;
    totalVisits?: number;
    lastVisit?: string | null;
    attendedDates?: string[];
    lateDates?: string[];
    attendanceByDate?: Record<string, CalendarDayInfo>;
    attendanceSeries?: {
        daily: { label: string; value: number }[];
        weekly: { label: string; value: number }[];
        monthly: { label: string; value: number }[];
    };
    attendance?: AttendanceItem[];
    invoices?: InvoiceItem[];
    payments?: PaymentItem[];
    goals?: GoalItem[];
    progressEntries?: ProgressEntryItem[];
}>;

const fmtDate = (value?: string | null) =>
    value
        ? new Date(value).toLocaleDateString('en-GB', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
          })
        : '—';

function subscriptionProgress(
    startsOn?: string | null,
    endsOn?: string | null,
): number | null {
    if (!startsOn || !endsOn) return null;
    const start = new Date(startsOn).getTime();
    const end = new Date(endsOn).getTime();
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return null;
    return Math.max(
        0,
        Math.min(100, Math.round(((Date.now() - start) / (end - start)) * 100)),
    );
}

function MemberQrCard({
    payload,
    name,
    memberNumber,
    planName,
    status,
    gymName,
}: {
    payload: string;
    name: string;
    memberNumber: string;
    planName?: string;
    status: string;
    gymName: string;
}) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        if (canvasRef.current && payload) {
            QRCode.toCanvas(canvasRef.current, payload, {
                width: 192,
                margin: 1,
                color: { dark: '#1E1B4B', light: '#FFFFFF' },
            });
        }
    }, [payload]);

    return (
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800">
            <div className="bg-gradient-to-br from-brand via-brand-dark to-brand-deep px-5 py-4 text-white">
                <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-white/85">
                        <QrCode className="h-4 w-4" />
                        Digital Pass
                    </span>
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-white">
                        {status}
                    </span>
                </div>
                <p className="mt-2 truncate font-headline text-title-md text-white">
                    {name}
                </p>
                <p className="text-xs text-white/75">
                    {gymName}
                    {planName ? ` · ${planName}` : ''}
                </p>
            </div>

            <div className="flex flex-col items-center p-5 text-center">
                <div className="rounded-xl border border-line bg-white p-3 shadow-inner dark:border-night-line">
                    <canvas ref={canvasRef} aria-label={`QR code for ${name}`} />
                </div>
                <p className="mt-3 font-mono text-sm font-semibold tracking-wider tabular-nums text-ink dark:text-night-ink">
                    {memberNumber}
                </p>
                <p className="mt-1 text-body-sm text-ink-variant dark:text-night-variant">
                    Show this QR code at reception to check in
                </p>
            </div>
        </div>
    );
}

export default function MeIndex({
    member,
    qrPayload,
    plan,
    membershipStarts,
    membershipEnds,
    membershipDaysLeft,
    trainer,
    outstandingBalance = 0,
    visitsThisMonth = 0,
    visitsThisWeek = 0,
    currentStreak = 0,
    totalVisits = 0,
    lastVisit,
    attendedDates = [],
    lateDates = [],
    attendanceByDate = {},
    attendanceSeries,
    attendance = [],
    invoices = [],
    payments = [],
    goals = [],
    progressEntries = [],
    gym,
}: MeProps) {
    const { dark } = useAppearance();
    const [tab, setTab] = useState<'overview' | 'attendance' | 'billing' | 'progress' | 'profile'>(
        'overview',
    );
    const [visitRange, setVisitRange] = useState<'daily' | 'weekly' | 'monthly'>('weekly');

    const gridStroke = dark ? '#273648' : '#E5E8EC';
    const tickColor = dark ? '#B8C8DE' : '#67707E';
    const tooltipStyle = {
        borderRadius: 10,
        border: `1px solid ${dark ? '#39485A' : '#E5E8EC'}`,
        background: dark ? '#1C2B3C' : '#FFFFFF',
        color: dark ? '#EAF1FF' : '#2B313B',
        fontSize: 12,
        boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
    };

    const form = useForm({
        phone: member.phone ?? '',
        email: member.email ?? '',
        gender: member.gender ?? '',
        date_of_birth: member.date_of_birth ?? '',
        emergency_name: member.emergency_name ?? '',
        emergency_phone: member.emergency_phone ?? '',
        whatsapp_opt_in: !!member.whatsapp_opt_in,
        notes: member.notes ?? '',
        avatar: null as File | null,
        remove_avatar: false,
        _method: 'put',
    });

    const currency = gym?.currency ?? 'MWK';
    const gymName = gym?.name ?? 'Aerobics & Fitness Center';
    const money = (value?: number) =>
        `${currency} ${Number(value ?? 0).toLocaleString()}`;
    const fullName = `${member.first_name ?? ''} ${member.last_name ?? ''}`.trim();
    const resolvedQr = qrPayload ?? `thanzi:member:${member.qr_token}`;
    const progress = subscriptionProgress(membershipStarts, membershipEnds);

    const hour = new Date().getHours();
    const greeting =
        hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

    const daysBadge =
        membershipDaysLeft === null || membershipDaysLeft === undefined
            ? null
            : membershipDaysLeft < 0
              ? 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300'
              : membershipDaysLeft <= 14
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300';

    const daysLabel =
        membershipDaysLeft === null || membershipDaysLeft === undefined
            ? null
            : membershipDaysLeft < 0
              ? `Expired ${Math.abs(membershipDaysLeft)}d ago`
              : membershipDaysLeft === 0
                ? 'Ends today'
                : `${membershipDaysLeft}d left`;

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post(route('me.update'), {
            forceFormData: true,
            preserveScroll: true,
        });
    };

    const tabs: {
        key: 'overview' | 'attendance' | 'billing' | 'progress' | 'profile';
        label: string;
        icon: React.ReactNode;
    }[] = [
        { key: 'overview', label: 'Overview', icon: <BadgeCheck className="h-4 w-4" /> },
        { key: 'attendance', label: 'Attendance', icon: <CalendarCheck className="h-4 w-4" /> },
        { key: 'billing', label: 'Billing', icon: <Receipt className="h-4 w-4" /> },
        { key: 'progress', label: 'Progress', icon: <TrendingUp className="h-4 w-4" /> },
        { key: 'profile', label: 'Profile', icon: <User className="h-4 w-4" /> },
    ];

    const visitChartData = attendanceSeries?.[visitRange] ?? [];

    return (
        <AuthenticatedLayout>
            <Head title="My dashboard" />

            <div className="space-y-5 px-4 pb-10 sm:px-8">
                {/* Header */}
                <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-end sm:justify-between">
                    <div className="flex items-center gap-3.5">
                        <Avatar src={member.avatar_url} name={fullName} size="md" />
                        <div>
                            <div className="flex flex-wrap items-center gap-2.5">
                                <h1 className="font-headline text-headline-lg text-ink dark:text-night-ink">
                                    {greeting}, {member.first_name}
                                </h1>
                                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                                    Member pass
                                </span>
                            </div>
                        <p className="mt-0.5 text-body-md text-ink-variant dark:text-night-variant">
                            {gymName} · ID {member.member_number}
                            {trainer ? ` · Trainer: ${trainer.name}` : ''}
                        </p>
                        </div>
                    </div>

                    <div
                        role="tablist"
                        aria-label="Member dashboard sections"
                        className="flex flex-wrap rounded-lg border border-line bg-white p-0.5 shadow-sm dark:border-night-line dark:bg-night-800"
                    >
                        {tabs.map((item) => (
                            <button
                                key={item.key}
                                type="button"
                                role="tab"
                                aria-selected={tab === item.key}
                                onClick={() => setTab(item.key)}
                                className={`relative inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                                    tab === item.key
                                        ? 'text-white dark:text-night-950'
                                        : 'text-ink-variant hover:text-ink dark:text-night-variant dark:hover:text-night-ink'
                                }`}
                            >
                                {tab === item.key && (
                                    <motion.span
                                        layoutId="meTabPill"
                                        transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                                        className="absolute inset-0 rounded-md bg-brand shadow-sm dark:bg-night-primary"
                                    />
                                )}
                                <span className="relative z-10 inline-flex items-center gap-1.5">
                                    {item.icon}
                                    {item.label}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Main layout */}
                <div className="grid gap-4 lg:grid-cols-3">
                    {/* Left Column: Digital QR Pass + Subscription summary */}
                    <div className="space-y-4">
                        <MemberQrCard
                            payload={resolvedQr}
                            name={fullName}
                            memberNumber={member.member_number}
                            planName={plan?.name}
                            status={member.status}
                            gymName={gymName}
                        />

                        <div className="rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800">
                            <div className="mb-3 flex items-center justify-between">
                                <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                    Subscription
                                </h3>
                                <StatusBadge status={member.status} />
                            </div>
                            <dl className="space-y-2.5 text-body-sm">
                                <div className="flex items-center justify-between">
                                    <dt className="text-ink-variant dark:text-night-variant">
                                        Plan
                                    </dt>
                                    <dd className="font-medium text-ink dark:text-night-ink">
                                        {plan?.name ?? 'No active plan'}
                                    </dd>
                                </div>
                                <div className="flex items-center justify-between">
                                    <dt className="text-ink-variant dark:text-night-variant">
                                        Rate
                                    </dt>
                                    <dd className="font-medium tabular-nums text-ink dark:text-night-ink">
                                        {plan
                                            ? `${money(Number(plan.amount))} / ${plan.frequency}`
                                            : '—'}
                                    </dd>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                    <dt className="inline-flex items-center gap-1 text-ink-variant dark:text-night-variant">
                                        <CalendarClock className="h-3.5 w-3.5" /> Ends
                                    </dt>
                                    <dd className="flex items-center gap-1.5 font-medium text-ink dark:text-night-ink">
                                        {fmtDate(membershipEnds)}
                                        {daysBadge && daysLabel && (
                                            <span
                                                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${daysBadge}`}
                                            >
                                                {daysLabel}
                                            </span>
                                        )}
                                    </dd>
                                </div>
                                {progress !== null && (
                                    <div className="pt-1">
                                        <div className="h-2 w-full overflow-hidden rounded-full bg-surface-low dark:bg-night-700">
                                            <div
                                                className={`h-full rounded-full transition-all ${
                                                    (membershipDaysLeft ?? 99) < 0
                                                        ? 'bg-red-500'
                                                        : (membershipDaysLeft ?? 99) <= 14
                                                          ? 'bg-amber-500'
                                                          : 'bg-emerald-500'
                                                }`}
                                                style={{ width: `${progress}%` }}
                                            />
                                        </div>
                                        <div className="mt-1 flex justify-between text-[11px] text-ink-variant dark:text-night-variant">
                                            <span>{fmtDate(membershipStarts)}</span>
                                            <span>{progress}% elapsed</span>
                                        </div>
                                    </div>
                                )}
                            </dl>
                        </div>
                    </div>

                    {/* Right Column: KPIs + Active Tab */}
                    <div className="space-y-4 lg:col-span-2">
                        {/* KPI Strip */}
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                            <div className="rounded-xl border border-line bg-white p-4 shadow-sm dark:border-night-line dark:bg-night-800">
                                <BadgeCheck className="mb-1.5 h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                                <p className="font-headline text-headline-md tabular-nums text-ink dark:text-night-ink">
                                    {visitsThisMonth}
                                </p>
                                <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                    Visits this month
                                </p>
                            </div>
                            <div className="rounded-xl border border-line bg-white p-4 shadow-sm dark:border-night-line dark:bg-night-800">
                                <Dumbbell className="mb-1.5 h-5 w-5 text-brand dark:text-night-primary" />
                                <p className="font-headline text-headline-md tabular-nums text-ink dark:text-night-ink">
                                    {totalVisits}
                                </p>
                                <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                    Total visits
                                </p>
                            </div>
                            <div className="rounded-xl border border-line bg-white p-4 shadow-sm dark:border-night-line dark:bg-night-800">
                                <CalendarClock className="mb-1.5 h-5 w-5 text-sky-600 dark:text-sky-400" />
                                <p className="truncate font-headline text-title-md tabular-nums text-ink dark:text-night-ink">
                                    {fmtDate(lastVisit)}
                                </p>
                                <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                    Last visit
                                </p>
                            </div>
                            <div className="rounded-xl border border-line bg-white p-4 shadow-sm dark:border-night-line dark:bg-night-800">
                                <CreditCard
                                    className={`mb-1.5 h-5 w-5 ${
                                        outstandingBalance > 0
                                            ? 'text-amber-600 dark:text-amber-400'
                                            : 'text-emerald-600 dark:text-emerald-400'
                                    }`}
                                />
                                <p className="truncate font-headline text-title-md tabular-nums text-ink dark:text-night-ink">
                                    {money(outstandingBalance)}
                                </p>
                                <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                    Balance due
                                </p>
                            </div>
                        </div>

                        {/* Overview Tab */}
                        {tab === 'overview' && (
                            <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800">
                                <div className="border-b border-line px-5 py-3.5 dark:border-night-line">
                                    <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                        Recent check-ins
                                    </h3>
                                    <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                        Your latest gym attendance history
                                    </p>
                                </div>
                                {attendance.length === 0 ? (
                                    <p className="px-5 py-10 text-center text-body-sm text-ink-variant dark:text-night-variant">
                                        No check-ins recorded yet. Show your digital pass at the desk on your next visit!
                                    </p>
                                ) : (
                                    <ul className="divide-y divide-line dark:divide-night-line/60">
                                        {attendance.map((item) => (
                                            <li
                                                key={item.id}
                                                className="flex items-center justify-between gap-3 px-5 py-3 text-body-sm"
                                            >
                                                <div className="flex items-center gap-3">
                                                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                                                        <Dumbbell className="h-4 w-4" />
                                                    </span>
                                                    <div>
                                                        <p className="font-medium text-ink dark:text-night-ink">
                                                            {item.session}
                                                        </p>
                                                        <p className="text-[11px] capitalize text-ink-variant dark:text-night-variant">
                                                            {fmtDate(item.date)}
                                                            {item.marked_at
                                                                ? ` at ${item.marked_at}`
                                                                : ''}{' '}
                                                            · via {item.source}
                                                        </p>
                                                    </div>
                                                </div>
                                                <StatusBadge status={item.status} />
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </section>
                        )}

                        {/* Attendance Tab */}
                        {tab === 'attendance' && (
                            <AnimatePresence mode="wait">
                                <motion.div
                                    key="attendance-tab"
                                    initial={{ opacity: 0, y: 8 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -8 }}
                                    transition={{ duration: 0.22 }}
                                    className="space-y-4"
                                >
                                    {/* Visit stats */}
                                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                        {[
                                            { label: 'Current streak', value: `${currentStreak}d`, icon: Flame, tone: 'text-amber-500' },
                                            { label: 'This week', value: visitsThisWeek, icon: CalendarCheck, tone: 'text-brand dark:text-night-primary' },
                                            { label: 'This month', value: visitsThisMonth, icon: Dumbbell, tone: 'text-emerald-600 dark:text-emerald-400' },
                                            { label: 'All time', value: totalVisits, icon: TrendingUp, tone: 'text-sky-600 dark:text-sky-400' },
                                        ].map((stat, i) => (
                                            <motion.div
                                                key={stat.label}
                                                initial={{ opacity: 0, y: 10 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{ duration: 0.3, delay: i * 0.05 }}
                                                className="rounded-xl border border-line bg-white p-4 text-center shadow-sm dark:border-night-line dark:bg-night-800"
                                            >
                                                <stat.icon className={`mx-auto mb-1.5 h-5 w-5 ${stat.tone}`} />
                                                <p className="font-headline text-headline-md tabular-nums text-ink dark:text-night-ink">
                                                    {stat.value}
                                                </p>
                                                <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                                    {stat.label}
                                                </p>
                                            </motion.div>
                                        ))}
                                    </div>

                                    <AttendanceCalendar
                                        attendedDates={attendedDates}
                                        lateDates={lateDates}
                                        attendanceByDate={attendanceByDate}
                                    />

                                    {/* Visit frequency chart */}
                                    <div className="rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800">
                                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                                    Your visit frequency
                                                </h3>
                                                <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                                    {visitRange === 'daily'
                                                        ? 'Last 14 days'
                                                        : visitRange === 'weekly'
                                                          ? 'Last 8 weeks'
                                                          : 'Last 6 months'}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-1 rounded-lg border border-line bg-canvas p-1 dark:border-night-line dark:bg-night-900">
                                                {(['daily', 'weekly', 'monthly'] as const).map((range) => (
                                                    <button
                                                        key={range}
                                                        type="button"
                                                        onClick={() => setVisitRange(range)}
                                                        className={`relative rounded-md px-3 py-1 font-label text-[11px] uppercase tracking-wider transition-colors ${
                                                            visitRange === range
                                                                ? 'text-white dark:text-night-950'
                                                                : 'text-ink-variant hover:text-ink dark:text-night-variant dark:hover:text-night-ink'
                                                        }`}
                                                    >
                                                        {visitRange === range && (
                                                            <motion.span
                                                                layoutId="meVisitRangePill"
                                                                transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                                                                className="absolute inset-0 rounded-md bg-brand dark:bg-night-primary"
                                                            />
                                                        )}
                                                        <span className="relative z-10">
                                                            {range === 'daily' ? 'Daily' : range === 'weekly' ? 'Weekly' : 'Monthly'}
                                                        </span>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                        {visitChartData.length === 0 ? (
                                            <p className="py-10 text-center text-body-sm text-ink-variant dark:text-night-variant">
                                                No visit data yet — check in at the gym to start your history.
                                            </p>
                                        ) : (
                                            <div className="h-52">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <BarChart data={visitChartData} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                                                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                                                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: tickColor }} tickLine={false} axisLine={false} />
                                                        <YAxis tick={{ fontSize: 11, fill: tickColor }} tickLine={false} axisLine={false} allowDecimals={false} />
                                                        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(84,57,150,0.08)' }} />
                                                        <Bar
                                                            dataKey="value"
                                                            name="Visits"
                                                            fill={visitRange === 'monthly' ? '#10b981' : dark ? '#D0BCFF' : '#543996'}
                                                            radius={[6, 6, 0, 0]}
                                                            maxBarSize={visitRange === 'monthly' ? 40 : 26}
                                                        />
                                                    </BarChart>
                                                </ResponsiveContainer>
                                            </div>
                                        )}
                                    </div>
                                </motion.div>
                            </AnimatePresence>
                        )}

                        {/* Billing Tab */}
                        {tab === 'billing' && (
                            <div className="space-y-4">
                                <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800">
                                    <div className="flex items-center gap-2 border-b border-line px-5 py-3.5 dark:border-night-line">
                                        <Receipt className="h-4 w-4 text-ink-variant" />
                                        <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                            Invoices
                                        </h3>
                                    </div>
                                    {invoices.length === 0 ? (
                                        <p className="px-5 py-8 text-center text-body-sm text-ink-variant dark:text-night-variant">
                                            No invoices yet.
                                        </p>
                                    ) : (
                                        <ul className="divide-y divide-line dark:divide-night-line/60">
                                            {invoices.map((inv) => (
                                                <li
                                                    key={inv.id}
                                                    className="flex items-center justify-between gap-3 px-5 py-3 text-body-sm"
                                                >
                                                    <div>
                                                        <p className="font-mono font-medium text-ink dark:text-night-ink">
                                                            {inv.invoice_number}
                                                        </p>
                                                        <p className="text-[11px] text-ink-variant dark:text-night-variant">
                                                            Due {fmtDate(inv.due_on)}
                                                        </p>
                                                    </div>
                                                    <div className="flex items-center gap-2.5">
                                                        <span className="font-semibold tabular-nums text-ink dark:text-night-ink">
                                                            {money(inv.total)}
                                                        </span>
                                                        <StatusBadge status={inv.status} />
                                                    </div>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </section>

                                <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800">
                                    <div className="flex items-center gap-2 border-b border-line px-5 py-3.5 dark:border-night-line">
                                        <Wallet className="h-4 w-4 text-ink-variant" />
                                        <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                            Payments
                                        </h3>
                                    </div>
                                    {payments.length === 0 ? (
                                        <p className="px-5 py-8 text-center text-body-sm text-ink-variant dark:text-night-variant">
                                            No payments recorded yet.
                                        </p>
                                    ) : (
                                        <ul className="divide-y divide-line dark:divide-night-line/60">
                                            {payments.map((pay) => (
                                                <li
                                                    key={pay.id}
                                                    className="flex items-center justify-between gap-3 px-5 py-3 text-body-sm"
                                                >
                                                    <div>
                                                        <p className="font-mono font-medium text-ink dark:text-night-ink">
                                                            {pay.receipt_number}
                                                        </p>
                                                        <p className="text-[11px] capitalize text-ink-variant dark:text-night-variant">
                                                            {pay.method.replaceAll('_', ' ')} ·{' '}
                                                            {fmtDate(pay.paid_on)}
                                                        </p>
                                                    </div>
                                                    <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                                                        {money(pay.amount)}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </section>
                            </div>
                        )}

                        {/* Progress Tab */}
                        {tab === 'progress' && (
                            <div className="space-y-4">
                                <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800">
                                    <div className="flex items-center gap-2 border-b border-line px-5 py-3.5 dark:border-night-line">
                                        <Target className="h-4 w-4 text-brand dark:text-night-primary" />
                                        <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                            Fitness goals
                                        </h3>
                                    </div>
                                    {goals.length === 0 ? (
                                        <p className="px-5 py-8 text-center text-body-sm text-ink-variant dark:text-night-variant">
                                            No fitness goals assigned yet.
                                        </p>
                                    ) : (
                                        <ul className="divide-y divide-line dark:divide-night-line/60">
                                            {goals.map((g) => (
                                                <li
                                                    key={g.id}
                                                    className="flex items-center justify-between gap-3 px-5 py-3 text-body-sm"
                                                >
                                                    <div>
                                                        <p className="font-medium text-ink dark:text-night-ink">
                                                            {g.goal}
                                                        </p>
                                                        <p className="text-[11px] text-ink-variant dark:text-night-variant">
                                                            {g.baseline
                                                                ? `Start: ${g.baseline} · `
                                                                : ''}
                                                            {g.target
                                                                ? `Target: ${g.target}`
                                                                : ''}
                                                            {g.target_on
                                                                ? ` by ${fmtDate(g.target_on)}`
                                                                : ''}
                                                        </p>
                                                    </div>
                                                    <StatusBadge status={g.status} />
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </section>

                                <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800">
                                    <div className="flex items-center gap-2 border-b border-line px-5 py-3.5 dark:border-night-line">
                                        <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                                        <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                            Latest measurements
                                        </h3>
                                    </div>
                                    {progressEntries.length === 0 ? (
                                        <p className="px-5 py-8 text-center text-body-sm text-ink-variant dark:text-night-variant">
                                            No measurements logged yet.
                                        </p>
                                    ) : (
                                        <ul className="divide-y divide-line dark:divide-night-line/60">
                                            {progressEntries.map((entry) => (
                                                <li
                                                    key={entry.id}
                                                    className="flex items-center justify-between gap-3 px-5 py-3 text-body-sm"
                                                >
                                                    <div>
                                                        <p className="font-medium text-ink dark:text-night-ink">
                                                            {entry.metric}
                                                        </p>
                                                        <p className="text-[11px] text-ink-variant dark:text-night-variant">
                                                            {fmtDate(entry.measured_on)}
                                                        </p>
                                                    </div>
                                                    <span className="font-semibold tabular-nums text-ink dark:text-night-ink">
                                                        {entry.value}{' '}
                                                        <span className="font-normal text-ink-variant">
                                                            {entry.unit ?? ''}
                                                        </span>
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </section>
                            </div>
                        )}

                        {/* Profile Tab */}
                        {tab === 'profile' && (
                            <form
                                onSubmit={submit}
                                className="space-y-5 rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800 sm:p-6"
                            >
                                <div>
                                    <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                        Personal details
                                    </h3>
                                    <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                        Keep your contact details up to date.
                                    </p>
                                </div>

                                <AvatarUpload
                                    currentUrl={member.avatar_url}
                                    name={fullName}
                                    file={form.data.avatar}
                                    removed={form.data.remove_avatar}
                                    onChange={(file) =>
                                        form.setData((prev) => ({
                                            ...prev,
                                            avatar: file,
                                            remove_avatar: file ? false : prev.remove_avatar,
                                        }))
                                    }
                                    onRemove={() => form.setData('remove_avatar', true)}
                                    error={(form.errors as Record<string, string | undefined>).avatar}
                                />

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div>
                                        <InputLabel value="Phone (WhatsApp)" />
                                        <TextInput
                                            className="mt-1 w-full"
                                            value={form.data.phone}
                                            onChange={(e) =>
                                                form.setData('phone', e.target.value)
                                            }
                                        />
                                        <InputError message={form.errors.phone} />
                                    </div>
                                    <div>
                                        <InputLabel value="Email" />
                                        <TextInput
                                            className="mt-1 w-full"
                                            type="email"
                                            value={form.data.email}
                                            onChange={(e) =>
                                                form.setData('email', e.target.value)
                                            }
                                        />
                                        <InputError message={form.errors.email} />
                                    </div>
                                    <div>
                                        <InputLabel value="Gender" />
                                        <select
                                            className="mt-1 w-full rounded-md border-gray-300 text-sm dark:border-night-line dark:bg-night-700 dark:text-night-ink"
                                            value={form.data.gender}
                                            onChange={(e) =>
                                                form.setData('gender', e.target.value)
                                            }
                                        >
                                            <option value="">—</option>
                                            {['male', 'female', 'other'].map((g) => (
                                                <option key={g} value={g}>
                                                    {g}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <InputLabel value="Date of birth" />
                                        <TextInput
                                            className="mt-1 w-full"
                                            type="date"
                                            value={form.data.date_of_birth}
                                            onChange={(e) =>
                                                form.setData(
                                                    'date_of_birth',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                        <InputError message={form.errors.date_of_birth} />
                                    </div>
                                </div>

                                <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                    Emergency contact
                                </h3>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div>
                                        <InputLabel value="Contact name" />
                                        <TextInput
                                            className="mt-1 w-full"
                                            value={form.data.emergency_name}
                                            onChange={(e) =>
                                                form.setData(
                                                    'emergency_name',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    </div>
                                    <div>
                                        <InputLabel value="Contact phone" />
                                        <TextInput
                                            className="mt-1 w-full"
                                            value={form.data.emergency_phone}
                                            onChange={(e) =>
                                                form.setData(
                                                    'emergency_phone',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    </div>
                                </div>

                                <label className="flex items-center gap-2 text-sm text-ink dark:text-night-ink">
                                    <input
                                        type="checkbox"
                                        className="rounded border-gray-300 text-brand dark:border-night-line"
                                        checked={form.data.whatsapp_opt_in}
                                        onChange={(e) =>
                                            form.setData(
                                                'whatsapp_opt_in',
                                                e.target.checked,
                                            )
                                        }
                                    />
                                    I agree to receive WhatsApp messages from the gym
                                    (invoices, receipts, reports).
                                </label>

                                <div>
                                    <InputLabel value="Notes for the gym (optional)" />
                                    <textarea
                                        className="mt-1 w-full rounded-md border-gray-300 text-sm dark:border-night-line dark:bg-night-700 dark:text-night-ink"
                                        rows={3}
                                        value={form.data.notes}
                                        onChange={(e) =>
                                            form.setData('notes', e.target.value)
                                        }
                                    />
                                </div>

                                <PrimaryButton disabled={form.processing}>
                                    Save my details
                                </PrimaryButton>
                            </form>
                        )}
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
