import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Pagination from '@/Components/Pagination';
import { PageProps } from '@/types';
import { Head, router } from '@inertiajs/react';
import { motion } from 'framer-motion';
import {
    Activity,
    CalendarDays,
    ChevronDown,
    Clock,
    Search,
    Users,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { useAppearance } from '@/theme';

interface LogEntry {
    id: number;
    action: string;
    action_label: string;
    entity_type?: string | null;
    entity_id?: number | null;
    user: string;
    user_role?: string | null;
    reason?: string | null;
    ip?: string | null;
    changes: { field: string; from: string; to: string }[];
    created_at: string;
    created_label: string;
}

interface Paginated<T> {
    data: T[];
    links: { url: string | null; label: string; active: boolean }[];
    from: number;
    to: number;
    total: number;
}

type LogsProps = PageProps<{
    logs: Paginated<LogEntry>;
    stats: { total: number; today: number; this_week: number; unique_actors: number };
    series: { label: string; value: number }[];
    topActions: Record<string, number>;
    entityTypes: Record<string, number>;
    actionGroups: Record<string, number>;
    actors: { id: number; name: string }[];
    entityTypeOptions: string[];
    filters: { q?: string; user_id?: string; action?: string; entity?: string; from?: string; to?: string };
}>;

const actionColors: Record<string, string> = {
    created: '#65a30d',
    updated: '#0284c7',
    deleted: '#dc2626',
    invited: '#7c3aed',
    sent: '#0891b2',
    checked: '#d97706',
    paid: '#059669',
    login: '#4f46e5',
};

const colorFor = (action: string) => {
    const key = Object.keys(actionColors).find((k) => action.includes(k));
    return key ? actionColors[key] : '#64748b';
};

function StatCard({
    icon: Icon,
    label,
    value,
    sub,
    delay = 0,
}: {
    icon: typeof Activity;
    label: string;
    value: number | string;
    sub?: string;
    delay?: number;
}) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay }}
            className="flex items-center gap-4 rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800"
        >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand dark:bg-night-primary/15 dark:text-night-primary">
                <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
                <p className="font-label text-[11px] uppercase tracking-wider text-ink-variant dark:text-night-variant">
                    {label}
                </p>
                <p className="font-headline text-headline-md font-bold tabular-nums text-ink dark:text-night-ink">
                    {value}
                </p>
                {sub && <p className="truncate text-body-sm text-ink-variant dark:text-night-variant">{sub}</p>}
            </div>
        </motion.div>
    );
}

