import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import BookSessionModal, { BookPreset } from '@/Components/Bookings/BookSessionModal';
import Modal from '@/Components/Modal';
import { PageProps } from '@/types';
import { Head, router } from '@inertiajs/react';
import { motion } from 'framer-motion';
import {
    CalendarCheck,
    CalendarDays,
    Clock,
    Search,
    UserCheck,
    Wallet,
    XCircle,
} from 'lucide-react';
import { FormEvent, useState } from 'react';

interface Booking {
    id: number;
    type: 'class' | 'private';
    member_name: string;
    member_number?: string | null;
    member_phone?: string | null;
    title: string;
    category?: string | null;
    trainer?: string | null;
    scheduled_at: string;
    scheduled_label: string;
    duration_minutes: number;
    price: number;
    status: string;
    notes?: string | null;
    cancel_reason?: string | null;
    created_by?: string | null;
    is_past: boolean;
}

interface Stats {
    today: number;
    today_attended: number;
    this_week: number;
    upcoming: number;
    booked: number;
    revenue: number;
}

type BookingsProps = PageProps<{
    bookings: Booking[];
    stats: Stats;
    filters: { status?: string; type?: string; trainer_id?: string; from?: string; to?: string; q?: string };
    memberOptions: { id: number; name: string; member_number?: string | null }[];
    classOptions: {
        id: number;
        name: string;
        category: string;
        day_of_week: number;
        start_time: string;
        duration_minutes: number;
        capacity: number;
        price?: number | null;
    }[];
    trainerOptions: { id: number; name: string; hourly_rate: number; session_minutes: number }[];
    statuses: string[];
    canManage: boolean;
    canBook: boolean;
    isMember: boolean;
    currency: string;
}>;

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const statusStyles: Record<string, string> = {
    booked: 'bg-sky-500/10 text-sky-600 ring-sky-500/20 dark:bg-sky-400/10 dark:text-sky-300',
    attended: 'bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:bg-emerald-400/10 dark:text-emerald-300',
    cancelled: 'bg-slate-500/10 text-slate-500 ring-slate-500/20 dark:bg-slate-400/10 dark:text-slate-300',
    no_show: 'bg-red-500/10 text-red-600 ring-red-500/20 dark:bg-red-400/10 dark:text-red-300',
};

const statusLabel: Record<string, string> = {
    booked: 'Booked',
    attended: 'Attended',
    cancelled: 'Cancelled',
    no_show: 'No-show',
};

