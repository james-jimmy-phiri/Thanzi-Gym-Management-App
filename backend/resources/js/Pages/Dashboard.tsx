import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import CheckInPanel from '@/Components/dashboard/CheckInPanel';
import StatusBadge from '@/Components/StatusBadge';
import { PageProps } from '@/types';
import { useAppearance } from '@/theme';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Activity,
    AlertTriangle,
    ArrowUpRight,
    BadgeCheck,
    CalendarClock,
    ClipboardCheck,
    Clock,
    CreditCard,
    FileText,
    Plus,
    Receipt,
    Search,
    TrendingUp,
    UserCheck,
    UserPlus,
    Users,
    Wallet,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Legend,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';

interface MemberRow {
    id: number;
    member_number: string;
    first_name: string;
    last_name: string;
    phone?: string | null;
    status: string;
    avatar_path?: string | null;
    current_membership?: {
        ends_on?: string | null;
        rate_plan?: { name?: string } | null;
    } | null;
    last_attendance?: {
        marked_at?: string | null;
        session?: { session_date?: string | null } | null;
    } | null;
}

interface SeriesPoint {
    label: string;
    value: number;
}

interface RevenuePoint {
    label: string;
    billed: number;
    collected: number;
}

interface SliceItem {
    name: string;
    value: number;
    status?: string;
}

interface ActivityItem {
    id: number;
    action_key?: string;
    action: string;
    user: string;
    entity: string;
    target?: string | null;
    at?: string | null;
}

interface OverdueInvoice {
    id: number;
    invoice_number: string;
    member_id: number;
    member_name: string;
    member_number: string;
    balance: number;
    due_on?: string | null;
    status: string;
}

interface PendingReport {
    id: number;
    member_id: number;
    member_name: string;
    member_number: string;
    period_type: string;
    period_end?: string | null;
}

type DashboardProps = PageProps<{
    stats: Record<string, number>;
    todayBreakdown: {
        present: number;
        late: number;
        absent: number;
        excused: number;
    };
    range: 'day' | 'week' | 'month';
    attendanceSeries: SeriesPoint[];
    revenueSeries: RevenuePoint[];
    subscriptions: SliceItem[];
    planBreakdown: SliceItem[];
    filters: { from: string; to: string; inactive_days?: number };
    recentMembers: MemberRow[];
    expiring: MemberRow[];
    overdueInvoices: OverdueInvoice[];
    pendingReports: PendingReport[];
    topVisitors: {
        member?: { id: number; first_name: string; last_name: string; member_number: string } | null;
        visits: number;
        last_visit?: string | null;
    }[];
    inactiveMembers: {
        id: number;
        first_name: string;
        last_name: string;
        member_number: string;
        status: string;
        last_visit?: string | null;
    }[];
    collectionsByMethod: { method: string; count: number; total: number }[];
    invoiceStats: Record<string, number>;
    reportStats: Record<string, number>;
    messageStats: Record<string, number>;
    activity: ActivityItem[];
    canSeeFinance: boolean;
    canBill: boolean;
    canManage: boolean;
    canCheckIn: boolean;
    roleProfile:
        | 'owner'
        | 'manager'
        | 'reception'
        | 'trainer'
        | 'cashier'
        | 'auditor';
    canViewOperations: boolean;
    canViewSubscriptions: boolean;
    canViewProgress: boolean;
    trainerScoped: boolean;
}>;

const PIE_COLORS = [
    '#543996',
    '#22c55e',
    '#4A649D',
    '#f59e0b',
    '#ef4444',
    '#8b5cf6',
    '#64748b',
];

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

const daysUntil = (value?: string | null): number | null => {
    if (!value) return null;
    const target = new Date(value);
    if (Number.isNaN(target.getTime())) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    target.setHours(0, 0, 0, 0);
    return Math.round((target.getTime() - today.getTime()) / 86400000);
};

const initials = (first: string, last: string) =>
    `${first[0] ?? ''}${last[0] ?? ''}`.toUpperCase();

function activityMeta(actionKey = '') {
    if (actionKey.startsWith('attendance')) {
        return {
            icon: <UserCheck className="h-3.5 w-3.5" />,
            cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
        };
    }
    if (actionKey.startsWith('payment')) {
        return {
            icon: <Wallet className="h-3.5 w-3.5" />,
            cls: 'bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300',
        };
    }
    if (actionKey.startsWith('invoice')) {
        return {
            icon: <Receipt className="h-3.5 w-3.5" />,
            cls: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
        };
    }
    if (actionKey.startsWith('progress')) {
        return {
            icon: <ClipboardCheck className="h-3.5 w-3.5" />,
            cls: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
        };
    }
    if (actionKey.startsWith('member')) {
        return {
            icon: <Users className="h-3.5 w-3.5" />,
            cls: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
        };
    }
    return {
        icon: <Activity className="h-3.5 w-3.5" />,
        cls: 'bg-brand/10 text-brand dark:bg-night-primary/15 dark:text-night-primary',
    };
}

