import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Avatar, AvatarUpload } from '@/Components/Avatar';
import Modal from '@/Components/Modal';
import { PageProps } from '@/types';
import { Head, router, useForm } from '@inertiajs/react';
import { motion } from 'framer-motion';
import {
    CalendarClock,
    Pencil,
    Plus,
    Search,
    ShieldCheck,
    Trash2,
    UserCheck,
    UserX,
    Users,
} from 'lucide-react';
import { FormEvent, useState } from 'react';

interface StaffMember {
    id: number;
    name: string;
    email: string;
    phone?: string | null;
    role: string;
    roles: string[];
    extra_roles: string[];
    avatar_url?: string | null;
    status: string;
    must_change_password?: boolean;
    last_login_at?: string | null;
    created_at?: string | null;
}

type StaffProps = PageProps<{
    staff: StaffMember[];
    stats: {
        total: number;
        active: number;
        suspended: number;
        inactive?: number;
        logged_in_7d: number;
        by_role: Record<string, number>;
    };
    filters: { q?: string; role?: string; status?: string };
    roles: string[];
    statuses: string[];
    currentUserId: number;
    gym?: { name?: string; currency?: string } | null;
}>;

const roleStyles: Record<string, string> = {
    owner: 'bg-violet-500/10 text-violet-600 ring-violet-500/20 dark:bg-violet-400/10 dark:text-violet-300',
    admin: 'bg-red-500/10 text-red-600 ring-red-500/20 dark:bg-red-400/10 dark:text-red-300',
    manager: 'bg-blue-500/10 text-blue-600 ring-blue-500/20 dark:bg-blue-400/10 dark:text-blue-300',
    reception: 'bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:bg-emerald-400/10 dark:text-emerald-300',
    cashier: 'bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:bg-amber-400/10 dark:text-amber-300',
    trainer: 'bg-orange-500/10 text-orange-600 ring-orange-500/20 dark:bg-orange-400/10 dark:text-orange-300',
    auditor: 'bg-slate-500/10 text-slate-600 ring-slate-500/20 dark:bg-slate-400/10 dark:text-slate-300',
};

const statusStyles: Record<string, string> = {
    active: 'bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:bg-emerald-400/10 dark:text-emerald-300',
    suspended: 'bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:bg-amber-400/10 dark:text-amber-300',
    inactive: 'bg-slate-500/10 text-slate-500 ring-slate-500/20 dark:bg-slate-400/10 dark:text-slate-300',
};

function initials(name: string) {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join('');
}

