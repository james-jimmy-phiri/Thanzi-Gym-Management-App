import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Avatar } from '@/Components/Avatar';
import Modal from '@/Components/Modal';
import Pagination from '@/Components/Pagination';
import { PageProps, User } from '@/types';
import { hasAnyRole } from '@/roles';
import { useAppearance } from '@/theme';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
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
import {
    AlertTriangle,
    CreditCard,
    Eye,
    FileSpreadsheet,
    MailPlus,
    Pencil,
    Search,
    Trash2,
    TrendingUp,
    UserPlus,
    Users,
} from 'lucide-react';

interface Member {
    id: number;
    member_number: string;
    first_name: string;
    last_name: string;
    phone: string;
    email?: string | null;
    avatar_path?: string | null;
    avatar_url?: string | null;
    status: string;
    joined_on?: string | null;
    current_membership?: {
        rate_plan?: { name?: string } | null;
        ends_on?: string | null;
    } | null;
    last_attendance?: {
        marked_at?: string | null;
        status?: string;
    } | null;
}

type MembersIndexProps = PageProps<{
    members: {
        data: Member[];
        links?: { url: string | null; label: string; active: boolean }[];
    };
    filters: { q: string; status: string; plan: number | null; sort?: string; dir?: string };
    counts: Record<string, number>;
    stats: {
        total: number;
        active: number;
        trial: number;
        suspended: number;
        expired: number;
        new_this_month: number;
        active_subscriptions: number;
        expiring_14: number;
    };
    charts: {
        byStatus: Record<string, number>;
        newPerMonth: { label: string; value: number }[];
        byPlan: Record<string, number>;
    };
    plans: { id: number; name: string }[];
}>;

const tabs = [
    { value: 'active_on_ramp', label: 'Active & Trial' },
    { value: 'all', label: 'All' },
    { value: 'suspended', label: 'Suspended' },
    { value: 'inactive', label: 'Inactive' },
];

const STATUS_COLORS: Record<string, string> = {
    active: '#22c55e',
    trial: '#3b82f6',
    suspended: '#f59e0b',
    expired: '#ef4444',
    inactive: '#94a3b8',
    archived: '#64748b',
};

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

const initials = (m: Member) =>
    `${m.first_name[0] ?? ''}${m.last_name[0] ?? ''}`.toUpperCase();

const statusBadge: Record<string, string> = {
    active: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/30',
    trial: 'bg-blue-50 text-blue-700 ring-blue-600/20 dark:bg-blue-500/10 dark:text-blue-400 dark:ring-blue-500/30',
    suspended: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-500/30',
    expired: 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-500/10 dark:text-red-400 dark:ring-red-500/30',
    inactive: 'bg-gray-50 text-gray-600 ring-gray-500/20 dark:bg-gray-500/10 dark:text-gray-400 dark:ring-gray-500/30',
    archived: 'bg-gray-50 text-gray-600 ring-gray-500/20 dark:bg-gray-500/10 dark:text-gray-400 dark:ring-gray-500/30',
};

const inputCls =
    'h-10 w-full rounded-lg border border-line bg-white px-3 text-body-sm text-ink placeholder:text-ink-variant focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 dark:border-night-line dark:bg-night-800 dark:text-night-ink dark:placeholder:text-night-variant dark:focus:border-night-primary';

const btnPrimary =
    'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand px-4 font-label text-label-md uppercase tracking-wider text-white shadow-sm transition-all hover:bg-brand-dark focus:outline-none focus:ring-2 focus:ring-brand/30 disabled:opacity-50 dark:bg-night-primary dark:text-night-950 dark:hover:opacity-90';

const btnSecondary =
    'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-line bg-white px-4 font-label text-label-md uppercase tracking-wider text-ink-variant transition-colors hover:bg-surface-low hover:text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 dark:border-night-line dark:bg-night-800 dark:text-night-variant dark:hover:bg-night-700 dark:hover:text-night-ink';

