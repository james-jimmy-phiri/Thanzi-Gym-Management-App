import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Avatar } from '@/Components/Avatar';
import Pagination from '@/Components/Pagination';
import { PageProps } from '@/types';
import { useAppearance } from '@/theme';
import { Head, Link, router } from '@inertiajs/react';
import { FormEvent, useEffect, useState } from 'react';
import {
    AlertTriangle,
    CalendarX,
    CheckCircle2,
    Clock,
    CreditCard,
    Eye,
    Receipt,
    Search,
} from 'lucide-react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';

interface Subscription {
    id: number;
    agreed_rate: string;
    frequency: string;
    starts_on?: string | null;
    ends_on?: string | null;
    status: string;
    member?: {
        id: number;
        member_number: string;
        first_name: string;
        last_name: string;
        phone: string;
        status: string;
        avatar_path?: string | null;
        avatar_url?: string | null;
    } | null;
    rate_plan?: { id: number; name: string } | null;
}

type SubscriptionsProps = PageProps<{
    subscriptions: {
        data: Subscription[];
        links?: { url: string | null; label: string; active: boolean }[];
    };
    filters: { q: string; group: string; plan: number | null };
    counts: Record<string, number>;
    stats: {
        active: number;
        expiring_30: number;
        expired: number;
        ended: number;
        monthly_value: number;
        estimated_mrr: number;
    };
    charts: {
        byStatus: { name: string; value: number; color: string }[];
        byPlan: { name: string; value: number }[];
        renewalsForecast: { label: string; value: number }[];
    };
    plans: { id: number; name: string }[];
    canBill: boolean;
}>;

const groups = [
    { value: 'active', label: 'Active' },
    { value: 'expiring', label: 'Expiring ≤30d' },
    { value: 'expired', label: 'Lapsed' },
    { value: 'ended', label: 'Ended' },
    { value: 'all', label: 'All' },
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

const daysLeft = (endsOn?: string | null) => {
    if (!endsOn) return null;
    const end = new Date(endsOn);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);
    return Math.round((end.getTime() - today.getTime()) / 86400000);
};

const inputCls =
    'h-10 w-full rounded-lg border border-line bg-white px-3 text-body-sm text-ink placeholder:text-ink-variant focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 dark:border-night-line dark:bg-night-800 dark:text-night-ink dark:placeholder:text-night-variant dark:focus:border-night-primary';

const btnSecondary =
    'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-line bg-white px-4 font-label text-label-md uppercase tracking-wider text-ink-variant transition-colors hover:bg-surface-low hover:text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 dark:border-night-line dark:bg-night-800 dark:text-night-variant dark:hover:bg-night-700 dark:hover:text-night-ink';

function StatCard({
    icon: Icon,
    label,
    value,
    hint,
    tone = 'brand',
}: {
    icon: typeof CreditCard;
    label: string;
    value: number | string;
    hint?: string;
    tone?: 'brand' | 'green' | 'amber' | 'red' | 'blue';
}) {
    const tones: Record<string, string> = {
        brand: 'bg-brand/10 text-brand dark:bg-night-primary/15 dark:text-night-primary',
        green: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
        amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
        red: 'bg-red-500/10 text-red-600 dark:text-red-400',
        blue: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    };
    return (
        <div className="flex items-center gap-3.5 rounded-xl border border-line bg-white p-4 shadow-sm dark:border-night-line dark:bg-night-800">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>
                <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
                <p className="font-label text-[11px] uppercase tracking-wider text-ink-variant dark:text-night-variant">
                    {label}
                </p>
                <p className="truncate font-headline text-headline-md font-bold tabular-nums text-ink dark:text-night-ink">
                    {value}
                </p>
                {hint && (
                    <p className="truncate text-[11px] text-ink-variant dark:text-night-variant">
                        {hint}
                    </p>
                )}
            </div>
        </div>
    );
}