function StaffForm({
    member,
    roles,
    statuses,
    onDone,
}: {
    member?: StaffMember;
    roles: string[];
    statuses: string[];
    onDone?: () => void;
}) {
    const form = useForm({
        name: member?.name ?? '',
        email: member?.email ?? '',
        phone: member?.phone ?? '',
        role: member?.role ?? 'reception',
        extra_roles: (member?.extra_roles ?? []).filter((r) => r !== member?.role) as string[],
        status: member?.status ?? 'active',
        password: '',
        avatar: null as File | null,
        remove_avatar: false,
        _method: member ? 'put' : 'post',
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        if (member) {
            form.post(route('staff.update', member.id), {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: onDone,
            });
        } else {
            form.post(route('staff.store'), {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => {
                    form.reset();
                    onDone?.();
                },
            });
        }
    };

    const inputCls =
        'mt-1 block w-full rounded-lg border border-line bg-white px-3 py-2 text-body-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 dark:border-night-line dark:bg-night-800 dark:text-night-ink';

    return (
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
                <AvatarUpload
                    currentUrl={member?.avatar_url}
                    name={form.data.name || 'Staff'}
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
            </div>
            <div>
                <label className="text-body-sm font-medium text-ink dark:text-night-ink">Full name</label>
                <input className={inputCls} value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} required />
                {form.errors.name && <p className="mt-1 text-xs text-red-600">{form.errors.name}</p>}
            </div>
            <div>
                <label className="text-body-sm font-medium text-ink dark:text-night-ink">Email</label>
                <input type="email" className={inputCls} value={form.data.email} onChange={(e) => form.setData('email', e.target.value)} required />
                {form.errors.email && <p className="mt-1 text-xs text-red-600">{form.errors.email}</p>}
            </div>
            <div>
                <label className="text-body-sm font-medium text-ink dark:text-night-ink">Phone</label>
                <input className={inputCls} value={form.data.phone} onChange={(e) => form.setData('phone', e.target.value)} />
            </div>
            <div>
                <label className="text-body-sm font-medium text-ink dark:text-night-ink">
                    {member ? 'New password (optional)' : 'Password'}
                </label>
                <input type="password" className={inputCls} value={form.data.password} onChange={(e) => form.setData('password', e.target.value)} required={!member} minLength={8} />
                {form.errors.password && <p className="mt-1 text-xs text-red-600">{form.errors.password}</p>}
            </div>
            <div>
                <label className="text-body-sm font-medium text-ink dark:text-night-ink">Primary role</label>
                <select className={inputCls} value={form.data.role} onChange={(e) => form.setData('role', e.target.value)}>
                    {roles.map((r) => (
                        <option key={r} value={r}>{r}</option>
                    ))}
                </select>
            </div>
            <div>
                <label className="text-body-sm font-medium text-ink dark:text-night-ink">Status</label>
                <select className={inputCls} value={form.data.status} onChange={(e) => form.setData('status', e.target.value)}>
                    {statuses.map((s) => (
                        <option key={s} value={s}>{s}</option>
                    ))}
                </select>
            </div>
            <div className="sm:col-span-2">
                <label className="text-body-sm font-medium text-ink dark:text-night-ink">Additional roles</label>
                <div className="mt-2 flex flex-wrap gap-2">
                    {roles
                        .filter((r) => r !== form.data.role)
                        .map((r) => {
                            const checked = form.data.extra_roles.includes(r);
                            return (
                                <button
                                    key={r}
                                    type="button"
                                    onClick={() =>
                                        form.setData(
                                            'extra_roles',
                                            checked
                                                ? form.data.extra_roles.filter((x) => x !== r)
                                                : [...form.data.extra_roles, r],
                                        )
                                    }
                                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition ${
                                        checked
                                            ? 'bg-brand text-white ring-brand dark:bg-night-primary dark:text-night-950'
                                            : 'bg-canvas text-ink-variant ring-line hover:ring-brand/40 dark:bg-night-900 dark:text-night-variant dark:ring-night-line'
                                    }`}
                                >
                                    {r}
                                </button>
                            );
                        })}
                </div>
                <p className="mt-1.5 text-xs text-ink-variant dark:text-night-variant">
                    The person can do everything each selected role allows.
                </p>
            </div>
            <div className="flex gap-2 sm:col-span-2">
                <button
                    type="submit"
                    disabled={form.processing}
                    className="rounded-xl bg-brand px-5 py-2 text-body-sm font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50 dark:bg-night-primary dark:text-night-950"
                >
                    {form.processing ? 'Saving…' : member ? 'Save changes' : 'Create account'}
                </button>
                <button
                    type="button"
                    onClick={onDone}
                    className="rounded-xl border border-line px-4 py-2 text-body-sm font-medium text-ink-variant transition hover:bg-surface-low dark:border-night-line dark:text-night-variant dark:hover:bg-night-700"
                >
                    Cancel
                </button>
            </div>
        </form>
    );
}

function StatCard({
    icon: Icon,
    label,
    value,
    sub,
    delay = 0,
}: {
    icon: typeof Users;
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

export default function StaffIndex({
    staff,
    stats,
    filters,
    roles,
    statuses,
    currentUserId,
    gym,
}: StaffProps) {
    const [showCreate, setShowCreate] = useState(false);
    const [editing, setEditing] = useState<StaffMember | null>(null);
    const [deleting, setDeleting] = useState<StaffMember | null>(null);
    const [q, setQ] = useState(filters.q ?? '');
    const [roleFilter, setRoleFilter] = useState(filters.role ?? '');
    const [statusFilter, setStatusFilter] = useState(filters.status ?? '');

    const applyFilters = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        router.get(
            route('staff.index'),
            {
                q: q.trim() || undefined,
                role: roleFilter || undefined,
                status: statusFilter || undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const clearFilters = () => {
        setQ('');
        setRoleFilter('');
        setStatusFilter('');
        router.get(route('staff.index'), {}, { preserveState: true, replace: true });
    };

    const destroy = () => {
        if (!deleting) return;
        router.delete(route('staff.destroy', deleting.id), {
            preserveScroll: true,
            onFinish: () => setDeleting(null),
        });
    };

    const roleEntries = Object.entries(stats.by_role).sort((a, b) => b[1] - a[1]);
    const maxRole = Math.max(1, ...roleEntries.map(([, c]) => c));

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="font-headline text-headline-sm font-semibold uppercase tracking-wide text-ink dark:text-night-ink">
                            Staff & Users
                        </h2>
                        <p className="mt-0.5 text-body-sm text-ink-variant dark:text-night-variant">
                            {stats.total} staff account{stats.total === 1 ? '' : 's'}
                            {gym?.name ? ` · ${gym.name}` : ''}
                        </p>
                    </div>
                    <button
                        onClick={() => setShowCreate(true)}
                        className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-body-sm font-semibold text-white shadow-sm transition hover:brightness-110 dark:bg-night-primary dark:text-night-950"
                    >
                        <Plus className="h-4 w-4" /> Add staff member
                    </button>
                </div>
            }
        >
            <Head title="Staff & Users" />

            <div className="space-y-6 px-4 pb-10 sm:px-8">
                {/* Stats */}
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    <StatCard icon={Users} label="Staff total" value={stats.total} sub={`${stats.active} active`} delay={0} />
                    <StatCard icon={UserCheck} label="Active" value={stats.active} delay={0.05} />
                    <StatCard icon={UserX} label="Suspended / inactive" value={stats.suspended} sub={`${stats.total - stats.active - stats.suspended} inactive`} delay={0.1} />
                    <StatCard icon={CalendarClock} label="Active this week" value={stats.logged_in_7d} sub="Logged in · last 7 days" delay={0.15} />
                </div>

                {/* Role distribution */}
                {roleEntries.length > 0 && (
                    <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800"
                    >
                        <h3 className="mb-4 font-headline text-title-md text-ink dark:text-night-ink">Role distribution</h3>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            {roleEntries.map(([role, count]) => (
                                <div key={role}>
                                    <div className="mb-1 flex items-center justify-between text-body-sm">
                                        <span className="inline-flex items-center gap-1.5 font-medium capitalize text-ink dark:text-night-ink">
                                            <ShieldCheck className="h-3.5 w-3.5 text-ink-variant" />
                                            {role}
                                        </span>
                                        <span className="tabular-nums text-ink-variant dark:text-night-variant">{count}</span>
                                    </div>
                                    <div className="h-2 overflow-hidden rounded-full bg-surface-low dark:bg-night-700">
                                        <motion.div
                                            initial={{ width: 0 }}
                                            animate={{ width: `${(count / maxRole) * 100}%` }}
                                            transition={{ duration: 0.6, ease: 'easeOut' }}
                                            className="h-full rounded-full bg-brand dark:bg-night-primary"
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </motion.div>
                )}

                {/* Filters */}
                <motion.form
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.25 }}
                    onSubmit={applyFilters}
                    className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white p-3 shadow-sm dark:border-night-line dark:bg-night-800"
                >
                    <div className="relative min-w-52 flex-1">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-variant" />
                        <input
                            name="q"
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="Search name, email, phone…"
                            className="w-full rounded-lg border border-line bg-canvas py-2 pl-9 pr-3 text-body-sm text-ink focus:border-brand focus:outline-none dark:border-night-line dark:bg-night-900 dark:text-night-ink"
                        />
                    </div>
                    <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm text-ink dark:border-night-line dark:bg-night-900 dark:text-night-ink">
                        <option value="">All roles</option>
                        {roles.map((r) => (
                            <option key={r} value={r}>{r}</option>
                        ))}
                    </select>
                    <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm text-ink dark:border-night-line dark:bg-night-900 dark:text-night-ink">
                        <option value="">All statuses</option>
                        {statuses.map((s) => (
                            <option key={s} value={s}>{s}</option>
                        ))}
                    </select>
                    <button type="submit" className="rounded-lg bg-brand px-4 py-2 text-body-sm font-semibold text-white dark:bg-night-primary dark:text-night-950">
                        Filter
                    </button>
                    {(q || roleFilter || statusFilter) && (
                        <button type="button" onClick={clearFilters} className="rounded-lg border border-line px-3 py-2 text-body-sm font-medium text-ink-variant hover:bg-surface-low dark:border-night-line dark:text-night-variant dark:hover:bg-night-700">
                            Clear
                        </button>
                    )}
                </motion.form>

                {/* Staff table */}
                <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className="overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800"
                >
                    <div className="overflow-x-auto">
                        <table className="w-full text-body-sm">
                            <thead>
                                <tr className="border-b border-line bg-canvas text-left font-label text-[11px] uppercase tracking-wider text-ink-variant dark:border-night-line dark:bg-night-900 dark:text-night-variant">
                                    <th className="px-4 py-3">User</th>
                                    <th className="px-4 py-3">Roles</th>
                                    <th className="px-4 py-3">Contact</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3">Last login</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-line dark:divide-night-line">
                                {staff.length === 0 && (
                                    <tr>
                                        <td colSpan={6} className="px-4 py-10 text-center text-ink-variant dark:text-night-variant">
                                            No staff match these filters.
                                        </td>
                                    </tr>
                                )}
                                {staff.map((member) => (
                                    <tr key={member.id} className="transition-colors hover:bg-surface-low/60 dark:hover:bg-night-700/40">
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-3">
                                                <Avatar
                                                    src={member.avatar_url}
                                                    name={member.name}
                                                    size="sm"
                                                />
                                                <div>
                                                    <p className="font-semibold text-ink dark:text-night-ink">
                                                        {member.name}
                                                        {member.id === currentUserId && (
                                                            <span className="ml-2 rounded-full bg-brand/10 px-1.5 py-0.5 text-[10px] font-semibold text-brand dark:bg-night-primary/15 dark:text-night-primary">
                                                                You
                                                            </span>
                                                        )}
                                                        {member.must_change_password && (
                                                            <span className="ml-2 rounded-full bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:bg-amber-400/10 dark:text-amber-300">
                                                                PW reset pending
                                                            </span>
                                                        )}
                                                    </p>
                                                    <p className="text-xs text-ink-variant dark:text-night-variant">
                                                        Joined {member.created_at ?? '—'}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex max-w-56 flex-wrap gap-1">
                                                {member.roles.map((r) => (
                                                    <span
                                                        key={r}
                                                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${roleStyles[r] ?? roleStyles.auditor}`}
                                                    >
                                                        {r}
                                                    </span>
                                                ))}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <p className="text-ink dark:text-night-ink">{member.email}</p>
                                            <p className="text-xs text-ink-variant dark:text-night-variant">{member.phone ?? '—'}</p>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ${statusStyles[member.status] ?? statusStyles.inactive}`}>
                                                {member.status}
                                            </span>
                                        </td>
                                        <td className="whitespace-nowrap px-4 py-3 text-ink-variant dark:text-night-variant">
                                            {member.last_login_at ? new Date(member.last_login_at).toLocaleString() : 'Never'}
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex justify-end gap-1.5">
                                                <button
                                                    onClick={() => setEditing(member)}
                                                    className="rounded-lg border border-line p-1.5 text-ink-variant transition hover:bg-surface-low dark:border-night-line dark:text-night-variant dark:hover:bg-night-700"
                                                    title="Edit"
                                                >
                                                    <Pencil className="h-4 w-4" />
                                                </button>
                                                {member.id !== currentUserId && (
                                                    <button
                                                        onClick={() => setDeleting(member)}
                                                        className="rounded-lg border border-line p-1.5 text-red-500 transition hover:bg-red-50 dark:border-night-line dark:hover:bg-red-500/10"
                                                        title="Delete"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </motion.div>
            </div>

            {/* Create modal */}
            <Modal show={showCreate} onClose={() => setShowCreate(false)} maxWidth="lg">
                <div className="p-6">
                    <h3 className="font-headline text-title-md text-ink dark:text-night-ink">New staff account</h3>
                    <p className="mt-1 text-body-sm text-ink-variant dark:text-night-variant">
                        They'll be asked to change their password on first login.
                    </p>
                    <div className="mt-5">
                        <StaffForm roles={roles} statuses={statuses} onDone={() => setShowCreate(false)} />
                    </div>
                </div>
            </Modal>

            {/* Edit modal */}
            <Modal show={!!editing} onClose={() => setEditing(null)} maxWidth="lg">
                {editing && (
                    <div className="p-6">
                        <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                            Edit {editing.name}
                        </h3>
                        <div className="mt-5">
                            <StaffForm member={editing} roles={roles} statuses={statuses} onDone={() => setEditing(null)} />
                        </div>
                    </div>
                )}
            </Modal>

            {/* Delete confirm */}
            <Modal show={!!deleting} onClose={() => setDeleting(null)} maxWidth="sm">
                <div className="p-6">
                    <h3 className="font-headline text-title-md text-ink dark:text-night-ink">Delete staff account?</h3>
                    <p className="mt-2 text-body-sm text-ink-variant dark:text-night-variant">
                        <span className="font-semibold text-ink dark:text-night-ink">{deleting?.name}</span> will lose
                        access immediately. Their activity stays in the audit log. This cannot be undone.
                    </p>
                    <div className="mt-6 flex justify-end gap-2">
                        <button
                            onClick={() => setDeleting(null)}
                            className="rounded-xl border border-line px-4 py-2 text-body-sm font-medium text-ink-variant transition hover:bg-surface-low dark:border-night-line dark:text-night-variant dark:hover:bg-night-700"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={destroy}
                            className="rounded-xl bg-red-600 px-4 py-2 text-body-sm font-semibold text-white transition hover:bg-red-700"
                        >
                            Delete account
                        </button>
                    </div>
                </div>
            </Modal>
        </AuthenticatedLayout>
    );
}
