import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import CheckInPanel from '@/Components/dashboard/CheckInPanel';
import { PageProps } from '@/types';
import { useAppearance } from '@/theme';
import { Head, Link } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import {
    AlertTriangle,
    Clock,
    Flame,
    LogIn,
    Search,
    UserCheck,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';

interface RecentCheckIn {
    id: number;
    member_id: number;
    member_name: string;
    member_number: string;
    member_status: string;
    avatar_path?: string | null;
    status: string;
    source: string;
    session: string;
    time?: string | null;
}

type CheckInDeskProps = PageProps<{
    today: string;
    summary: {
        checked_in: number;
        present: number;
        late: number;
        absent: number;
        excused: number;
    };
    expected: number;
    peakHour: string | null;
    sources: { source: string; count: number }[];
    hourly: { hour: string; count: number }[];
    recent: RecentCheckIn[];
    canViewMembers: boolean;
}>;

const statusStyles: Record<string, string> = {
    present: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/30',
    late: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-500/30',
    absent: 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-500/10 dark:text-red-400 dark:ring-red-500/30',
    excused: 'bg-blue-50 text-blue-700 ring-blue-600/20 dark:bg-blue-500/10 dark:text-blue-400 dark:ring-blue-500/30',
};

const sourceLabel: Record<string, string> = {
    qr: 'QR scan',
    barcode: 'Barcode',
    nfc: 'NFC',
    device: 'Device',
    fingerprint: 'Fingerprint',
    manual: 'Manual ID',
    app: 'Mobile app',
    trainer: 'Trainer roster',
};

const fadeUp = {
    initial: { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
};

const initials = (name: string) =>
    name
        .split(' ')
        .map((p) => p[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

function DeskStat({
    icon: Icon,
    label,
    value,
    sub,
    tone = 'brand',
    delay = 0,
}: {
    icon: typeof Users;
    label: string;
    value: number | string;
    sub?: string;
    tone?: 'brand' | 'green' | 'amber' | 'red' | 'blue';
    delay?: number;
}) {
    const tones: Record<string, string> = {
        brand: 'bg-brand/10 text-brand dark:bg-night-primary/15 dark:text-night-primary',
        green: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
        amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
        red: 'bg-red-500/10 text-red-600 dark:text-red-400',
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
                {sub && (
                    <p className="truncate text-body-sm text-ink-variant dark:text-night-variant">
                        {sub}
                    </p>
                )}
            </div>
        </motion.div>
    );
}

export default function CheckInDesk({
    today,
    summary,
    expected,
    peakHour,
    sources,
    hourly,
    recent,
    canViewMembers,
    gym,
}: CheckInDeskProps) {
    const { dark } = useAppearance();
    const [feedQuery, setFeedQuery] = useState('');
    const currency = gym?.currency ?? 'MWK';

    const todayLabel = new Date(today + 'T00:00:00').toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });

    const attendanceRate =
        expected > 0 ? Math.round((summary.checked_in / expected) * 100) : 0;

    const filteredRecent = useMemo(() => {
        const q = feedQuery.trim().toLowerCase();
        if (!q) return recent;
        return recent.filter(
            (r) =>
                r.member_name.toLowerCase().includes(q) ||
                r.member_number.toLowerCase().includes(q) ||
                r.source.toLowerCase().includes(q),
        );
    }, [recent, feedQuery]);

    const gridStroke = dark ? '#273648' : '#E5E8EC';
    const tickColor = dark ? '#B8C8DE' : '#67707E';
    const emptyBar = dark ? '#273648' : '#E5E8EC';
    const activeBar = dark ? '#D0BCFF' : '#543996';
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
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="font-headline text-headline-sm font-semibold uppercase tracking-wide text-ink dark:text-night-ink">
                            Check-in Desk
                        </h2>
                        <p className="mt-0.5 text-body-sm text-ink-variant dark:text-night-variant">
                            {todayLabel} · Front-desk member access
                        </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                        Live desk
                    </span>
                </div>
            }
        >
            <Head title="Check-in Desk" />

            <div className="space-y-6 px-4 pb-10 sm:px-8">
                <motion.div {...fadeUp} transition={{ duration: 0.32 }}>
                    <CheckInPanel
                        currency={currency}
                        reloadProps={['summary', 'expected', 'peakHour', 'sources', 'hourly', 'recent']}
                    />
                </motion.div>

                {/* Today's KPI stats */}
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    <DeskStat
                        icon={UserCheck}
                        label="Checked in"
                        value={summary.checked_in}
                        sub={`of ~${expected} expected · ${attendanceRate}%`}
                        tone="green"
                        delay={0.05}
                    />
                    <DeskStat
                        icon={Users}
                        label="Present"
                        value={summary.present}
                        sub={`${summary.late} arrived late`}
                        tone="brand"
                        delay={0.1}
                    />
                    <DeskStat
                        icon={Flame}
                        label="Peak hour"
                        value={peakHour ?? '—'}
                        sub="Busiest arrival window"
                        tone="amber"
                        delay={0.15}
                    />
                    <DeskStat
                        icon={AlertTriangle}
                        label="Absent / Excused"
                        value={summary.absent + summary.excused}
                        sub={`${summary.absent} absent · ${summary.excused} excused`}
                        tone="red"
                        delay={0.2}
                    />
                </div>

                {/* Check-in method breakdown pills */}
                {sources.length > 0 && (
                    <motion.div
                        {...fadeUp}
                        transition={{ duration: 0.3, delay: 0.22 }}
                        className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white px-4 py-3 text-body-sm shadow-sm dark:border-night-line dark:bg-night-800"
                    >
                        <span className="mr-1 font-label text-[11px] uppercase tracking-wider text-ink-variant dark:text-night-variant">
                            Check-in methods
                        </span>
                        {sources.map((s) => (
                            <span
                                key={s.source}
                                className="inline-flex items-center gap-1.5 rounded-full bg-surface-low px-2.5 py-0.5 text-xs font-medium text-ink dark:bg-night-700 dark:text-night-ink"
                            >
                                <Clock className="h-3 w-3 text-brand dark:text-night-primary" />
                                {sourceLabel[s.source] ?? s.source}:{' '}
                                <strong className="tabular-nums">{s.count}</strong>
                            </span>
                        ))}
                    </motion.div>
                )}

                <div className="grid gap-4 lg:grid-cols-5">
                    {/* Hourly chart */}
                    <motion.div
                        {...fadeUp}
                        transition={{ duration: 0.32, delay: 0.25 }}
                        className="rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800 lg:col-span-2"
                    >
                        <h3 className="font-label text-[11px] uppercase tracking-wider text-ink-variant dark:text-night-variant">
                            Check-ins by hour
                        </h3>
                        <p className="mb-4 text-body-sm text-ink-variant dark:text-night-variant">
                            Today, 05:00 – 22:00
                        </p>
                        <div className="h-60">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={hourly} margin={{ top: 4, right: 6, left: -24, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                                    <XAxis
                                        dataKey="hour"
                                        tick={{ fontSize: 10, fill: tickColor }}
                                        tickLine={false}
                                        axisLine={false}
                                        interval={2}
                                    />
                                    <YAxis
                                        tick={{ fontSize: 10, fill: tickColor }}
                                        tickLine={false}
                                        axisLine={false}
                                        allowDecimals={false}
                                    />
                                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(84,57,150,0.08)' }} />
                                    <Bar dataKey="count" name="Check-ins" radius={[5, 5, 0, 0]} maxBarSize={18}>
                                        {hourly.map((entry, i) => (
                                            <Cell
                                                key={i}
                                                fill={
                                                    entry.count === 0
                                                        ? emptyBar
                                                        : entry.hour === peakHour
                                                          ? '#10b981'
                                                          : activeBar
                                                }
                                            />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </motion.div>

                    {/* Recent check-ins feed */}
                    <motion.div
                        {...fadeUp}
                        transition={{ duration: 0.32, delay: 0.3 }}
                        className="flex flex-col overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800 lg:col-span-3"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5 dark:border-night-line">
                            <div className="flex items-center gap-2">
                                <LogIn className="h-4 w-4 text-brand dark:text-night-primary" />
                                <h3 className="font-label text-[11px] uppercase tracking-wider text-ink-variant dark:text-night-variant">
                                    Live check-ins today ({recent.length})
                                </h3>
                            </div>
                            <div className="relative">
                                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-outline" />
                                <input
                                    type="search"
                                    value={feedQuery}
                                    onChange={(e) => setFeedQuery(e.target.value)}
                                    placeholder="Filter feed…"
                                    aria-label="Filter recent check-ins"
                                    className="h-8 w-44 rounded-lg border border-line bg-canvas pl-8 pr-2 text-xs text-ink placeholder:text-outline focus:border-brand focus:outline-none dark:border-night-line dark:bg-night-900 dark:text-night-ink"
                                />
                            </div>
                        </div>

                        {filteredRecent.length === 0 ? (
                            <p className="px-5 py-12 text-center text-body-md text-ink-variant dark:text-night-variant">
                                {recent.length === 0
                                    ? 'No check-ins recorded yet today.'
                                    : 'No check-ins match your filter.'}
                            </p>
                        ) : (
                            <ul className="max-h-72 divide-y divide-line overflow-y-auto dark:divide-night-line/60">
                                <AnimatePresence initial={false}>
                                    {filteredRecent.map((entry) => (
                                        <motion.li
                                            key={entry.id}
                                            layout
                                            initial={{ opacity: 0, x: -8 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            exit={{ opacity: 0, x: 8 }}
                                            transition={{ duration: 0.2 }}
                                            className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-surface-low/50 dark:hover:bg-night-700/30"
                                        >
                                            <span className="w-11 shrink-0 font-mono text-xs font-medium tabular-nums text-ink-variant dark:text-night-variant">
                                                {entry.time ?? '—'}
                                            </span>
                                            {entry.avatar_path ? (
                                                <img
                                                    src={`/storage/${entry.avatar_path}`}
                                                    alt=""
                                                    className="h-8 w-8 shrink-0 rounded-full object-cover"
                                                />
                                            ) : (
                                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/10 text-[11px] font-semibold text-brand dark:bg-night-primary/15 dark:text-night-primary">
                                                    {initials(entry.member_name)}
                                                </span>
                                            )}
                                            <div className="min-w-0 flex-1">
                                                {canViewMembers ? (
                                                    <Link
                                                        href={route('members.show', entry.member_id)}
                                                        className="block truncate font-medium text-link hover:underline dark:text-night-link"
                                                    >
                                                        {entry.member_name}
                                                    </Link>
                                                ) : (
                                                    <p className="truncate font-medium text-ink dark:text-night-ink">
                                                        {entry.member_name}
                                                    </p>
                                                )}
                                                <p className="truncate text-body-sm text-ink-variant dark:text-night-variant">
                                                    {entry.member_number} · {sourceLabel[entry.source] ?? entry.source}
                                                </p>
                                            </div>
                                            <span
                                                className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${
                                                    statusStyles[entry.status] ?? statusStyles.present
                                                }`}
                                            >
                                                {entry.status}
                                            </span>
                                        </motion.li>
                                    ))}
                                </AnimatePresence>
                            </ul>
                        )}
                    </motion.div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
