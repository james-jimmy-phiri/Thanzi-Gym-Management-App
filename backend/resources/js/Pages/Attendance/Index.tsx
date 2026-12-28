import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Modal from '@/Components/Modal';
import { PageProps } from '@/types';
import { useAppearance } from '@/theme';
import { Head, Link, router } from '@inertiajs/react';
import { motion } from 'framer-motion';
import {
    CalendarCheck,
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    Clock,
    Search,
    TrendingUp,
    UserCheck,
    X,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';

interface RosterMember {
    id: number;
    member_number: string;
    name: string;
    phone: string;
    status: string;
    plan?: string | null;
    membership_ok: boolean;
    attendance: string;
    source?: string | null;
    time?: string | null;
    record_id?: number | null;
}

interface ChartPoint {
    label: string;
    date: string;
    value: number;
}

type AttendanceProps = PageProps<{
    date: string;
    session: {
        id: number;
        session_date: string;
        name: string;
        trainer?: { name: string } | null;
    };
    roster: RosterMember[];
    summary: Record<string, number>;
    periodStats: {
        today: number;
        week: number;
        month: number;
        daily_avg: number;
    };
    charts: {
        daily: ChartPoint[];
        weekly: ChartPoint[];
        monthly: ChartPoint[];
    };
    canViewMembers: boolean;
}>;

const statuses = ['present', 'late', 'absent', 'excused'] as const;

const statusBadge: Record<string, string> = {
    present: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/30',
    late: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-500/30',
    absent: 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-500/10 dark:text-red-400 dark:ring-red-500/30',
    excused: 'bg-blue-50 text-blue-700 ring-blue-600/20 dark:bg-blue-500/10 dark:text-blue-400 dark:ring-blue-500/30',
    not_marked: 'bg-gray-50 text-gray-600 ring-gray-500/20 dark:bg-gray-500/10 dark:text-gray-400 dark:ring-gray-500/30',
};

const markBtn: Record<string, string> = {
    present: 'bg-emerald-600 text-white shadow-sm hover:bg-emerald-700',
    late: 'bg-amber-500 text-white shadow-sm hover:bg-amber-600',
    absent: 'bg-red-500 text-white shadow-sm hover:bg-red-600',
    excused: 'bg-blue-500 text-white shadow-sm hover:bg-blue-600',
};

const fadeUp = {
    initial: { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
};

const shiftIsoDate = (iso: string, deltaDays: number) => {
    const d = new Date(iso + 'T12:00:00');
    d.setDate(d.getDate() + deltaDays);
    return d.toISOString().slice(0, 10);
};

function PeriodStat({
    icon: Icon,
    label,
    value,
    hint,
    tone = 'brand',
    delay = 0,
}: {
    icon: typeof UserCheck;
    label: string;
    value: number | string;
    hint?: string;
    tone?: 'brand' | 'green' | 'amber' | 'blue';
    delay?: number;
}) {
    const tones: Record<string, string> = {
        brand: 'bg-brand/10 text-brand dark:bg-night-primary/15 dark:text-night-primary',
        green: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
        amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
        blue: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    };
    return (
        <motion.div
            {...fadeUp}
            transition={{ duration: 0.32, delay }}
            className="flex items-center gap-4 rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800"
        >
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>
                <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
                <p className="font-label text-[11px] uppercase tracking-wider text-ink-variant dark:text-night-variant">
                    {label}
                </p>
                <p className="font-headline text-headline-md font-bold tabular-nums text-ink dark:text-night-ink">
                    {value}
                </p>
                {hint && (
                    <p className="truncate text-body-sm text-ink-variant dark:text-night-variant">
                        {hint}
                    </p>
                )}
            </div>
        </motion.div>
    );
}

export default function AttendanceIndex({
    date,
    session,
    roster,
    summary,
    periodStats,
    charts,
    canViewMembers,
}: AttendanceProps) {
    const { dark } = useAppearance();
    const [chartRange, setChartRange] = useState<'daily' | 'weekly' | 'monthly'>('daily');
    const [rosterSearch, setRosterSearch] = useState('');
    const [rosterStatus, setRosterStatus] = useState<string>('all');
    const [correction, setCorrection] = useState<{
        member: RosterMember;
        status: string;
        reason: string;
    } | null>(null);
    const [bulkStatus, setBulkStatus] = useState<string>('present');
    const [bulkProcessing, setBulkProcessing] = useState(false);

    const visitDate = (nextDate: string) => {
        router.get(
            route('attendance.index'),
            { date: nextDate },
            { preserveState: true, replace: true },
        );
    };

    const applyDate = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const value = String(data.get('date') || date);
        visitDate(value);
    };

    const submitMark = (memberId: number, status: string, reason?: string) => {
        router.post(
            route('attendance.store'),
            {
                member_id: memberId,
                date,
                status,
                reason: reason?.trim() || undefined,
            },
            {
                preserveScroll: true,
                onSuccess: () => setCorrection(null),
            },
        );
    };

    const handleMarkClick = (member: RosterMember, status: string) => {
        if (member.record_id && member.attendance !== status) {
            setCorrection({ member, status, reason: '' });
            return;
        }
        submitMark(member.id, status);
    };

    const bulkMark = () => {
        if (unmarkedIds.length === 0) return;
        if (
            !window.confirm(
                `Mark ${unmarkedIds.length} unmarked member(s) as "${bulkStatus}" for ${date}? Members who already have a record will not be changed.`,
            )
        ) {
            return;
        }
        setBulkProcessing(true);
        router.post(
            route('attendance.bulk'),
            { date, status: bulkStatus, member_ids: unmarkedIds },
            {
                preserveScroll: true,
                onFinish: () => setBulkProcessing(false),
            },
        );
    };

    const filteredRoster = useMemo(() => {
        const q = rosterSearch.trim().toLowerCase();
        return roster.filter((m) => {
            if (rosterStatus !== 'all' && m.attendance !== rosterStatus) return false;
            if (!q) return true;
            return (
                m.name.toLowerCase().includes(q) ||
                m.member_number.toLowerCase().includes(q) ||
                m.phone.toLowerCase().includes(q)
            );
        });
    }, [roster, rosterSearch, rosterStatus]);

    const unmarkedIds = useMemo(
        () => filteredRoster.filter((m) => m.attendance === 'not_marked').map((m) => m.id),
        [filteredRoster],
    );

    const attendedToday = (summary.present ?? 0) + (summary.late ?? 0);
    const rosterSize = roster.length || 1;
    const activeSeries = charts[chartRange];
    const seriesTotal = activeSeries.reduce((sum, p) => sum + p.value, 0);
    const todayIso = new Date().toISOString().slice(0, 10);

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

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h2 className="font-headline text-headline-sm font-semibold uppercase tracking-wide text-ink dark:text-night-ink">
                            Attendance
                        </h2>
                        <p className="mt-0.5 text-body-sm text-ink-variant dark:text-night-variant">
                            {session.name} · {date}
                            {session.trainer ? ` · ${session.trainer.name}` : ''}
                        </p>
                    </div>
                    <form onSubmit={applyDate} className="flex flex-wrap items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => visitDate(shiftIsoDate(date, -1))}
                            aria-label="Previous day"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-ink-variant hover:bg-surface-low hover:text-ink dark:border-night-line dark:bg-night-800 dark:text-night-variant"
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </button>
                        <input
                            key={date}
                            type="date"
                            name="date"
                            defaultValue={date}
                            aria-label="Attendance date"
                            className="h-9 rounded-lg border border-line bg-white px-3 text-body-sm text-ink focus:border-brand focus:outline-none dark:border-night-line dark:bg-night-800 dark:text-night-ink"
                        />
                        <button
                            type="button"
                            onClick={() => visitDate(shiftIsoDate(date, 1))}
                            aria-label="Next day"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-ink-variant hover:bg-surface-low hover:text-ink dark:border-night-line dark:bg-night-800 dark:text-night-variant"
                        >
                            <ChevronRight className="h-4 w-4" />
                        </button>
                        {date !== todayIso && (
                            <button
                                type="button"
                                onClick={() => visitDate(todayIso)}
                                className="h-9 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-brand hover:bg-brand/5 dark:border-night-line dark:bg-night-800 dark:text-night-primary"
                            >
                                Today
                            </button>
                        )}
                        <button className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-4 font-label text-label-md uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-brand-dark dark:bg-night-primary dark:text-night-950">
                            <CalendarDays className="h-4 w-4" />
                            Open
                        </button>
                        <a
                            href={route('attendance.register', { date })}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-4 font-label text-label-md uppercase tracking-wider text-ink-variant hover:bg-surface-low hover:text-ink dark:border-night-line dark:bg-night-800 dark:text-night-variant"
                        >
                            Print register
                        </a>
                    </form>
                </div>
            }
        >
            <Head title="Attendance" />

            <div className="space-y-6 px-4 pb-10 sm:px-8">
                {/* Period KPIs */}
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    <PeriodStat
                        icon={CalendarCheck}
                        label="Attended today"
                        value={periodStats.today}
                        hint={`${attendedToday} on ${date} roster`}
                        tone="green"
                    />
                    <PeriodStat
                        icon={UserCheck}
                        label="This week"
                        value={periodStats.week}
                        hint="Mon – Sun total visits"
                        tone="brand"
                        delay={0.05}
                    />
                    <PeriodStat
                        icon={Clock}
                        label="This month"
                        value={periodStats.month}
                        hint={`${periodStats.daily_avg} visits / day avg`}
                        tone="blue"
                        delay={0.1}
                    />
                    <PeriodStat
                        icon={TrendingUp}
                        label="Roster coverage"
                        value={`${Math.round((attendedToday / rosterSize) * 100)}%`}
                        hint={`${attendedToday} of ${roster.length} active`}
                        tone={attendedToday / rosterSize > 0.6 ? 'green' : 'amber'}
                        delay={0.15}
                    />
                </div>

                {/* Day Summary + Daily / Weekly / Monthly Chart */}
                <div className="grid gap-4 lg:grid-cols-3">
                    <motion.div
                        {...fadeUp}
                        transition={{ duration: 0.32, delay: 0.2 }}
                        className="rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800"
                    >
                        <h3 className="mb-1 font-label text-[11px] uppercase tracking-wider text-ink-variant dark:text-night-variant">
                            Selected day marks
                        </h3>
                        <p className="mb-4 text-body-sm text-ink-variant dark:text-night-variant">
                            {date}
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                            {(
                                [
                                    { key: 'present', cls: 'text-emerald-600 dark:text-emerald-400' },
                                    { key: 'late', cls: 'text-amber-600 dark:text-amber-400' },
                                    { key: 'absent', cls: 'text-red-600 dark:text-red-400' },
                                    { key: 'excused', cls: 'text-blue-600 dark:text-blue-400' },
                                ] as const
                            ).map(({ key, cls }) => (
                                <div
                                    key={key}
                                    className="rounded-xl border border-line bg-canvas/50 p-3.5 text-center dark:border-night-line dark:bg-night-900/40"
                                >
                                    <p className={`font-headline text-headline-md font-bold tabular-nums ${cls}`}>
                                        {summary[key] ?? 0}
                                    </p>
                                    <p className="font-label text-[10px] uppercase tracking-wider text-ink-variant dark:text-night-variant">
                                        {key}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </motion.div>

                    <motion.div
                        {...fadeUp}
                        transition={{ duration: 0.32, delay: 0.24 }}
                        className="rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800 lg:col-span-2"
                    >
                        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                            <div>
                                <h3 className="font-label text-[11px] uppercase tracking-wider text-ink-variant dark:text-night-variant">
                                    Attendance trends
                                </h3>
                                <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                    <strong className="tabular-nums text-ink dark:text-night-ink">
                                        {seriesTotal}
                                    </strong>{' '}
                                    total visits ·{' '}
                                    {chartRange === 'daily'
                                        ? 'Last 14 days'
                                        : chartRange === 'weekly'
                                          ? 'Last 8 weeks'
                                          : 'Last 6 months'}
                                </p>
                            </div>
                            <div className="flex rounded-lg border border-line bg-canvas p-0.5 dark:border-night-line dark:bg-night-900">
                                {(['daily', 'weekly', 'monthly'] as const).map((r) => (
                                    <button
                                        key={r}
                                        type="button"
                                        onClick={() => setChartRange(r)}
                                        className={`relative rounded-md px-3 py-1 font-label text-[11px] uppercase tracking-wider transition-colors ${
                                            chartRange === r
                                                ? 'text-white dark:text-night-950'
                                                : 'text-ink-variant hover:text-ink dark:text-night-variant dark:hover:text-night-ink'
                                        }`}
                                    >
                                        {chartRange === r && (
                                            <motion.span
                                                layoutId="attendanceRangePill"
                                                transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                                                className="absolute inset-0 rounded-md bg-brand dark:bg-night-primary"
                                            />
                                        )}
                                        <span className="relative z-10">
                                            {r === 'daily' ? 'Daily' : r === 'weekly' ? 'Weekly' : 'Monthly'}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="h-52">
                            <ResponsiveContainer width="100%" height="100%">
                                {chartRange === 'daily' ? (
                                    <AreaChart data={activeSeries} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
                                        <defs>
                                            <linearGradient id="attFill" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="0%" stopColor={chartStroke} stopOpacity={0.32} />
                                                <stop offset="100%" stopColor={chartStroke} stopOpacity={0.02} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: tickColor }} tickLine={false} axisLine={false} interval={1} />
                                        <YAxis tick={{ fontSize: 11, fill: tickColor }} tickLine={false} axisLine={false} allowDecimals={false} />
                                        <Tooltip
                                            contentStyle={tooltipStyle}
                                            labelFormatter={(_, payload) => payload?.[0]?.payload?.date ?? ''}
                                        />
                                        <Area type="monotone" dataKey="value" name="Attended" stroke={chartStroke} strokeWidth={2.5} fill="url(#attFill)" />
                                    </AreaChart>
                                ) : (
                                    <BarChart data={activeSeries} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: tickColor }} tickLine={false} axisLine={false} />
                                        <YAxis tick={{ fontSize: 11, fill: tickColor }} tickLine={false} axisLine={false} allowDecimals={false} />
                                        <Tooltip
                                            contentStyle={tooltipStyle}
                                            labelFormatter={(_, payload) => payload?.[0]?.payload?.date ?? ''}
                                            cursor={{ fill: 'rgba(84,57,150,0.08)' }}
                                        />
                                        <Bar
                                            dataKey="value"
                                            name="Attended"
                                            fill={chartRange === 'weekly' ? chartStroke : '#10b981'}
                                            radius={[6, 6, 0, 0]}
                                            maxBarSize={42}
                                        />
                                    </BarChart>
                                )}
                            </ResponsiveContainer>
                        </div>
                    </motion.div>
                </div>

                {/* Roster with search & status filters */}
                <motion.div
                    {...fadeUp}
                    transition={{ duration: 0.32, delay: 0.28 }}
                    className="overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800"
                >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5 dark:border-night-line">
                        <h3 className="font-label text-[11px] uppercase tracking-wider text-ink-variant dark:text-night-variant">
                            Roster — {filteredRoster.length} of {roster.length} members
                        </h3>
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-line bg-canvas p-0.5 dark:border-night-line dark:bg-night-900">
                                {(['all', 'not_marked', 'present', 'late', 'absent', 'excused'] as const).map((st) => (
                                    <button
                                        key={st}
                                        type="button"
                                        onClick={() => setRosterStatus(st)}
                                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition-colors ${
                                            rosterStatus === st
                                                ? 'bg-brand text-white dark:bg-night-primary dark:text-night-950'
                                                : 'text-ink-variant hover:text-ink dark:text-night-variant'
                                        }`}
                                    >
                                        {st.replaceAll('_', ' ')}
                                    </button>
                                ))}
                            </div>
                            <div className="relative">
                                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-outline" />
                                <input
                                    type="search"
                                    value={rosterSearch}
                                    onChange={(e) => setRosterSearch(e.target.value)}
                                    placeholder="Search roster…"
                                    aria-label="Search roster"
                                    className="h-8 w-44 rounded-lg border border-line bg-canvas pl-8 pr-2 text-xs text-ink placeholder:text-outline focus:border-brand focus:outline-none dark:border-night-line dark:bg-night-900 dark:text-night-ink"
                                />
                            </div>
                            <div className="flex items-center gap-1.5">
                                <select
                                    value={bulkStatus}
                                    onChange={(e) => setBulkStatus(e.target.value)}
                                    aria-label="Bulk mark status"
                                    className="h-8 rounded-lg border border-line bg-canvas px-2 text-xs text-ink focus:border-brand focus:outline-none dark:border-night-line dark:bg-night-900 dark:text-night-ink"
                                >
                                    {statuses.map((s) => (
                                        <option key={s} value={s} className="capitalize">
                                            {s}
                                        </option>
                                    ))}
                                </select>
                                <button
                                    type="button"
                                    onClick={bulkMark}
                                    disabled={bulkProcessing || unmarkedIds.length === 0}
                                    className="h-8 rounded-lg bg-brand px-3 text-xs font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50 dark:bg-night-primary dark:text-night-950"
                                >
                                    {bulkProcessing
                                        ? 'Marking…'
                                        : `Mark ${unmarkedIds.length} unmarked`}
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left">
                            <thead>
                                <tr className="border-b border-line bg-surface-low/60 dark:border-night-line dark:bg-night-700/40">
                                    {['Client', 'Membership', 'Status', 'Mark attendance'].map((h) => (
                                        <th
                                            key={h}
                                            scope="col"
                                            className="px-4 py-3 font-label text-[11px] uppercase tracking-wider text-ink-variant dark:text-night-variant"
                                        >
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-line dark:divide-night-line/60">
                                {filteredRoster.length === 0 && (
                                    <tr>
                                        <td colSpan={4} className="px-4 py-10 text-center text-body-md text-ink-variant dark:text-night-variant">
                                            No members match your filter.
                                        </td>
                                    </tr>
                                )}
                                {filteredRoster.map((member) => (
                                    <tr key={member.id} className="transition-colors hover:bg-surface-low/60 dark:hover:bg-night-700/40">
                                        <td className="px-4 py-3">
                                            {canViewMembers ? (
                                                <Link
                                                    href={route('members.show', member.id)}
                                                    className="font-medium text-link hover:underline dark:text-night-link"
                                                >
                                                    {member.name}
                                                </Link>
                                            ) : (
                                                <p className="font-medium text-ink dark:text-night-ink">{member.name}</p>
                                            )}
                                            <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                                {member.member_number} · {member.phone}
                                                {member.time ? ` · ${member.time}` : ''}
                                                {member.source ? ` (${member.source})` : ''}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3">
                                            {member.membership_ok ? (
                                                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/30">
                                                    {member.plan ?? 'Active'}
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-600/20 dark:bg-red-500/10 dark:text-red-400 dark:ring-red-500/30">
                                                    No plan
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${statusBadge[member.attendance] ?? statusBadge.not_marked}`}>
                                                {member.attendance.replaceAll('_', ' ')}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex flex-wrap gap-1.5">
                                                {statuses.map((status) => (
                                                    <button
                                                        key={status}
                                                        type="button"
                                                        onClick={() => handleMarkClick(member, status)}
                                                        className={`rounded-md px-2.5 py-1.5 text-xs font-semibold capitalize transition-all ${
                                                            member.attendance === status
                                                                ? markBtn[status]
                                                                : 'bg-surface-low text-ink-variant hover:bg-line hover:text-ink dark:bg-night-700 dark:text-night-variant dark:hover:bg-night-600 dark:hover:text-night-ink'
                                                        }`}
                                                    >
                                                        {status}
                                                    </button>
                                                ))}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </motion.div>
            </div>

            {/* Attendance Correction Modal (replaces window.prompt) */}
            <Modal show={!!correction} onClose={() => setCorrection(null)} maxWidth="sm">
                {correction && (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            submitMark(correction.member.id, correction.status, correction.reason);
                        }}
                        className="p-6"
                    >
                        <div className="mb-3 flex items-center justify-between">
                            <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                Update attendance mark
                            </h3>
                            <button
                                type="button"
                                onClick={() => setCorrection(null)}
                                aria-label="Close modal"
                                className="rounded-lg p-1 text-ink-variant hover:bg-surface-low dark:hover:bg-night-700"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <p className="text-body-sm text-ink-variant dark:text-night-variant">
                            Change <strong className="text-ink dark:text-night-ink">{correction.member.name}</strong> from{' '}
                            <span className="capitalize">{correction.member.attendance}</span> to{' '}
                            <strong className="capitalize text-brand dark:text-night-primary">
                                {correction.status}
                            </strong>.
                        </p>
                        <label className="mt-4 block text-xs font-semibold uppercase tracking-wider text-ink-variant dark:text-night-variant">
                            Reason for correction (optional)
                            <textarea
                                rows={2}
                                value={correction.reason}
                                onChange={(e) =>
                                    setCorrection({ ...correction, reason: e.target.value })
                                }
                                placeholder="e.g. Member checked in earlier without scanning…"
                                className="mt-1.5 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm font-normal normal-case tracking-normal text-ink focus:border-brand focus:outline-none dark:border-night-line dark:bg-night-900 dark:text-night-ink"
                            />
                        </label>
                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setCorrection(null)}
                                className="rounded-lg border border-line px-4 py-2 text-body-sm font-medium text-ink-variant hover:bg-surface-low dark:border-night-line dark:text-night-variant"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="rounded-lg bg-brand px-4 py-2 text-body-sm font-semibold text-white hover:bg-brand-dark dark:bg-night-primary dark:text-night-950"
                            >
                                Save change
                            </button>
                        </div>
                    </form>
                )}
            </Modal>
        </AuthenticatedLayout>
    );
}