function StatCard({
    icon: Icon,
    label,
    value,
    sub,
    delay = 0,
}: {
    icon: typeof CalendarCheck;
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

export default function BookingsIndex({
    bookings,
    stats,
    filters,
    memberOptions,
    classOptions,
    trainerOptions,
    statuses,
    canManage,
    canBook,
    isMember,
    currency,
}: BookingsProps) {
    const [bookOpen, setBookOpen] = useState(false);
    const [bookPreset, setBookPreset] = useState<BookPreset | null>(null);
    const [cancelling, setCancelling] = useState<Booking | null>(null);
    const [cancelReason, setCancelReason] = useState('');
    const [q, setQ] = useState(filters.q ?? '');
    const [statusFilter, setStatusFilter] = useState(filters.status ?? '');
    const [typeFilter, setTypeFilter] = useState(filters.type ?? '');
    const [trainerFilter, setTrainerFilter] = useState(filters.trainer_id ?? '');
    const [fromDate, setFromDate] = useState(filters.from ?? '');
    const [toDate, setToDate] = useState(filters.to ?? '');

    const applyFilters = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        router.get(
            route('bookings.index'),
            {
                status: statusFilter || undefined,
                type: typeFilter || undefined,
                trainer_id: trainerFilter || undefined,
                from: fromDate || undefined,
                to: toDate || undefined,
                q: q.trim() || undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const clearFilters = () => {
        setQ('');
        setStatusFilter('');
        setTypeFilter('');
        setTrainerFilter('');
        setFromDate('');
        setToDate('');
        router.get(route('bookings.index'), {}, { preserveState: true, replace: true });
    };

    const setStatus = (booking: Booking, status: string) => {
        if (status === 'cancelled') {
            setCancelReason('');
            setCancelling(booking);
            return;
        }
        router.patch(
            route('bookings.status', booking.id),
            { status },
            { preserveScroll: true },
        );
    };

    const confirmCancel = (e: FormEvent) => {
        e.preventDefault();
        if (!cancelling) return;
        router.patch(
            route('bookings.status', cancelling.id),
            { status: 'cancelled', cancel_reason: cancelReason.trim() || undefined },
            {
                preserveScroll: true,
                onFinish: () => {
                    setCancelling(null);
                    setCancelReason('');
                },
            },
        );
    };

    const openQuickBook = (preset: BookPreset) => {
        setBookPreset(preset);
        setBookOpen(true);
    };

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="font-headline text-headline-sm font-semibold uppercase tracking-wide text-ink dark:text-night-ink">
                            {isMember ? 'My bookings' : 'Appointments & Bookings'}
                        </h2>
                        <p className="mt-0.5 text-body-sm text-ink-variant dark:text-night-variant">
                            Class seats & private trainer sessions
                        </p>
                    </div>
                    {canBook && !isMember && (classOptions.length > 0 || trainerOptions.length > 0) && (
                        <div className="flex gap-2">
                            {classOptions.length > 0 && (
                                <button
                                    onClick={() =>
                                        openQuickBook({
                                            type: 'class',
                                            gymClassId: classOptions[0].id,
                                            defaultAt: undefined,
                                            title: 'Book a class',
                                        })
                                    }
                                    className="rounded-xl border border-line px-4 py-2 text-body-sm font-semibold text-ink-variant transition hover:bg-surface-low dark:border-night-line dark:text-night-variant dark:hover:bg-night-700"
                                >
                                    Book class
                                </button>
                            )}
                            {trainerOptions.length > 0 && (
                                <button
                                    onClick={() =>
                                        openQuickBook({
                                            type: 'private',
                                            trainerProfileId: trainerOptions[0].id,
                                            durationMinutes: trainerOptions[0].session_minutes,
                                            title: `Private session — ${trainerOptions[0].name}`,
                                        })
                                    }
                                    className="rounded-xl bg-brand px-4 py-2 text-body-sm font-semibold text-white shadow-sm transition hover:brightness-110 dark:bg-night-primary dark:text-night-950"
                                >
                                    Book trainer
                                </button>
                            )}
                        </div>
                    )}
                </div>
            }
        >
            <Head title={isMember ? 'My bookings' : 'Appointments & Bookings'} />

            <div className="space-y-6 px-4 pb-10 sm:px-8">
                {/* Stats */}
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                    <StatCard icon={CalendarCheck} label="Today" value={stats.today} sub={`${stats.today_attended} attended`} delay={0} />
                    <StatCard icon={CalendarDays} label="This week" value={stats.this_week} delay={0.05} />
                    <StatCard icon={Clock} label="Upcoming" value={stats.upcoming} delay={0.1} />
                    <StatCard icon={UserCheck} label="Booked" value={stats.booked} delay={0.15} />
                    <StatCard icon={Wallet} label="Booking value" value={`${currency} ${stats.revenue.toLocaleString()}`} delay={0.2} />
                </div>

                {/* Filters */}
                <motion.form
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                    onSubmit={applyFilters}
                    className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white p-3 shadow-sm dark:border-night-line dark:bg-night-800"
                >
                    <div className="relative min-w-52 flex-1">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-variant" />
                        <input
                            name="q"
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="Search member…"
                            className="w-full rounded-lg border border-line bg-canvas py-2 pl-9 pr-3 text-body-sm text-ink focus:border-brand focus:outline-none dark:border-night-line dark:bg-night-900 dark:text-night-ink"
                        />
                    </div>
                    <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm text-ink dark:border-night-line dark:bg-night-900 dark:text-night-ink">
                        <option value="">All statuses</option>
                        {statuses.map((s) => (
                            <option key={s} value={s}>{statusLabel[s]}</option>
                        ))}
                    </select>
                    <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm text-ink dark:border-night-line dark:bg-night-900 dark:text-night-ink">
                        <option value="">All types</option>
                        <option value="class">Group class</option>
                        <option value="private">Private session</option>
                    </select>
                    {trainerOptions.length > 0 && (
                        <select value={trainerFilter} onChange={(e) => setTrainerFilter(e.target.value)} className="rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm text-ink dark:border-night-line dark:bg-night-900 dark:text-night-ink">
                            <option value="">All trainers</option>
                            {trainerOptions.map((t) => (
                                <option key={t.id} value={t.id}>{t.name}</option>
                            ))}
                        </select>
                    )}
                    <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm text-ink dark:border-night-line dark:bg-night-900 dark:text-night-ink" />
                    <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm text-ink dark:border-night-line dark:bg-night-900 dark:text-night-ink" />
                    <button type="submit" className="rounded-lg bg-brand px-4 py-2 text-body-sm font-semibold text-white dark:bg-night-primary dark:text-night-950">
                        Filter
                    </button>
                    {(q || statusFilter || typeFilter || trainerFilter || fromDate || toDate) && (
                        <button type="button" onClick={clearFilters} className="rounded-lg border border-line px-3 py-2 text-body-sm font-medium text-ink-variant hover:bg-surface-low dark:border-night-line dark:text-night-variant dark:hover:bg-night-700">
                            Clear
                        </button>
                    )}
                </motion.form>

                {/* Bookings table */}
                <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    className="overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800"
                >
                    <div className="overflow-x-auto">
                        <table className="w-full text-body-sm">
                            <thead>
                                <tr className="border-b border-line bg-canvas text-left font-label text-[11px] uppercase tracking-wider text-ink-variant dark:border-night-line dark:bg-night-900 dark:text-night-variant">
                                    <th className="px-4 py-3">Member</th>
                                    <th className="px-4 py-3">Booking</th>
                                    <th className="px-4 py-3">When</th>
                                    <th className="px-4 py-3">Price</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-line dark:divide-night-line">
                                {bookings.length === 0 && (
                                    <tr>
                                        <td colSpan={6} className="px-4 py-10 text-center text-ink-variant dark:text-night-variant">
                                            No bookings found.
                                        </td>
                                    </tr>
                                )}
                                {bookings.map((b) => (
                                    <tr key={b.id} className="transition-colors hover:bg-surface-low/60 dark:hover:bg-night-700/40">
                                        <td className="px-4 py-3">
                                            <p className="font-semibold text-ink dark:text-night-ink">{b.member_name}</p>
                                            <p className="text-xs text-ink-variant dark:text-night-variant">
                                                {b.member_number}
                                                {b.member_phone ? ` · ${b.member_phone}` : ''}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3">
                                            <p className="font-medium text-ink dark:text-night-ink">{b.title}</p>
                                            <p className="text-xs text-ink-variant dark:text-night-variant">
                                                {b.type === 'class' ? 'Group class' : 'Private session'}
                                                {b.trainer ? ` · ${b.trainer}` : ''}
                                                {b.category ? ` · ${b.category}` : ''}
                                            </p>
                                            {b.notes && (
                                                <p className="mt-0.5 max-w-52 truncate text-xs italic text-ink-variant/70 dark:text-night-variant/70" title={b.notes}>
                                                    “{b.notes}”
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            <p className="text-ink dark:text-night-ink">{b.scheduled_label}</p>
                                            <p className="text-xs text-ink-variant dark:text-night-variant">{b.duration_minutes} min</p>
                                        </td>
                                        <td className="px-4 py-3 tabular-nums text-ink dark:text-night-ink">
                                            {b.price > 0 ? `${currency} ${b.price.toLocaleString()}` : '—'}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${statusStyles[b.status] ?? statusStyles.booked}`}>
                                                {statusLabel[b.status] ?? b.status}
                                            </span>
                                            {b.cancel_reason && b.status === 'cancelled' && (
                                                <p className="mt-0.5 max-w-40 truncate text-xs text-ink-variant" title={b.cancel_reason}>
                                                    {b.cancel_reason}
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex justify-end gap-1.5">
                                                {b.status === 'booked' && canManage && (
                                                    <>
                                                        <button
                                                            onClick={() => setStatus(b, 'attended')}
                                                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-emerald-700"
                                                            title="Mark attended"
                                                        >
                                                            Attended
                                                        </button>
                                                        <button
                                                            onClick={() => setStatus(b, 'no_show')}
                                                            className="rounded-lg bg-red-500 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-red-600"
                                                            title="Mark no-show"
                                                        >
                                                            No-show
                                                        </button>
                                                    </>
                                                )}
                                                {b.status === 'booked' && canBook && (
                                                    <button
                                                        onClick={() => setStatus(b, 'cancelled')}
                                                        className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs font-semibold text-red-500 transition hover:bg-red-50 dark:border-night-line dark:hover:bg-red-500/10"
                                                    >
                                                        <XCircle className="h-3.5 w-3.5" /> Cancel
                                                    </button>
                                                )}
                                                {b.status === 'attended' && canManage && (
                                                    <button
                                                        onClick={() => setStatus(b, 'no_show')}
                                                        className="rounded-lg border border-line px-2.5 py-1 text-xs font-semibold text-ink-variant transition hover:bg-surface-low dark:border-night-line dark:text-night-variant dark:hover:bg-night-700"
                                                    >
                                                        No-show
                                                    </button>
                                                )}
                                                {b.status !== 'booked' && b.status !== 'cancelled' && canManage && (
                                                    <button
                                                        onClick={() => setStatus(b, 'booked')}
                                                        className="rounded-lg border border-line px-2.5 py-1 text-xs font-semibold text-ink-variant transition hover:bg-surface-low dark:border-night-line dark:text-night-variant dark:hover:bg-night-700"
                                                    >
                                                        Rebook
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

            <BookSessionModal
                show={bookOpen}
                onClose={() => {
                    setBookOpen(false);
                    setBookPreset(null);
                }}
                preset={bookPreset}
                memberOptions={memberOptions}
                classOptions={classOptions.map((c) => ({
                    ...c,
                    day_name: DAYS[c.day_of_week],
                }))}
                trainerOptions={trainerOptions}
                isMember={isMember}
                currency={currency}
            />

            <Modal show={!!cancelling} onClose={() => setCancelling(null)} maxWidth="sm">
                <form onSubmit={confirmCancel} className="p-6">
                    <h3 className="font-headline text-title-md text-ink dark:text-night-ink">Cancel booking?</h3>
                    <p className="mt-1 text-body-sm text-ink-variant dark:text-night-variant">
                        {cancelling?.title} · {cancelling?.scheduled_label}
                    </p>
                    <div className="mt-4">
                        <label className="text-body-sm font-medium text-ink dark:text-night-ink">
                            Reason <span className="font-normal text-ink-variant">(optional)</span>
                        </label>
                        <textarea
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            placeholder="Let the member or staff know why…"
                            className="mt-1 min-h-20 w-full rounded-lg border border-line bg-white px-3 py-2 text-body-sm text-ink focus:border-brand focus:outline-none dark:border-night-line dark:bg-night-900 dark:text-night-ink"
                        />
                    </div>
                    <div className="mt-5 flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setCancelling(null)}
                            className="rounded-xl border border-line px-4 py-2 text-body-sm font-medium text-ink-variant dark:border-night-line dark:text-night-variant"
                        >
                            Keep booking
                        </button>
                        <button
                            type="submit"
                            className="rounded-xl bg-red-600 px-4 py-2 text-body-sm font-semibold text-white hover:bg-red-700"
                        >
                            Cancel booking
                        </button>
                    </div>
                </form>
            </Modal>
        </AuthenticatedLayout>
    );
}