function StatCard({
    icon: Icon,
    label,
    value,
    hint,
    tone = 'brand',
}: {
    icon: typeof Users;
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
        <div className="flex items-center gap-4 rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800">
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
        </div>
    );
}

export default function MembersIndex({
    members,
    filters,
    counts,
    plans,
    stats,
    charts,
}: MembersIndexProps) {
    const user = usePage().props.auth.user as User;
    const { dark } = useAppearance();
    const canWrite = hasAnyRole(user, 'admin', 'owner', 'manager', 'reception');
    const canDelete = hasAnyRole(user, 'admin', 'owner', 'manager');

    const [search, setSearch] = useState(filters.q ?? '');
    const [planId, setPlanId] = useState(filters.plan ? String(filters.plan) : '');
    const [deleting, setDeleting] = useState<Member | null>(null);
    const [deleteProcessing, setDeleteProcessing] = useState(false);

    useEffect(() => {
        setSearch(filters.q ?? '');
        setPlanId(filters.plan ? String(filters.plan) : '');
    }, [filters.q, filters.plan]);

    const visit = (next: { q?: string; status?: string; plan?: string; sort?: string; dir?: string }) => {
        router.get(
            route('members.index'),
            {
                q: next.q || undefined,
                status: next.status ?? filters.status,
                plan: next.plan || undefined,
                sort: next.sort ?? (filters.sort || undefined),
                dir: next.dir ?? (filters.dir || undefined),
            },
            { preserveState: true, replace: true },
        );
    };

    const applyFilters = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        visit({ q: search.trim(), plan: planId });
    };

    const goTab = (status: string) =>
        visit({ q: search.trim(), status, plan: planId });

    const clearFilters = () => {
        setSearch('');
        setPlanId('');
        visit({ q: '', plan: '' });
    };

    const confirmDelete = () => {
        if (!deleting) return;
        setDeleteProcessing(true);
        router.delete(route('members.destroy', deleting.id), {
            onFinish: () => {
                setDeleteProcessing(false);
                setDeleting(null);
            },
        });
    };

    const statusChartData = useMemo(
        () =>
            Object.entries(charts.byStatus).map(([name, value]) => ({
                name: name.replaceAll('_', ' '),
                value,
                color: STATUS_COLORS[name] ?? '#94a3b8',
            })),
        [charts.byStatus],
    );

    const planChartData = useMemo(
        () =>
            Object.entries(charts.byPlan).map(([name, value]) => ({
                name: name.length > 16 ? name.slice(0, 16) + '…' : name,
                fullName: name,
                value,
            })),
        [charts.byPlan],
    );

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
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="font-headline text-headline-sm font-semibold uppercase tracking-wide text-ink dark:text-night-ink">
                            Members
                        </h2>
                        <p className="mt-0.5 text-body-sm text-ink-variant dark:text-night-variant">
                            {stats.total} registered · {stats.active_subscriptions} active subscriptions
                        </p>
                    </div>
                    {canWrite && (
                        <div className="flex flex-wrap items-center gap-2">
                            <Link href={route('members.import.create')} className={btnSecondary}>
                                <FileSpreadsheet className="h-4 w-4" />
                                Import CSV
                            </Link>
                            <Link href={route('members.invite.create')} className={btnSecondary}>
                                <MailPlus className="h-4 w-4" />
                                Invite new member
                            </Link>
                            <Link href={route('members.create')} className={btnPrimary}>
                                <UserPlus className="h-4 w-4" />
                                Add member
                            </Link>
                        </div>
                    )}
                </div>
            }
        >
            <Head title="Members" />

            <div className="space-y-6 px-4 pb-10 sm:px-8">
                {/* 1. Filter row on top */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white p-3 shadow-sm dark:border-night-line dark:bg-night-800">
                    <form onSubmit={applyFilters} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-variant dark:text-night-variant" />
                            <input
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search name, phone, email, ID…"
                                aria-label="Search members"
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
                        <select
                            value={`${filters.sort ?? ''}:${filters.dir ?? 'asc'}`}
                            onChange={(e) => {
                                const [sort, dir] = e.target.value.split(':');
                                visit({
                                    q: search.trim(),
                                    plan: planId,
                                    sort: sort || undefined,
                                    dir,
                                });
                            }}
                            aria-label="Sort members"
                            className={`${inputCls} w-auto`}
                        >
                            <option value=":asc">Sort: Name A–Z</option>
                            <option value="name:desc">Sort: Name Z–A</option>
                            <option value="member_number:asc">Sort: ID A–Z</option>
                            <option value="member_number:desc">Sort: ID Z–A</option>
                            <option value="joined_on:desc">Sort: Newest joined</option>
                            <option value="joined_on:asc">Sort: Oldest joined</option>
                            <option value="status:asc">Sort: Status</option>
                            <option value="phone:asc">Sort: Phone</option>
                            <option value="email:asc">Sort: Email</option>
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

                    {/* Status tabs with counts */}
                    <div className="flex flex-wrap items-center gap-1 rounded-lg border border-line bg-canvas p-1 dark:border-night-line dark:bg-night-900">
                        {tabs.map((tab) => {
                            const active = filters.status === tab.value;
                            const count = counts[tab.value] ?? 0;
                            return (
                                <button
                                    key={tab.value}
                                    type="button"
                                    onClick={() => goTab(tab.value)}
                                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-label text-[11px] uppercase tracking-wider transition-colors ${
                                        active
                                            ? 'bg-brand text-white shadow-sm dark:bg-night-primary dark:text-night-950'
                                            : 'text-ink-variant hover:text-ink dark:text-night-variant dark:hover:text-night-ink'
                                    }`}
                                >
                                    {tab.label}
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

                {/* 2. Statistics cards */}
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    <StatCard
                        icon={Users}
                        label="Total members"
                        value={stats.total}
                        hint={`${stats.active} active · ${stats.trial} trial`}
                        tone="brand"
                    />
                    <StatCard
                        icon={CreditCard}
                        label="Active subscriptions"
                        value={stats.active_subscriptions}
                        hint="Currently valid plans"
                        tone="green"
                    />
                    <StatCard
                        icon={TrendingUp}
                        label="New this month"
                        value={stats.new_this_month}
                        hint="Joined this month"
                        tone="blue"
                    />
                    <StatCard
                        icon={AlertTriangle}
                        label="Expiring ≤14 days"
                        value={stats.expiring_14}
                        hint={`${stats.suspended} suspended · ${stats.expired} expired`}
                        tone={stats.expiring_14 > 0 ? 'amber' : 'red'}
                    />
                </div>

                {/* 3. Members table */}
                <div className="overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800">
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left">
                            <thead>
                                <tr className="border-b border-line bg-surface-low/60 dark:border-night-line dark:bg-night-700/40">
                                    {['Member', 'Member No.', 'Phone', 'Plan', 'Joined', 'Last Visit', 'Status', 'Actions'].map((h, i) => (
                                        <th
                                            key={h}
                                            scope="col"
                                            className={`px-4 py-3 font-label text-[11px] uppercase tracking-wider text-ink-variant dark:text-night-variant ${i === 7 ? 'text-right' : ''}`}
                                        >
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-line dark:divide-night-line/60">
                                {members.data.length === 0 && (
                                    <tr>
                                        <td colSpan={8} className="px-4 py-12 text-center text-body-md text-ink-variant dark:text-night-variant">
                                            No members match your current filters.
                                        </td>
                                    </tr>
                                )}
                                {members.data.map((member) => {
                                    const endDays = daysUntil(member.current_membership?.ends_on);
                                    return (
                                        <tr
                                            key={member.id}
                                            className="transition-colors hover:bg-surface-low/60 dark:hover:bg-night-700/40"
                                        >
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-3">
                                                    <Avatar
                                                        src={
                                                            member.avatar_url ??
                                                            (member.avatar_path ? `/storage/${member.avatar_path}` : null)
                                                        }
                                                        name={`${member.first_name} ${member.last_name}`}
                                                        size="sm"
                                                    />
                                                    <div className="min-w-0">
                                                        <Link
                                                            href={route('members.show', member.id)}
                                                            className="block truncate font-medium text-link hover:underline dark:text-night-link"
                                                        >
                                                            {member.first_name} {member.last_name}
                                                        </Link>
                                                        {member.email && (
                                                            <span className="block truncate text-[11px] text-ink-variant dark:text-night-variant">
                                                                {member.email}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className="font-mono text-mono-sm tabular-nums text-ink dark:text-night-ink">
                                                    {member.member_number}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className="text-body-md text-ink dark:text-night-ink">
                                                    {member.phone}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <p className="text-body-md text-ink dark:text-night-ink">
                                                    {member.current_membership?.rate_plan?.name ?? '—'}
                                                </p>
                                                {member.current_membership?.ends_on && (
                                                    <p
                                                        className={`text-[11px] tabular-nums ${
                                                            endDays !== null && endDays < 0
                                                                ? 'font-medium text-red-600 dark:text-red-400'
                                                                : endDays !== null && endDays <= 14
                                                                  ? 'font-medium text-amber-600 dark:text-amber-400'
                                                                  : 'text-ink-variant dark:text-night-variant'
                                                        }`}
                                                    >
                                                        {endDays !== null && endDays < 0
                                                            ? `Expired ${fmtDate(member.current_membership.ends_on)}`
                                                            : `Ends ${fmtDate(member.current_membership.ends_on)}`}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className="font-mono text-mono-sm tabular-nums text-ink dark:text-night-ink">
                                                    {fmtDate(member.joined_on)}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className="font-mono text-mono-sm tabular-nums text-ink dark:text-night-ink">
                                                    {fmtDate(member.last_attendance?.marked_at)}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${
                                                        statusBadge[member.status] ?? statusBadge.inactive
                                                    }`}
                                                >
                                                    {member.status.replaceAll('_', ' ')}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center justify-end gap-1">
                                                    <Link
                                                        href={route('members.show', member.id)}
                                                        title="View details"
                                                        aria-label={`View ${member.first_name}`}
                                                        className="rounded-lg p-2 text-ink-variant transition-colors hover:bg-surface-low hover:text-brand dark:text-night-variant dark:hover:bg-night-600 dark:hover:text-night-primary"
                                                    >
                                                        <Eye className="h-4 w-4" />
                                                    </Link>
                                                    {canWrite && (
                                                        <Link
                                                            href={route('members.edit', member.id)}
                                                            title="Edit member"
                                                            aria-label={`Edit ${member.first_name}`}
                                                            className="rounded-lg p-2 text-ink-variant transition-colors hover:bg-surface-low hover:text-brand dark:text-night-variant dark:hover:bg-night-600 dark:hover:text-night-primary"
                                                        >
                                                            <Pencil className="h-4 w-4" />
                                                        </Link>
                                                    )}
                                                    {canDelete && (
                                                        <button
                                                            type="button"
                                                            title="Delete member"
                                                            aria-label={`Delete ${member.first_name}`}
                                                            onClick={() => setDeleting(member)}
                                                            className="rounded-lg p-2 text-ink-variant transition-colors hover:bg-red-50 hover:text-red-600 dark:text-night-variant dark:hover:bg-red-500/10 dark:hover:text-red-400"
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    <div className="border-t border-line px-4 py-3 dark:border-night-line">
                        <Pagination links={members.links} />
                    </div>
                </div>

                {/* 4. Charts */}
                <div className="grid gap-4 lg:grid-cols-3">
                    <div className="rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800">
                        <h3 className="mb-4 font-label text-[11px] uppercase tracking-wider text-ink-variant dark:text-night-variant">
                            Members by status
                        </h3>
                        {statusChartData.length === 0 ? (
                            <p className="py-8 text-center text-body-sm text-ink-variant dark:text-night-variant">
                                No data yet.
                            </p>
                        ) : (
                            <div className="flex items-center gap-4">
                                <div className="h-40 w-40 shrink-0">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={statusChartData}
                                                dataKey="value"
                                                nameKey="name"
                                                innerRadius={45}
                                                outerRadius={66}
                                                paddingAngle={3}
                                                strokeWidth={0}
                                            >
                                                {statusChartData.map((entry) => (
                                                    <Cell key={entry.name} fill={entry.color} />
                                                ))}
                                            </Pie>
                                            <Tooltip contentStyle={tooltipStyle} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                                <ul className="min-w-0 flex-1 space-y-1.5">
                                    {statusChartData.map((entry) => (
                                        <li key={entry.name} className="flex items-center gap-2 text-body-sm">
                                            <span
                                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                                style={{ backgroundColor: entry.color }}
                                            />
                                            <span className="truncate capitalize text-ink dark:text-night-ink">
                                                {entry.name}
                                            </span>
                                            <span className="ml-auto font-semibold tabular-nums text-ink dark:text-night-ink">
                                                {entry.value}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>

                    <div className="rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800">
                        <h3 className="mb-4 font-label text-[11px] uppercase tracking-wider text-ink-variant dark:text-night-variant">
                            New members — last 6 months
                        </h3>
                        <div className="h-48">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={charts.newPerMonth} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: tickColor }} tickLine={false} axisLine={false} />
                                    <YAxis tick={{ fontSize: 11, fill: tickColor }} tickLine={false} axisLine={false} allowDecimals={false} />
                                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(84,57,150,0.08)' }} />
                                    <Bar dataKey="value" name="New members" fill={dark ? '#D0BCFF' : '#543996'} radius={[6, 6, 0, 0]} maxBarSize={36} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    <div className="rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800">
                        <h3 className="mb-4 font-label text-[11px] uppercase tracking-wider text-ink-variant dark:text-night-variant">
                            Active subscriptions by plan
                        </h3>
                        {planChartData.length === 0 ? (
                            <p className="py-8 text-center text-body-sm text-ink-variant dark:text-night-variant">
                                No active subscriptions.
                            </p>
                        ) : (
                            <div className="h-48">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={planChartData} layout="vertical" margin={{ top: 0, right: 12, left: 8, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                                        <XAxis type="number" tick={{ fontSize: 11, fill: tickColor }} tickLine={false} axisLine={false} allowDecimals={false} />
                                        <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 11, fill: tickColor }} tickLine={false} axisLine={false} />
                                        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(16,185,129,0.08)' }} />
                                        <Bar dataKey="value" name="Subscribers" fill="#10b981" radius={[0, 6, 6, 0]} maxBarSize={18} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Delete confirmation modal */}
            <Modal show={!!deleting} onClose={() => setDeleting(null)} maxWidth="sm">
                {deleting && (
                    <div className="p-6">
                        <h3 className="font-headline text-headline-sm font-semibold text-ink dark:text-night-ink">
                            Delete member?
                        </h3>
                        <p className="mt-2 text-body-md text-ink-variant dark:text-night-variant">
                            <strong>
                                {deleting.first_name} {deleting.last_name}
                            </strong>{' '}
                            ({deleting.member_number}) will be permanently removed. Members with billing or attendance history must be archived instead.
                        </p>
                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setDeleting(null)}
                                className={btnSecondary}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={confirmDelete}
                                disabled={deleteProcessing}
                                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 font-label text-label-md uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-red-700 disabled:opacity-50"
                            >
                                <Trash2 className="h-4 w-4" />
                                {deleteProcessing ? 'Deleting…' : 'Delete'}
                            </button>
                        </div>
                    </div>
                )}
            </Modal>
        </AuthenticatedLayout>
    );
}