export default function SubscriptionsIndex({
    subscriptions,
    filters,
    counts,
    stats,
    charts,
    plans,
    canBill,
    gym,
}: SubscriptionsProps) {
    const { dark } = useAppearance();
    const currency = gym?.currency ?? 'MWK';
    const [search, setSearch] = useState(filters.q ?? '');
    const [planId, setPlanId] = useState(filters.plan ? String(filters.plan) : '');

    useEffect(() => {
        setSearch(filters.q ?? '');
        setPlanId(filters.plan ? String(filters.plan) : '');
    }, [filters.q, filters.plan]);

    const visit = (next: { q?: string; group?: string; plan?: string }) => {
        router.get(
            route('subscriptions.index'),
            {
                q: next.q || undefined,
                group: next.group ?? filters.group,
                plan: next.plan || undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const applyFilters = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        visit({ q: search.trim(), plan: planId });
    };

    const clearFilters = () => {
        setSearch('');
        setPlanId('');
        visit({ q: '', plan: '' });
    };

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
                <div>
                    <h2 className="font-headline text-headline-sm font-semibold uppercase tracking-wide text-ink dark:text-night-ink">
                        Subscriptions
                    </h2>
                    <p className="mt-0.5 text-body-sm text-ink-variant dark:text-night-variant">
                        Subscribed members only — {stats.active} currently active
                    </p>
                </div>
            }
        >
            <Head title="Subscriptions" />

            <div className="space-y-6 px-4 pb-10 sm:px-8">
                {/* 1. Filter row */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white p-3 shadow-sm dark:border-night-line dark:bg-night-800">
                    <form onSubmit={applyFilters} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-variant dark:text-night-variant" />
                            <input
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search member name or number…"
                                aria-label="Search subscriptions"
                                className={`${inputCls} pl-9`}
                            />
                        </div>
                        <select
                            value={planId}
                            onChange={(e) => {
                                const next = e.target.value;
                                setPlanId(next);
                                visit({ q: search.trim(), plan: next });
                            }}
                            aria-label="Filter by plan"
                            className={`${inputCls} w-auto`}
                        >
                            <option value="">All plans</option>
                            {plans.map((plan) => (
                                <option key={plan.id} value={plan.id}>
                                    {plan.name}
                                </option>
                            ))}
                        </select>
                        <button type="submit" className={btnSecondary}>
                            Search
                        </button>
                        {(filters.q || filters.plan) && (
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="px-2 text-body-sm font-medium text-ink-variant hover:text-ink dark:text-night-variant dark:hover:text-night-ink"
                            >
                                Clear
                            </button>
                        )}
                    </form>

                    <div className="flex flex-wrap items-center gap-1 rounded-lg border border-line bg-canvas p-1 dark:border-night-line dark:bg-night-900">
                        {groups.map((group) => {
                            const active = filters.group === group.value;
                            const count = counts[group.value] ?? 0;
                            return (
                                <button
                                    key={group.value}
                                    type="button"
                                    onClick={() => visit({ q: search.trim(), group: group.value, plan: planId })}
                                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-label text-[11px] uppercase tracking-wider transition-colors ${
                                        active
                                            ? 'bg-brand text-white shadow-sm dark:bg-night-primary dark:text-night-950'
                                            : 'text-ink-variant hover:text-ink dark:text-night-variant dark:hover:text-night-ink'
                                    }`}
                                >
                                    {group.label}
                                    <span
                                        className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none tabular-nums ${
                                            active
                                                ? 'bg-white/20 text-white dark:bg-night-950/20 dark:text-night-950'
                                                : 'bg-surface-low text-ink-variant dark:bg-night-700 dark:text-night-variant'
                                        }`}
                                    >
                                        {count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* 2. Stat cards */}
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                    <StatCard icon={CreditCard} label="Active" value={stats.active} tone="green" />
                    <StatCard
                        icon={Clock}
                        label="Expiring ≤30d"
                        value={stats.expiring_30}
                        tone={stats.expiring_30 > 0 ? 'amber' : 'brand'}
                    />
                    <StatCard
                        icon={AlertTriangle}
                        label="Lapsed"
                        value={stats.expired}
                        tone={stats.expired > 0 ? 'red' : 'brand'}
                    />
                    <StatCard icon={CalendarX} label="Ended" value={stats.ended} tone="blue" />
                    <StatCard
                        icon={CheckCircle2}
                        label="Est. MRR"
                        value={`${currency} ${Math.round(stats.estimated_mrr).toLocaleString()}`}
                        hint={`Monthly plans: ${currency} ${stats.monthly_value.toLocaleString()}`}
                        tone="brand"
                    />
                </div>

                {/* 3. Subscriptions table */}
                <div className="overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800">
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left">
                            <thead>
                                <tr className="border-b border-line bg-surface-low/60 dark:border-night-line dark:bg-night-700/40">
                                    {['Member', 'Plan', 'Rate', 'Frequency', 'Starts', 'Ends', 'Days left', 'Status', 'Actions'].map((h, i) => (
                                        <th
                                            key={h}
                                            scope="col"
                                            className={`px-4 py-3 font-label text-[11px] uppercase tracking-wider text-ink-variant dark:text-night-variant ${i === 8 ? 'text-right' : ''}`}
                                        >
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-line dark:divide-night-line/60">
                                {subscriptions.data.length === 0 && (
                                    <tr>
                                        <td colSpan={9} className="px-4 py-12 text-center text-body-md text-ink-variant dark:text-night-variant">
                                            No subscriptions match your current filters.
                                        </td>
                                    </tr>
                                )}
                                {subscriptions.data.map((sub) => {
                                    const left = daysLeft(sub.ends_on);
                                    const lapsed = sub.status === 'active' && left !== null && left < 0;
                                    return (
                                        <tr
                                            key={sub.id}
                                            className="transition-colors hover:bg-surface-low/60 dark:hover:bg-night-700/40"
                                        >
                                            <td className="px-4 py-3">
                                                {sub.member ? (
                                                    <div className="flex items-center gap-3">
                                                        <Avatar
                                                            src={
                                                                sub.member.avatar_url ??
                                                                (sub.member.avatar_path ? `/storage/${sub.member.avatar_path}` : null)
                                                            }
                                                            name={`${sub.member.first_name} ${sub.member.last_name}`}
                                                            size="sm"
                                                        />
                                                        <div className="min-w-0">
                                                            <Link
                                                                href={route('members.show', sub.member.id)}
                                                                className="font-medium text-link hover:underline dark:text-night-link"
                                                            >
                                                                {sub.member.first_name} {sub.member.last_name}
                                                            </Link>
                                                            <p className="font-mono text-mono-sm tabular-nums text-ink-variant dark:text-night-variant">
                                                                {sub.member.member_number}
                                                            </p>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <span className="text-body-md text-ink-variant dark:text-night-variant">—</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-body-md text-ink dark:text-night-ink">
                                                {sub.rate_plan?.name ?? '—'}
                                            </td>
                                            <td className="px-4 py-3 font-mono text-mono-sm tabular-nums text-ink dark:text-night-ink">
                                                {currency} {Number(sub.agreed_rate).toLocaleString()}
                                            </td>
                                            <td className="px-4 py-3 text-body-md capitalize text-ink dark:text-night-ink">
                                                {sub.frequency}
                                            </td>
                                            <td className="px-4 py-3 font-mono text-mono-sm tabular-nums text-ink dark:text-night-ink">
                                                {fmtDate(sub.starts_on)}
                                            </td>
                                            <td className="px-4 py-3 font-mono text-mono-sm tabular-nums text-ink dark:text-night-ink">
                                                {fmtDate(sub.ends_on)}
                                            </td>
                                            <td className="px-4 py-3">
                                                {left === null ? (
                                                    <span className="text-body-sm text-ink-variant dark:text-night-variant">
                                                        Open-ended
                                                    </span>
                                                ) : (
                                                    <span
                                                        className={`text-body-sm font-semibold tabular-nums ${
                                                            lapsed
                                                                ? 'text-red-600 dark:text-red-400'
                                                                : left <= 14
                                                                  ? 'text-amber-600 dark:text-amber-400'
                                                                  : 'text-ink dark:text-night-ink'
                                                        }`}
                                                    >
                                                        {lapsed ? `${Math.abs(left)}d overdue` : left === 0 ? 'Today' : `${left}d`}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${
                                                        lapsed
                                                            ? 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-500/10 dark:text-red-400 dark:ring-red-500/30'
                                                            : sub.status === 'active'
                                                              ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/30'
                                                              : 'bg-gray-50 text-gray-600 ring-gray-500/20 dark:bg-gray-500/10 dark:text-gray-400 dark:ring-gray-500/30'
                                                    }`}
                                                >
                                                    {lapsed ? 'lapsed' : sub.status}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                {sub.member && (
                                                    <div className="flex items-center justify-end gap-1">
                                                        <Link
                                                            href={route('members.show', sub.member.id)}
                                                            title="View member"
                                                            className="rounded-lg p-2 text-ink-variant transition-colors hover:bg-surface-low hover:text-brand dark:text-night-variant dark:hover:bg-night-600 dark:hover:text-night-primary"
                                                        >
                                                            <Eye className="h-4 w-4" />
                                                        </Link>
                                                        {canBill && (
                                                            <Link
                                                                href={route('invoices.create', { member_id: sub.member.id })}
                                                                title="Create renewal invoice"
                                                                className="rounded-lg p-2 text-ink-variant transition-colors hover:bg-surface-low hover:text-emerald-600 dark:text-night-variant dark:hover:bg-emerald-500/10 dark:hover:text-emerald-400"
                                                            >
                                                                <Receipt className="h-4 w-4" />
                                                            </Link>
                                                        )}
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    <div className="border-t border-line px-4 py-3 dark:border-night-line">
                        <Pagination links={subscriptions.links} />
                    </div>
                </div>

                {/* 4. Subscription charts */}
                <div className="grid gap-4 lg:grid-cols-3">
                    <div className="rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800">
                        <h3 className="mb-4 font-label text-[11px] uppercase tracking-wider text-ink-variant dark:text-night-variant">
                            Subscriptions by status
                        </h3>
                        <div className="flex items-center gap-4">
                            <div className="h-40 w-40 shrink-0">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={charts.byStatus.filter((s) => s.value > 0)}
                                            dataKey="value"
                                            nameKey="name"
                                            innerRadius={45}
                                            outerRadius={66}
                                            paddingAngle={3}
                                            strokeWidth={0}
                                        >
                                            {charts.byStatus
                                                .filter((s) => s.value > 0)
                                                .map((entry) => (
                                                    <Cell key={entry.name} fill={entry.color} />
                                                ))}
                                        </Pie>
                                        <Tooltip contentStyle={tooltipStyle} />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                            <ul className="min-w-0 flex-1 space-y-1.5">
                                {charts.byStatus.map((entry) => (
                                    <li key={entry.name} className="flex items-center gap-2 text-body-sm">
                                        <span
                                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                                            style={{ backgroundColor: entry.color }}
                                        />
                                        <span className="truncate text-ink dark:text-night-ink">
                                            {entry.name}
                                        </span>
                                        <span className="ml-auto font-semibold tabular-nums text-ink dark:text-night-ink">
                                            {entry.value}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>

                    <div className="rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800">
                        <h3 className="mb-4 font-label text-[11px] uppercase tracking-wider text-ink-variant dark:text-night-variant">
                            Active subscribers by plan
                        </h3>
                        {charts.byPlan.length === 0 ? (
                            <p className="py-8 text-center text-body-sm text-ink-variant dark:text-night-variant">
                                No active plans yet.
                            </p>
                        ) : (
                            <div className="h-48">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={charts.byPlan} layout="vertical" margin={{ top: 0, right: 12, left: 8, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                                        <XAxis type="number" tick={{ fontSize: 11, fill: tickColor }} tickLine={false} axisLine={false} allowDecimals={false} />
                                        <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 11, fill: tickColor }} tickLine={false} axisLine={false} />
                                        <Tooltip contentStyle={tooltipStyle} />
                                        <Bar dataKey="value" name="Subscribers" fill="#10b981" radius={[0, 6, 6, 0]} maxBarSize={18} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </div>

                    <div className="rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800">
                        <h3 className="mb-4 font-label text-[11px] uppercase tracking-wider text-ink-variant dark:text-night-variant">
                            Renewals due — next 4 weeks
                        </h3>
                        <div className="h-48">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={charts.renewalsForecast} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: tickColor }} tickLine={false} axisLine={false} />
                                    <YAxis tick={{ fontSize: 11, fill: tickColor }} tickLine={false} axisLine={false} allowDecimals={false} />
                                    <Tooltip contentStyle={tooltipStyle} />
                                    <Bar dataKey="value" name="Expiring" fill="#f59e0b" radius={[6, 6, 0, 0]} maxBarSize={36} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