function KpiCard({
    label,
    value,
    hint,
    icon,
    tone = 'brand',
    progress,
    href,
}: {
    label: string;
    value: string | number;
    hint?: string;
    icon: React.ReactNode;
    tone?: 'brand' | 'green' | 'amber' | 'red' | 'blue';
    progress?: number;
    href?: string;
}) {
    const tones: Record<string, string> = {
        brand: 'bg-brand/10 text-brand dark:bg-night-primary/15 dark:text-night-primary',
        green: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
        amber: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
        red: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
        blue: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
    };

    const body = (
        <div className="group flex h-full flex-col justify-between rounded-xl border border-line bg-white p-4 shadow-sm transition-all hover:border-brand/30 hover:shadow-md dark:border-night-line dark:bg-night-800 dark:hover:border-night-primary/30">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="truncate font-label text-[11px] uppercase tracking-wider text-ink-variant dark:text-night-variant">
                        {label}
                    </p>
                    <p className="mt-1 font-headline text-headline-md tabular-nums text-ink dark:text-night-ink">
                        {value}
                    </p>
                </div>
                <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tones[tone]}`}
                >
                    {icon}
                </span>
            </div>
            {(hint || progress !== undefined) && (
                <div className="mt-2.5">
                    {progress !== undefined && (
                        <div className="mb-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-low dark:bg-night-700">
                            <div
                                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                                style={{
                                    width: `${Math.max(0, Math.min(100, progress))}%`,
                                }}
                            />
                        </div>
                    )}
                    <div className="flex items-center justify-between gap-2 text-body-sm text-ink-variant dark:text-night-variant">
                        <span className="truncate">{hint}</span>
                        {href && (
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                        )}
                    </div>
                </div>
            )}
        </div>
    );

    return href ? <Link href={href}>{body}</Link> : body;
}

export default function Dashboard({
    stats,
    todayBreakdown,
    range,
    attendanceSeries,
    revenueSeries,
    subscriptions,
    planBreakdown,
    filters,
    recentMembers,
    expiring,
    overdueInvoices,
    pendingReports,
    topVisitors,
    inactiveMembers,
    collectionsByMethod,
    invoiceStats,
    reportStats,
    messageStats,
    activity,
    canSeeFinance,
    canBill,
    canManage,
    canCheckIn,
    roleProfile,
    canViewOperations,
    canViewSubscriptions,
    canViewProgress,
    trainerScoped,
    gym,
}: DashboardProps) {
    const user = usePage().props.auth.user;
    const { dark } = useAppearance();
    const currency = gym?.currency ?? 'MWK';
    const money = (value?: number) =>
        `${currency} ${Number(value ?? 0).toLocaleString()}`;

    const [subChartTab, setSubChartTab] = useState<'status' | 'plan'>('status');
    const [memberFilter, setMemberFilter] = useState<string>('all');
    const [memberSearch, setMemberSearch] = useState('');

    const applyFilters = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        router.get(
            route('dashboard'),
            {
                from: data.get('from'),
                to: data.get('to'),
                range,
                inactive_days: data.get('inactive_days'),
            },
            { preserveState: true, replace: true },
        );
    };

    const setRange = (next: 'day' | 'week' | 'month') => {
        router.get(
            route('dashboard'),
            { range: next, from: filters.from, to: filters.to, inactive_days: filters.inactive_days },
            { preserveState: true, replace: true },
        );
    };

    const hour = new Date().getHours();
    const greeting =
        hour < 12
            ? 'Good morning'
            : hour < 17
              ? 'Good afternoon'
              : 'Good evening';
    const todayLabel = new Date().toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });

    const totalCheckIns = attendanceSeries.reduce((sum, p) => sum + p.value, 0);
    const activeBuckets = attendanceSeries.filter((p) => p.value > 0).length;
    const avgCheckIns =
        attendanceSeries.length > 0
            ? (totalCheckIns / attendanceSeries.length).toFixed(1)
            : '0';
    const subscriptionTotal = subscriptions.reduce((sum, s) => sum + s.value, 0);
    const totalMarkedToday =
        todayBreakdown.present +
        todayBreakdown.late +
        todayBreakdown.absent +
        todayBreakdown.excused;

    const filteredMembers = useMemo(() => {
        const q = memberSearch.trim().toLowerCase();
        return recentMembers.filter((m) => {
            if (memberFilter !== 'all' && m.status !== memberFilter) return false;
            if (!q) return true;
            return (
                `${m.first_name} ${m.last_name}`.toLowerCase().includes(q) ||
                m.member_number.toLowerCase().includes(q) ||
                (m.phone ?? '').toLowerCase().includes(q)
            );
        });
    }, [recentMembers, memberFilter, memberSearch]);

    const rangeOptions: { key: 'day' | 'week' | 'month'; label: string }[] = [
        { key: 'day', label: 'Days' },
        { key: 'week', label: 'Weeks' },
        { key: 'month', label: 'Months' },
    ];

    const chartStroke = dark ? '#D0BCFF' : '#543996';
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

    const hasRevenueChart = canSeeFinance && revenueSeries.length > 1;
    const isCashierOnly = roleProfile === 'cashier';

    return (
        <AuthenticatedLayout>
            <Head title="Dashboard" />

            <div className="space-y-6 px-4 pb-10 sm:px-8">
                {/* Page heading + role badge + quick actions */}
                <div className="flex flex-col gap-4 pt-2 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                        <h1 className="font-headline text-[30px] font-bold leading-9 tracking-tight text-ink dark:text-night-ink">
                            {greeting}
                            {user?.name ? `, ${user.name.split(' ')[0]}` : ''}
                        </h1>
                        <p className="mt-1.5 text-[15px] text-ink-variant dark:text-night-variant">
                            {todayLabel} · {gym?.name ?? 'Aerobics & Fitness Center'}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                        {canViewProgress && roleProfile === 'trainer' && (
                            <Link
                                href={route('progress.index')}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3.5 py-2 text-body-sm font-medium text-ink transition-colors hover:bg-surface-low dark:border-night-line dark:bg-night-800 dark:text-night-ink dark:hover:bg-night-700"
                            >
                                <ClipboardCheck className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                                Progress
                            </Link>
                        )}

                        <form
                            onSubmit={applyFilters}
                            className="flex items-center gap-1.5 rounded-lg border border-line bg-white px-1.5 py-1 shadow-sm dark:border-night-line dark:bg-night-800"
                        >
                            <input
                                type="date"
                                name="from"
                                defaultValue={filters.from}
                                aria-label="From date"
                                className="rounded border-0 bg-transparent px-2 py-1 text-body-sm text-ink focus:ring-0 dark:bg-transparent dark:text-night-ink"
                            />
                            <span className="text-xs text-outline">to</span>
                            <input
                                type="date"
                                name="to"
                                defaultValue={filters.to}
                                aria-label="To date"
                                className="rounded border-0 bg-transparent px-2 py-1 text-body-sm text-ink focus:ring-0 dark:bg-transparent dark:text-night-ink"
                            />
                            <input
                                type="number"
                                name="inactive_days"
                                min="1"
                                max="365"
                                defaultValue={filters.inactive_days ?? 14}
                                aria-label="Inactive days threshold"
                                title="Days without a visit to count as inactive"
                                className="w-16 rounded border-0 bg-transparent px-2 py-1 text-body-sm text-ink focus:ring-0 dark:bg-transparent dark:text-night-ink"
                            />
                            <button className="rounded-md bg-surface-low px-3 py-1 font-label text-[11px] uppercase tracking-wider text-ink transition-colors hover:bg-line dark:bg-night-700 dark:text-night-ink dark:hover:bg-night-600">
                                Apply
                            </button>
                        </form>

                        {canBill && (
                            <Link
                                href={route('members.create')}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-body-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-dark dark:bg-night-primary dark:text-night-950"
                            >
                                <Plus className="h-4 w-4" />
                                Add member
                            </Link>
                        )}
                    </div>
                </div>

                {/* Member Check-In Bar (trainers, reception, managers, owners, admins) */}
                {canCheckIn && <CheckInPanel currency={currency} />}

                {/* KPI Strip — ordered & scoped per role */}
                {isCashierOnly ? (
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                        <KpiCard
                            label="Collected"
                            value={money(stats.collected)}
                            hint={`${stats.collection_rate ?? 0}% of period billed`}
                            progress={stats.collection_rate ?? 0}
                            icon={<Wallet className="h-5 w-5" />}
                            tone="green"
                            href={route('payments.index')}
                        />
                        <KpiCard
                            label="Billed"
                            value={money(stats.billed)}
                            hint="Selected period"
                            icon={<TrendingUp className="h-5 w-5" />}
                            tone="blue"
                            href={route('invoices.index')}
                        />
                        <KpiCard
                            label="Outstanding"
                            value={money(stats.outstanding)}
                            hint="Open invoice balances"
                            icon={<CreditCard className="h-5 w-5" />}
                            tone="amber"
                            href={route('invoices.index')}
                        />
                        <KpiCard
                            label="Overdue invoices"
                            value={stats.overdue ?? 0}
                            hint="Follow up needed"
                            icon={<Clock className="h-5 w-5" />}
                            tone={Number(stats.overdue ?? 0) > 0 ? 'red' : 'brand'}
                            href={route('invoices.index')}
                        />
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                            <KpiCard
                                label={trainerScoped ? 'My clients' : 'Registered members'}
                                value={stats.registered ?? 0}
                                hint={`${stats.active ?? 0} active · ${stats.trial ?? 0} trial`}
                                icon={<Users className="h-5 w-5" />}
                                href={
                                    roleProfile === 'trainer'
                                        ? undefined
                                        : route('members.index')
                                }
                            />
                            <KpiCard
                                label="Checked in today"
                                value={stats.attendance_today ?? 0}
                                hint={`${stats.checked_out_today ?? 0} total marks`}
                                icon={<BadgeCheck className="h-5 w-5" />}
                                tone="green"
                                href={
                                    canCheckIn ? route('attendance.index') : undefined
                                }
                            />
                            {roleProfile === 'trainer' ? (
                                <KpiCard
                                    label="Draft reports"
                                    value={stats.draft_reports ?? 0}
                                    hint="Awaiting review"
                                    icon={<FileText className="h-5 w-5" />}
                                    tone="blue"
                                    href={route('progress.index')}
                                />
                            ) : (
                                <KpiCard
                                    label="New members"
                                    value={stats.new ?? 0}
                                    hint={`${stats.renewals ?? 0} membership renewals`}
                                    icon={<UserPlus className="h-5 w-5" />}
                                    tone="blue"
                                />
                            )}
                            <KpiCard
                                label={
                                    roleProfile === 'trainer'
                                        ? 'Expiring soon'
                                        : 'Expired accounts'
                                }
                                value={
                                    roleProfile === 'trainer'
                                        ? stats.expiring_14d ?? 0
                                        : stats.expired ?? 0
                                }
                                hint={
                                    roleProfile === 'trainer'
                                        ? 'Next 14 days'
                                        : `${stats.expiring_14d ?? 0} expiring in 14d`
                                }
                                icon={<AlertTriangle className="h-5 w-5" />}
                                tone="amber"
                            />
                        </div>

                        {canSeeFinance && (
                            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                                <KpiCard
                                    label="Billed"
                                    value={money(stats.billed)}
                                    hint="Selected period"
                                    icon={<TrendingUp className="h-5 w-5" />}
                                    tone="blue"
                                    href={route('invoices.index')}
                                />
                                <KpiCard
                                    label="Collected"
                                    value={money(stats.collected)}
                                    hint={`${stats.collection_rate ?? 0}% collection rate`}
                                    progress={stats.collection_rate ?? 0}
                                    icon={<Wallet className="h-5 w-5" />}
                                    tone="green"
                                    href={route('payments.index')}
                                />
                                <KpiCard
                                    label="Outstanding"
                                    value={money(stats.outstanding)}
                                    hint="All open invoices"
                                    icon={<CreditCard className="h-5 w-5" />}
                                    tone="amber"
                                    href={route('invoices.index')}
                                />
                                <KpiCard
                                    label="Overdue invoices"
                                    value={stats.overdue ?? 0}
                                    hint="Needs follow-up"
                                    icon={<Clock className="h-5 w-5" />}
                                    tone={
                                        Number(stats.overdue ?? 0) > 0
                                            ? 'red'
                                            : 'brand'
                                    }
                                    href={route('invoices.index')}
                                />
                            </div>
                        )}
                    </>
                )}

                {/* Today's attendance quick breakdown bar */}
                {canViewOperations && totalMarkedToday > 0 && (
                    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 text-body-sm shadow-sm dark:border-night-line dark:bg-night-800">
                        <span className="font-label text-[11px] uppercase tracking-wider text-ink-variant dark:text-night-variant">
                            Today&apos;s attendance
                        </span>
                        <div className="flex flex-1 flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                Present: {todayBreakdown.present}
                            </span>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                                Late: {todayBreakdown.late}
                            </span>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-0.5 font-medium text-red-700 dark:bg-red-500/15 dark:text-red-300">
                                <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                                Absent: {todayBreakdown.absent}
                            </span>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700 dark:bg-slate-500/15 dark:text-slate-300">
                                <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
                                Excused: {todayBreakdown.excused}
                            </span>
                        </div>
                    </div>
                )}

                {/* Charts Grid */}
                {(canViewOperations || canViewSubscriptions) && (
                    <div className="grid gap-4 lg:grid-cols-3">
                        {/* Attendance Chart with Day/Week/Month filter */}
                        {canViewOperations && (
                            <section
                                className={`rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800 ${
                                    canViewSubscriptions ? 'lg:col-span-2' : 'lg:col-span-3'
                                }`}
                            >
                                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                            Attendance trends
                                        </h3>
                                        <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                            <span className="font-semibold text-ink dark:text-night-ink">
                                                {totalCheckIns}
                                            </span>{' '}
                                            check-in{totalCheckIns === 1 ? '' : 's'} · avg{' '}
                                            <span className="font-semibold text-ink dark:text-night-ink">
                                                {avgCheckIns}
                                            </span>{' '}
                                            / {range === 'day' ? 'hour' : 'day'}
                                            {activeBuckets > 0
                                                ? ` · ${activeBuckets} active bucket${activeBuckets === 1 ? '' : 's'}`
                                                : ''}
                                        </p>
                                    </div>
                                    <div
                                        role="tablist"
                                        aria-label="Attendance timeframe"
                                        className="flex rounded-lg border border-line bg-canvas p-0.5 dark:border-night-line dark:bg-night-900"
                                    >
                                        {rangeOptions.map((option) => (
                                            <button
                                                key={option.key}
                                                type="button"
                                                role="tab"
                                                aria-selected={range === option.key}
                                                onClick={() => setRange(option.key)}
                                                className={`rounded-md px-3 py-1 font-label text-[11px] uppercase tracking-wider transition-all ${
                                                    range === option.key
                                                        ? 'bg-brand text-white shadow-sm dark:bg-night-primary dark:text-night-950'
                                                        : 'text-ink-variant hover:text-ink dark:text-night-variant dark:hover:text-night-ink'
                                                }`}
                                            >
                                                {option.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div className="h-64">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <AreaChart
                                            data={attendanceSeries}
                                            margin={{ top: 6, right: 8, left: -18, bottom: 0 }}
                                        >
                                            <defs>
                                                <linearGradient
                                                    id="attendanceFill"
                                                    x1="0"
                                                    y1="0"
                                                    x2="0"
                                                    y2="1"
                                                >
                                                    <stop
                                                        offset="0%"
                                                        stopColor={chartStroke}
                                                        stopOpacity={0.32}
                                                    />
                                                    <stop
                                                        offset="100%"
                                                        stopColor={chartStroke}
                                                        stopOpacity={0.02}
                                                    />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid
                                                strokeDasharray="3 3"
                                                stroke={gridStroke}
                                                vertical={false}
                                            />
                                            <XAxis
                                                dataKey="label"
                                                tick={{ fontSize: 11, fill: tickColor }}
                                                tickLine={false}
                                                axisLine={false}
                                                interval={
                                                    range === 'month'
                                                        ? 4
                                                        : range === 'day'
                                                          ? 2
                                                          : 0
                                                }
                                            />
                                            <YAxis
                                                allowDecimals={false}
                                                tick={{ fontSize: 11, fill: tickColor }}
                                                tickLine={false}
                                                axisLine={false}
                                            />
                                            <Tooltip
                                                contentStyle={tooltipStyle}
                                                labelStyle={{ fontWeight: 600 }}
                                            />
                                            <Area
                                                type="monotone"
                                                dataKey="value"
                                                name="Check-ins"
                                                stroke={chartStroke}
                                                strokeWidth={2.5}
                                                fill="url(#attendanceFill)"
                                                activeDot={{ r: 5 }}
                                            />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </div>
                            </section>
                        )}

                        {/* Subscriptions Chart — Status donut OR Plans bar */}
                        {canViewSubscriptions && (
                            <section
                                className={`rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800 ${
                                    canViewOperations ? '' : 'lg:col-span-3'
                                }`}
                            >
                                <div className="mb-3 flex items-start justify-between gap-2">
                                    <div>
                                        <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                            Subscriptions
                                        </h3>
                                        <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                            {subscriptionTotal} memberships on record
                                        </p>
                                    </div>
                                    <div className="flex rounded-lg border border-line bg-canvas p-0.5 dark:border-night-line dark:bg-night-900">
                                        {(['status', 'plan'] as const).map((tab) => (
                                            <button
                                                key={tab}
                                                type="button"
                                                onClick={() => setSubChartTab(tab)}
                                                className={`rounded-md px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                                                    subChartTab === tab
                                                        ? 'bg-white text-ink shadow-sm dark:bg-night-700 dark:text-night-ink'
                                                        : 'text-ink-variant hover:text-ink dark:text-night-variant'
                                                }`}
                                            >
                                                {tab === 'status' ? 'Status' : 'Plans'}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {subChartTab === 'status' ? (
                                    subscriptionTotal === 0 ? (
                                        <div className="flex h-56 items-center justify-center text-body-sm text-ink-variant dark:text-night-variant">
                                            No memberships yet.
                                        </div>
                                    ) : (
                                        <>
                                            <div className="h-48">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <PieChart>
                                                        <Pie
                                                            data={subscriptions}
                                                            dataKey="value"
                                                            nameKey="name"
                                                            innerRadius={52}
                                                            outerRadius={76}
                                                            paddingAngle={3}
                                                            strokeWidth={0}
                                                        >
                                                            {subscriptions.map((slice, i) => (
                                                                <Cell
                                                                    key={slice.status ?? slice.name}
                                                                    fill={PIE_COLORS[i % PIE_COLORS.length]}
                                                                />
                                                            ))}
                                                        </Pie>
                                                        <Tooltip
                                                            contentStyle={tooltipStyle}
                                                            formatter={(value, name) => [
                                                                Number(value ?? 0),
                                                                String(name),
                                                            ]}
                                                        />
                                                    </PieChart>
                                                </ResponsiveContainer>
                                            </div>
                                            <ul className="mt-2 space-y-1.5">
                                                {subscriptions.map((slice, i) => {
                                                    const pct =
                                                        subscriptionTotal > 0
                                                            ? Math.round(
                                                                  (slice.value /
                                                                      subscriptionTotal) *
                                                                      100,
                                                              )
                                                            : 0;
                                                    return (
                                                        <li
                                                            key={slice.status ?? slice.name}
                                                            className="flex items-center justify-between text-body-sm"
                                                        >
                                                            <span className="flex items-center gap-2 text-ink-variant dark:text-night-variant">
                                                                <span
                                                                    className="h-2.5 w-2.5 rounded-sm"
                                                                    style={{
                                                                        backgroundColor:
                                                                            PIE_COLORS[
                                                                                i % PIE_COLORS.length
                                                                            ],
                                                                    }}
                                                                />
                                                                {slice.name}
                                                            </span>
                                                            <span className="font-semibold tabular-nums text-ink dark:text-night-ink">
                                                                {slice.value}{' '}
                                                                <span className="font-normal text-ink-variant dark:text-night-variant">
                                                                    ({pct}%)
                                                                </span>
                                                            </span>
                                                        </li>
                                                    );
                                                })}
                                            </ul>
                                        </>
                                    )
                                ) : planBreakdown.length === 0 ? (
                                    <div className="flex h-56 items-center justify-center text-body-sm text-ink-variant dark:text-night-variant">
                                        No active plans yet.
                                    </div>
                                ) : (
                                    <div className="h-64">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <BarChart
                                                data={planBreakdown}
                                                layout="vertical"
                                                margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                                            >
                                                <CartesianGrid
                                                    strokeDasharray="3 3"
                                                    stroke={gridStroke}
                                                    horizontal={false}
                                                />
                                                <XAxis
                                                    type="number"
                                                    allowDecimals={false}
                                                    tick={{ fontSize: 11, fill: tickColor }}
                                                    tickLine={false}
                                                    axisLine={false}
                                                />
                                                <YAxis
                                                    type="category"
                                                    dataKey="name"
                                                    width={110}
                                                    tick={{ fontSize: 11, fill: tickColor }}
                                                    tickLine={false}
                                                    axisLine={false}
                                                />
                                                <Tooltip contentStyle={tooltipStyle} />
                                                <Bar
                                                    dataKey="value"
                                                    name="Active members"
                                                    fill={chartStroke}
                                                    radius={[0, 6, 6, 0]}
                                                />
                                            </BarChart>
                                        </ResponsiveContainer>
                                    </div>
                                )}
                            </section>
                        )}
                    </div>
                )}

                {/* Revenue & Collections Chart (Owner, Manager, Cashier, Auditor) */}
                {hasRevenueChart && (
                    <section className="rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                    Revenue vs. collections
                                </h3>
                                <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                    {range === 'month'
                                        ? 'Last 6 months'
                                        : 'Last 7 days'}{' '}
                                    ({currency})
                                </p>
                            </div>
                        </div>
                        <div className="h-56">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                    data={revenueSeries}
                                    margin={{ top: 4, right: 12, left: 0, bottom: 0 }}
                                >
                                    <CartesianGrid
                                        strokeDasharray="3 3"
                                        stroke={gridStroke}
                                        vertical={false}
                                    />
                                    <XAxis
                                        dataKey="label"
                                        tick={{ fontSize: 11, fill: tickColor }}
                                        tickLine={false}
                                        axisLine={false}
                                    />
                                    <YAxis
                                        tick={{ fontSize: 11, fill: tickColor }}
                                        tickLine={false}
                                        axisLine={false}
                                        tickFormatter={(v) =>
                                            v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)
                                        }
                                    />
                                    <Tooltip
                                        contentStyle={tooltipStyle}
                                        formatter={(value) =>
                                            `${currency} ${Number(value ?? 0).toLocaleString()}`
                                        }
                                    />
                                    <Legend wrapperStyle={{ fontSize: 12 }} />
                                    <Bar
                                        dataKey="billed"
                                        name="Billed"
                                        fill="#4A649D"
                                        radius={[6, 6, 0, 0]}
                                    />
                                    <Bar
                                        dataKey="collected"
                                        name="Collected"
                                        fill="#10b981"
                                        radius={[6, 6, 0, 0]}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </section>
                )}

                {/* Members Table + Activity Logs */}
                <div className="grid gap-4 lg:grid-cols-3">
                    {/* Members table */}
                    <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800 lg:col-span-2">
                        <div className="flex flex-col gap-3 border-b border-line px-4 py-3.5 dark:border-night-line sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                    {trainerScoped ? 'Your assigned clients' : 'Members'}
                                </h3>
                                <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                    {trainerScoped
                                        ? 'Clients assigned to you plus unassigned members'
                                        : 'Latest registrations and active access status'}
                                </p>
                            </div>
                            {roleProfile !== 'trainer' && (
                                <Link
                                    href={route('members.index')}
                                    className="inline-flex items-center gap-1 text-body-sm font-medium text-link hover:underline dark:text-night-link"
                                >
                                    View all
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                </Link>
                            )}
                        </div>

                        {/* Inline filter strip */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas/60 px-4 py-2 dark:border-night-line dark:bg-night-900/40">
                            <div className="flex flex-wrap items-center gap-1">
                                {(['all', 'active', 'trial', 'expired'] as const).map(
                                    (status) => (
                                        <button
                                            key={status}
                                            type="button"
                                            onClick={() => setMemberFilter(status)}
                                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize transition-colors ${
                                                memberFilter === status
                                                    ? 'bg-brand text-white dark:bg-night-primary dark:text-night-950'
                                                    : 'text-ink-variant hover:bg-surface-low hover:text-ink dark:text-night-variant dark:hover:bg-night-700'
                                            }`}
                                        >
                                            {status}
                                        </button>
                                    ),
                                )}
                            </div>
                            <div className="relative">
                                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-outline" />
                                <input
                                    type="search"
                                    value={memberSearch}
                                    onChange={(e) => setMemberSearch(e.target.value)}
                                    placeholder="Filter table…"
                                    aria-label="Filter members table"
                                    className="h-7 w-40 rounded-md border border-line bg-white pl-7 pr-2 text-xs text-ink placeholder:text-outline focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand/20 dark:border-night-line dark:bg-night-800 dark:text-night-ink"
                                />
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-body-sm">
                                <thead>
                                    <tr className="border-b border-line text-[11px] uppercase tracking-wider text-ink-variant dark:border-night-line dark:text-night-variant">
                                        <th className="px-4 py-2.5 font-semibold">Member</th>
                                        <th className="px-4 py-2.5 font-semibold">Plan</th>
                                        <th className="px-4 py-2.5 font-semibold">Status</th>
                                        <th className="hidden px-4 py-2.5 font-semibold md:table-cell">
                                            Last visit
                                        </th>
                                        <th className="hidden px-4 py-2.5 font-semibold lg:table-cell">
                                            Ends
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-line dark:divide-night-line/60">
                                    {filteredMembers.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan={5}
                                                className="px-4 py-8 text-center text-ink-variant dark:text-night-variant"
                                            >
                                                No members match the current filter.
                                            </td>
                                        </tr>
                                    )}
                                    {filteredMembers.map((member) => {
                                        const endDays = daysUntil(
                                            member.current_membership?.ends_on,
                                        );
                                        return (
                                            <tr
                                                key={member.id}
                                                className="transition-colors hover:bg-surface-low/70 dark:hover:bg-night-700/40"
                                            >
                                                <td className="px-4 py-2.5">
                                                    <div className="flex items-center gap-3">
                                                        {member.avatar_path ? (
                                                            <img
                                                                src={`/storage/${member.avatar_path}`}
                                                                alt=""
                                                                className="h-8 w-8 shrink-0 rounded-full object-cover"
                                                            />
                                                        ) : (
                                                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/10 text-[11px] font-semibold text-brand dark:bg-night-primary/15 dark:text-night-primary">
                                                                {initials(
                                                                    member.first_name,
                                                                    member.last_name,
                                                                )}
                                                            </span>
                                                        )}
                                                        <div className="min-w-0">
                                                            {roleProfile === 'trainer' ? (
                                                                <span className="block truncate font-medium text-ink dark:text-night-ink">
                                                                    {member.first_name}{' '}
                                                                    {member.last_name}
                                                                </span>
                                                            ) : (
                                                                <Link
                                                                    href={route(
                                                                        'members.show',
                                                                        member.id,
                                                                    )}
                                                                    className="block truncate font-medium text-link hover:underline dark:text-night-link"
                                                                >
                                                                    {member.first_name}{' '}
                                                                    {member.last_name}
                                                                </Link>
                                                            )}
                                                            <span className="block font-mono text-[11px] tabular-nums text-ink-variant dark:text-night-variant">
                                                                {member.member_number}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-2.5 text-ink dark:text-night-ink">
                                                    {member.current_membership?.rate_plan
                                                        ?.name ?? (
                                                        <span className="text-ink-variant dark:text-night-variant">
                                                            No plan
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-2.5">
                                                    <StatusBadge status={member.status} />
                                                </td>
                                                <td className="hidden px-4 py-2.5 text-ink-variant dark:text-night-variant md:table-cell">
                                                    {fmtDate(
                                                        member.last_attendance?.session
                                                            ?.session_date ??
                                                            member.last_attendance
                                                                ?.marked_at,
                                                    )}
                                                </td>
                                                <td className="hidden px-4 py-2.5 lg:table-cell">
                                                    <span
                                                        className={
                                                            endDays !== null && endDays < 0
                                                                ? 'font-medium text-red-600 dark:text-red-400'
                                                                : endDays !== null &&
                                                                    endDays <= 7
                                                                  ? 'font-medium text-amber-600 dark:text-amber-400'
                                                                  : 'text-ink-variant dark:text-night-variant'
                                                        }
                                                    >
                                                        {fmtDate(
                                                            member.current_membership
                                                                ?.ends_on,
                                                        )}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </section>

                    {/* Recent Activity Timeline */}
                    <section className="flex flex-col overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800">
                        <div className="flex items-center justify-between border-b border-line px-4 py-3.5 dark:border-night-line">
                            <div className="flex items-center gap-2">
                                <Activity className="h-4 w-4 text-brand dark:text-night-primary" />
                                <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                    Recent activity
                                </h3>
                            </div>
                            <span className="text-[11px] font-medium uppercase tracking-wider text-ink-variant dark:text-night-variant">
                                Live log
                            </span>
                        </div>
                        {activity.length === 0 ? (
                            <p className="px-4 py-10 text-center text-body-sm text-ink-variant dark:text-night-variant">
                                No activity recorded yet.
                            </p>
                        ) : (
                            <ul className="max-h-[420px] divide-y divide-line overflow-y-auto dark:divide-night-line/60">
                                {activity.map((item) => {
                                    const meta = activityMeta(item.action_key);
                                    return (
                                        <li
                                            key={item.id}
                                            className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-surface-low/50 dark:hover:bg-night-700/30"
                                        >
                                            <span
                                                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${meta.cls}`}
                                            >
                                                {meta.icon}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <p className="text-body-sm leading-snug text-ink dark:text-night-ink">
                                                    <span className="font-semibold">
                                                        {item.user}
                                                    </span>{' '}
                                                    {item.action.toLowerCase()}
                                                    {item.target && (
                                                        <span className="font-medium text-brand dark:text-night-primary">
                                                            {' '}
                                                            · {item.target}
                                                        </span>
                                                    )}
                                                </p>
                                                <p className="mt-0.5 text-[11px] text-ink-variant dark:text-night-variant">
                                                    {item.entity}
                                                    {item.at ? ` · ${item.at}` : ''}
                                                </p>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </section>
                </div>

                {/* Engagement: frequent visitors, inactive members, collections by method */}
                <div className="grid gap-4 lg:grid-cols-3">
                    <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800">
                        <div className="border-b border-line px-4 py-3.5 dark:border-night-line">
                            <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                Frequent visitors
                            </h3>
                            <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                Most visits in the selected period.
                            </p>
                        </div>
                        {topVisitors.length === 0 ? (
                            <p className="px-4 py-8 text-center text-body-sm text-ink-variant dark:text-night-variant">
                                No visits in period.
                            </p>
                        ) : (
                            <ul className="divide-y divide-line dark:divide-night-line/60">
                                {topVisitors.map((item, i) => (
                                    <li key={item.member?.id ?? i}>
                                        <Link
                                            href={route('members.show', item.member?.id)}
                                            className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-surface-low dark:hover:bg-night-700/40"
                                        >
                                            <div className="min-w-0">
                                                <p className="truncate text-body-md font-medium text-ink dark:text-night-ink">
                                                    {item.member?.first_name} {item.member?.last_name}
                                                </p>
                                                <p className="font-mono text-[11px] tabular-nums text-ink-variant dark:text-night-variant">
                                                    {item.member?.member_number}
                                                </p>
                                            </div>
                                            <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                                                {item.visits} visits
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800">
                        <div className="flex items-center justify-between border-b border-line px-4 py-3.5 dark:border-night-line">
                            <div>
                                <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                    No recent visit
                                </h3>
                                <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                    Active members quiet for {filters.inactive_days ?? 14}+ days.
                                </p>
                            </div>
                            <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-sky-800 dark:bg-sky-500/20 dark:text-sky-300">
                                {inactiveMembers.length}
                            </span>
                        </div>
                        {inactiveMembers.length === 0 ? (
                            <p className="px-4 py-8 text-center text-body-sm text-ink-variant dark:text-night-variant">
                                Everyone has visited recently.
                            </p>
                        ) : (
                            <ul className="divide-y divide-line dark:divide-night-line/60">
                                {inactiveMembers.map((member) => (
                                    <li key={member.id}>
                                        <Link
                                            href={route('members.show', member.id)}
                                            className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-surface-low dark:hover:bg-night-700/40"
                                        >
                                            <div className="min-w-0">
                                                <p className="truncate text-body-md font-medium text-ink dark:text-night-ink">
                                                    {member.first_name} {member.last_name}
                                                </p>
                                                <p className="font-mono text-[11px] tabular-nums text-ink-variant dark:text-night-variant">
                                                    Last visit {fmtDate(member.last_visit)}
                                                </p>
                                            </div>
                                            <StatusBadge status={member.status} />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    {(canSeeFinance || canViewProgress || Object.keys(messageStats).length > 0) && (
                        <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800">
                            <div className="border-b border-line px-4 py-3.5 dark:border-night-line">
                                <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                    Collections &amp; messaging
                                </h3>
                                <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                    Payments by method and delivery summaries.
                                </p>
                            </div>
                            <div className="space-y-4 px-4 py-3">
                                {canSeeFinance && (
                                    <div>
                                        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-variant dark:text-night-variant">
                                            By method
                                        </p>
                                        {collectionsByMethod.length === 0 ? (
                                            <p className="text-body-sm text-ink-variant dark:text-night-variant">No payments in period.</p>
                                        ) : (
                                            collectionsByMethod.map((row) => (
                                                <div key={row.method} className="flex justify-between py-1 text-body-sm">
                                                    <span className="capitalize text-ink dark:text-night-ink">
                                                        {row.method.replaceAll('_', ' ')}
                                                        <span className="ml-1 text-[11px] text-ink-variant dark:text-night-variant">({row.count})</span>
                                                    </span>
                                                    <span className="font-semibold tabular-nums text-ink dark:text-night-ink">
                                                        {money(row.total)}
                                                    </span>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                )}
                                {canViewProgress && Object.keys(reportStats).length > 0 && (
                                    <div>
                                        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-variant dark:text-night-variant">
                                            Progress reports
                                        </p>
                                        <div className="flex flex-wrap gap-1.5">
                                            {Object.entries(reportStats).map(([status, count]) => (
                                                <span key={status} className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">
                                                    {status}: {count}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                {Object.keys(messageStats).length > 0 && (
                                    <div>
                                        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-variant dark:text-night-variant">
                                            WhatsApp messages
                                        </p>
                                        <div className="flex flex-wrap gap-1.5">
                                            {Object.entries(messageStats).map(([status, count]) => (
                                                <span
                                                    key={status}
                                                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                                        status === 'failed'
                                                            ? 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300'
                                                            : 'bg-gray-100 text-gray-700 dark:bg-night-700 dark:text-night-ink'
                                                    }`}
                                                >
                                                    {status}: {count}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </section>
                    )}
                </div>

                {/* Role-specific Action Cards row */}
                <div className="grid gap-4 lg:grid-cols-2">
                    {/* Expiring Memberships (operations & trainer) */}
                    {canViewOperations && (
                        <section
                            className={`overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800 ${
                                overdueInvoices.length === 0 &&
                                pendingReports.length === 0
                                    ? 'lg:col-span-2'
                                    : ''
                            }`}
                        >
                            <div className="flex items-center justify-between border-b border-line px-4 py-3.5 dark:border-night-line">
                                <div>
                                    <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                        Memberships expiring soon
                                    </h3>
                                    <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                        Next 14 days — follow up before renewal lapses.
                                    </p>
                                </div>
                                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                                    {expiring.length}
                                </span>
                            </div>
                            {expiring.length === 0 ? (
                                <p className="px-4 py-8 text-center text-body-sm text-ink-variant dark:text-night-variant">
                                    No memberships expiring in the next 14 days.
                                </p>
                            ) : (
                                <div className="grid gap-px bg-line sm:grid-cols-2 dark:bg-night-line/60">
                                    {expiring.map((member) => {
                                        const left = daysUntil(
                                            member.current_membership?.ends_on,
                                        );
                                        const content = (
                                            <div className="flex items-center gap-3 bg-white px-4 py-3 transition-colors hover:bg-surface-low dark:bg-night-800 dark:hover:bg-night-700/50">
                                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-[11px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                                                    {initials(
                                                        member.first_name,
                                                        member.last_name,
                                                    )}
                                                </span>
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate text-body-md font-medium text-ink dark:text-night-ink">
                                                        {member.first_name}{' '}
                                                        {member.last_name}
                                                    </p>
                                                    <p className="inline-flex items-center gap-1 truncate font-mono text-[11px] tabular-nums text-ink-variant dark:text-night-variant">
                                                        <CalendarClock className="h-3 w-3" />
                                                        {fmtDate(
                                                            member.current_membership
                                                                ?.ends_on,
                                                        )}
                                                    </p>
                                                </div>
                                                {left !== null && (
                                                    <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                                                        {left === 0 ? 'Today' : `${left}d`}
                                                    </span>
                                                )}
                                            </div>
                                        );
                                        return roleProfile === 'trainer' ? (
                                            <div key={member.id}>{content}</div>
                                        ) : (
                                            <Link
                                                key={member.id}
                                                href={route('members.show', member.id)}
                                            >
                                                {content}
                                            </Link>
                                        );
                                    })}
                                </div>
                            )}
                        </section>
                    )}

                    {/* Invoice status breakdown for the period (FR-M8-04) */}
                    {canSeeFinance && Object.keys(invoiceStats).length > 0 && (
                        <section className="rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800">
                            <div className="mb-4 flex items-center justify-between">
                                <div>
                                    <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                        Invoices this period
                                    </h3>
                                    <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                        Select a status to open the filtered invoice list.
                                    </p>
                                </div>
                                <Link
                                    href={route('invoices.index')}
                                    className="text-body-sm font-medium text-link hover:underline dark:text-night-link"
                                >
                                    All invoices
                                </Link>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {['issued', 'paid', 'part_paid', 'overdue', 'cancelled', 'adjusted', 'draft']
                                    .filter((status) => (invoiceStats[status] ?? 0) > 0 || ['issued', 'paid', 'overdue'].includes(status))
                                    .map((status) => (
                                        <Link
                                            key={status}
                                            href={route('invoices.index', { status })}
                                            className="inline-flex items-center gap-2 rounded-full border border-line px-3.5 py-1.5 text-body-sm font-medium text-ink transition-colors hover:bg-surface-low dark:border-night-line dark:text-night-ink dark:hover:bg-night-700/50"
                                        >
                                            <span className="text-ink-variant dark:text-night-variant">
                                                {status.replace('_', ' ')}
                                            </span>
                                            <span className="font-semibold tabular-nums">
                                                {invoiceStats[status] ?? 0}
                                            </span>
                                        </Link>
                                    ))}
                            </div>
                        </section>
                    )}

                    {/* Overdue Invoices (Finance roles) */}
                    {canSeeFinance && overdueInvoices.length > 0 && (
                        <section
                            className={`overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800 ${
                                !canViewOperations ? 'lg:col-span-2' : ''
                            }`}
                        >
                            <div className="flex items-center justify-between border-b border-line px-4 py-3.5 dark:border-night-line">
                                <div>
                                    <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                        Open &amp; overdue invoices
                                    </h3>
                                    <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                        Balances awaiting collection.
                                    </p>
                                </div>
                                <Link
                                    href={route('invoices.index')}
                                    className="text-body-sm font-medium text-link hover:underline dark:text-night-link"
                                >
                                    All invoices
                                </Link>
                            </div>
                            <ul className="divide-y divide-line dark:divide-night-line/60">
                                {overdueInvoices.map((inv) => (
                                    <li key={inv.id}>
                                        <Link
                                            href={route('invoices.show', inv.id)}
                                            className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-surface-low dark:hover:bg-night-700/40"
                                        >
                                            <div className="min-w-0">
                                                <p className="truncate font-medium text-ink dark:text-night-ink">
                                                    {inv.member_name}
                                                </p>
                                                <p className="font-mono text-[11px] tabular-nums text-ink-variant dark:text-night-variant">
                                                    {inv.invoice_number} · due{' '}
                                                    {fmtDate(inv.due_on)}
                                                </p>
                                            </div>
                                            <div className="flex shrink-0 items-center gap-2">
                                                <span className="font-semibold tabular-nums text-red-600 dark:text-red-400">
                                                    {money(inv.balance)}
                                                </span>
                                                <StatusBadge status={inv.status} />
                                            </div>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}

                    {/* Pending Progress Reports (Trainer / Manager / Owner) */}
                    {canViewProgress && pendingReports.length > 0 && (
                        <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800">
                            <div className="flex items-center justify-between border-b border-line px-4 py-3.5 dark:border-night-line">
                                <div>
                                    <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                        Progress reports awaiting review
                                    </h3>
                                    <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                        Draft reports ready to approve and send.
                                    </p>
                                </div>
                                <Link
                                    href={route('progress.index')}
                                    className="text-body-sm font-medium text-link hover:underline dark:text-night-link"
                                >
                                    Open progress
                                </Link>
                            </div>
                            <ul className="divide-y divide-line dark:divide-night-line/60">
                                {pendingReports.map((report) => (
                                    <li key={report.id}>
                                        <Link
                                            href={route('progress.index', {
                                                member_id: report.member_id,
                                            })}
                                            className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-surface-low dark:hover:bg-night-700/40"
                                        >
                                            <div className="min-w-0">
                                                <p className="truncate font-medium text-ink dark:text-night-ink">
                                                    {report.member_name}
                                                </p>
                                                <p className="text-[11px] capitalize text-ink-variant dark:text-night-variant">
                                                    {report.period_type} report · ending{' '}
                                                    {fmtDate(report.period_end)}
                                                </p>
                                            </div>
                                            <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">
                                                Draft
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