export default function LogsIndex({
    logs,
    stats,
    series,
    topActions,
    entityTypes,
    actionGroups,
    actors,
    entityTypeOptions,
    filters,
}: LogsProps) {
    const { dark } = useAppearance();
    const [expanded, setExpanded] = useState<number | null>(null);
    const [q, setQ] = useState(filters.q ?? '');
    const [userId, setUserId] = useState(filters.user_id ?? '');
    const [actionFilter, setActionFilter] = useState(filters.action ?? '');
    const [entityFilter, setEntityFilter] = useState(filters.entity ?? '');
    const [fromDate, setFromDate] = useState(filters.from ?? '');
    const [toDate, setToDate] = useState(filters.to ?? '');

    const applyFilters = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        router.get(
            route('logs.index'),
            {
                q: q.trim() || undefined,
                user_id: userId || undefined,
                action: actionFilter || undefined,
                entity: entityFilter || undefined,
                from: fromDate || undefined,
                to: toDate || undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const clearFilters = () => {
        setQ('');
        setUserId('');
        setActionFilter('');
        setEntityFilter('');
        setFromDate('');
        setToDate('');
        router.get(route('logs.index'), {}, { preserveState: true, replace: true });
    };

    const gridStroke = dark ? '#273648' : '#E5E8EC';
    const tickColor = dark ? '#B8C8DE' : '#67707E';
    const tooltipStyle = {
        borderRadius: 10,
        border: `1px solid ${dark ? '#39485A' : '#E5E8EC'}`,
        background: dark ? '#1C2B3C' : '#FFFFFF',
        color: dark ? '#EAF1FF' : '#2B313B',
        fontSize: 12,
    };

    const topActionsData = Object.entries(topActions).map(([action, count]) => ({
        action: action.replace('.', ' · '),
        count,
        fill: colorFor(action),
    }));

    return (
        <AuthenticatedLayout
            header={
                <div>
                    <h2 className="font-headline text-headline-sm font-semibold uppercase tracking-wide text-ink dark:text-night-ink">
                        Activity Logs
                    </h2>
                    <p className="mt-0.5 text-body-sm text-ink-variant dark:text-night-variant">
                        Audit trail — every action recorded across the system
                    </p>
                </div>
            }
        >
            <Head title="Activity Logs" />

            <div className="space-y-6 px-4 pb-10 sm:px-8">
                {/* Stats */}
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    <StatCard icon={Activity} label="Total events" value={stats.total.toLocaleString()} sub="All recorded actions" delay={0} />
                    <StatCard icon={Clock} label="Today" value={stats.today} sub="Events recorded today" delay={0.05} />
                    <StatCard icon={CalendarDays} label="This week" value={stats.this_week} delay={0.1} />
                    <StatCard icon={Users} label="Active actors" value={stats.unique_actors} sub="Unique users · last 30 days" delay={0.15} />
                </div>

                {/* Charts */}
                <div className="grid gap-4 lg:grid-cols-5">
                    <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800 lg:col-span-3"
                    >
                        <h3 className="mb-1 font-headline text-title-md text-ink dark:text-night-ink">
                            Activity — last 14 days
                        </h3>
                        <p className="mb-4 text-body-sm text-ink-variant dark:text-night-variant">
                            Events per day across all users
                        </p>
                        <div className="h-56">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={series} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="logFill" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#65a30d" stopOpacity={0.35} />
                                            <stop offset="100%" stopColor="#65a30d" stopOpacity={0.02} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: tickColor }} tickLine={false} axisLine={false} interval={1} />
                                    <YAxis tick={{ fontSize: 10, fill: tickColor }} tickLine={false} axisLine={false} allowDecimals={false} />
                                    <Tooltip contentStyle={tooltipStyle} />
                                    <Area type="monotone" dataKey="value" name="Events" stroke="#65a30d" strokeWidth={2} fill="url(#logFill)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.25 }}
                        className="rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800 lg:col-span-2"
                    >
                        <h3 className="mb-4 font-headline text-title-md text-ink dark:text-night-ink">
                            Top actions
                        </h3>
                        {topActionsData.length === 0 ? (
                            <p className="py-8 text-center text-body-sm text-ink-variant dark:text-night-variant">No activity yet.</p>
                        ) : (
                            <div className="h-56">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={topActionsData} layout="vertical" margin={{ top: 0, right: 12, left: 8, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                                        <XAxis type="number" tick={{ fontSize: 10, fill: tickColor }} tickLine={false} axisLine={false} allowDecimals={false} />
                                        <YAxis type="category" dataKey="action" width={110} tick={{ fontSize: 10, fill: tickColor }} tickLine={false} axisLine={false} />
                                        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(107,114,128,0.08)' }} />
                                        <Bar dataKey="count" name="Events" radius={[0, 6, 6, 0]} barSize={14}>
                                            {topActionsData.map((entry, i) => (
                                                <Cell key={i} fill={entry.fill} />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                        <div className="mt-3 border-t border-line pt-3 dark:border-night-line">
                            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-variant dark:text-night-variant">
                                By entity
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                                {Object.entries(entityTypes).slice(0, 8).map(([type, count]) => (
                                    <span key={type} className="rounded-full bg-surface-low px-2.5 py-1 text-xs text-ink-variant dark:bg-night-700 dark:text-night-variant">
                                        {type} · <span className="font-semibold text-ink dark:text-night-ink">{count}</span>
                                    </span>
                                ))}
                            </div>
                        </div>
                    </motion.div>
                </div>

                {/* Filters */}
                <motion.form
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    onSubmit={applyFilters}
                    className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white p-3 shadow-sm dark:border-night-line dark:bg-night-800"
                >
                    <div className="relative min-w-52 flex-1">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-variant" />
                        <input
                            name="q"
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="Search action, user, entity…"
                            className="w-full rounded-lg border border-line bg-canvas py-2 pl-9 pr-3 text-body-sm text-ink focus:border-brand focus:outline-none dark:border-night-line dark:bg-night-900 dark:text-night-ink"
                        />
                    </div>
                    <select value={userId} onChange={(e) => setUserId(e.target.value)} className="rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm text-ink dark:border-night-line dark:bg-night-900 dark:text-night-ink">
                        <option value="">All users</option>
                        {actors.map((a) => (
                            <option key={a.id} value={a.id}>{a.name}</option>
                        ))}
                    </select>
                    <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} className="rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm text-ink dark:border-night-line dark:bg-night-900 dark:text-night-ink">
                        <option value="">All action groups</option>
                        {Object.keys(actionGroups).map((g) => (
                            <option key={g} value={g}>{g}</option>
                        ))}
                    </select>
                    <select value={entityFilter} onChange={(e) => setEntityFilter(e.target.value)} className="rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm text-ink dark:border-night-line dark:bg-night-900 dark:text-night-ink">
                        <option value="">All entities</option>
                        {entityTypeOptions.map((t) => (
                            <option key={t} value={t}>{t}</option>
                        ))}
                    </select>
                    <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm text-ink dark:border-night-line dark:bg-night-900 dark:text-night-ink" />
                    <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm text-ink dark:border-night-line dark:bg-night-900 dark:text-night-ink" />
                    <button type="submit" className="rounded-lg bg-brand px-4 py-2 text-body-sm font-semibold text-white dark:bg-night-primary dark:text-night-950">
                        Filter
                    </button>
                    {(q || userId || actionFilter || entityFilter || fromDate || toDate) && (
                        <button type="button" onClick={clearFilters} className="rounded-lg border border-line px-3 py-2 text-body-sm font-medium text-ink-variant hover:bg-surface-low dark:border-night-line dark:text-night-variant dark:hover:bg-night-700">
                            Clear
                        </button>
                    )}
                </motion.form>

                {/* Log table */}
                <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.35 }}
                    className="overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800"
                >
                    <div className="border-b border-line px-4 py-3 text-body-sm text-ink-variant dark:border-night-line dark:text-night-variant">
                        Showing {logs.from ?? 0}–{logs.to ?? 0} of {logs.total.toLocaleString()} events
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-body-sm">
                            <thead>
                                <tr className="border-b border-line bg-canvas text-left font-label text-[11px] uppercase tracking-wider text-ink-variant dark:border-night-line dark:bg-night-900 dark:text-night-variant">
                                    <th className="px-4 py-3">When</th>
                                    <th className="px-4 py-3">User</th>
                                    <th className="px-4 py-3">Action</th>
                                    <th className="px-4 py-3">Entity</th>
                                    <th className="px-4 py-3">Details</th>
                                    <th className="px-4 py-3 text-right">IP</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-line dark:divide-night-line">
                                {logs.data.length === 0 && (
                                    <tr>
                                        <td colSpan={6} className="px-4 py-10 text-center text-ink-variant dark:text-night-variant">
                                            No activity matches these filters.
                                        </td>
                                    </tr>
                                )}
                                {logs.data.map((log) => (
                                    <tr key={log.id} className="align-top transition-colors hover:bg-surface-low/60 dark:hover:bg-night-700/40">
                                        <td className="whitespace-nowrap px-4 py-3">
                                            <p className="text-ink dark:text-night-ink">{log.created_at}</p>
                                            <p className="text-xs text-ink-variant dark:text-night-variant">{log.created_label}</p>
                                        </td>
                                        <td className="px-4 py-3">
                                            <p className="font-medium text-ink dark:text-night-ink">{log.user}</p>
                                            {log.user_role && (
                                                <p className="text-xs capitalize text-ink-variant dark:text-night-variant">{log.user_role}</p>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span
                                                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1"
                                                style={{
                                                    color: colorFor(log.action),
                                                    backgroundColor: `${colorFor(log.action)}14`,
                                                    boxShadow: `inset 0 0 0 1px ${colorFor(log.action)}33`,
                                                }}
                                            >
                                                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: colorFor(log.action) }} />
                                                {log.action_label}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-ink-variant dark:text-night-variant">
                                            {log.entity_type ? (
                                                <span>
                                                    {log.entity_type}
                                                    {log.entity_id ? ` #${log.entity_id}` : ''}
                                                </span>
                                            ) : (
                                                '—'
                                            )}
                                        </td>
                                        <td className="max-w-72 px-4 py-3">
                                            {log.changes.length > 0 ? (
                                                <button
                                                    onClick={() => setExpanded(expanded === log.id ? null : log.id)}
                                                    className="inline-flex items-center gap-1 text-left text-xs font-medium text-brand hover:underline dark:text-night-primary"
                                                >
                                                    {log.changes.length} field{log.changes.length === 1 ? '' : 's'} changed
                                                    <ChevronDown className={`h-3.5 w-3.5 transition-transform ${expanded === log.id ? 'rotate-180' : ''}`} />
                                                </button>
                                            ) : log.reason ? (
                                                <span className="text-xs text-ink-variant dark:text-night-variant">{log.reason}</span>
                                            ) : (
                                                <span className="text-xs text-ink-variant/60 dark:text-night-variant/60">—</span>
                                            )}
                                            {expanded === log.id && (
                                                <ul className="mt-2 space-y-1 rounded-lg bg-canvas p-2.5 text-xs dark:bg-night-900">
                                                    {log.changes.map((c, i) => (
                                                        <li key={i} className="text-ink-variant dark:text-night-variant">
                                                            <span className="font-semibold text-ink dark:text-night-ink">{c.field}:</span>{' '}
                                                            <span className="line-through opacity-60">{c.from || '∅'}</span>
                                                            {' → '}
                                                            <span className="font-medium text-ink dark:text-night-ink">{c.to || '∅'}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </td>
                                        <td className="whitespace-nowrap px-4 py-3 text-right text-xs text-ink-variant dark:text-night-variant">
                                            {log.ip ?? '—'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="border-t border-line px-4 py-3 dark:border-night-line">
                        <Pagination links={logs.links} />
                    </div>
                </motion.div>
            </div>
        </AuthenticatedLayout>
    );
}

