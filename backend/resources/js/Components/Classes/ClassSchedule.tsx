import BookSessionModal, { BookPreset } from '@/Components/Bookings/BookSessionModal';
import Modal from '@/Components/Modal';
import { router, useForm } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import {
    Clock,
    Pencil,
    Plus,
    Search,
    Trash2,
    Users,
} from 'lucide-react';
import { FormEvent, useState } from 'react';

export interface ClassItem {
    id: number;
    name: string;
    description?: string | null;
    category: string;
    category_label: string;
    trainer_id?: number | null;
    trainer?: string | null;
    trainer_profile_id?: number | null;
    day_of_week: number;
    day_name: string;
    start_time: string;
    duration_minutes: number;
    capacity: number;
    booked: number;
    spots_left: number;
    price?: number | null;
    is_active: boolean;
}

interface CategoryOption {
    key: string;
    label: string;
}

interface TrainerOption {
    id: number;
    name: string;
}

interface MemberOption {
    id: number;
    name: string;
    member_number?: string | null;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_COLORS: Record<number, string> = {
    0: 'bg-violet-500',
    1: 'bg-sky-500',
    2: 'bg-emerald-500',
    3: 'bg-amber-500',
    4: 'bg-rose-500',
    5: 'bg-indigo-500',
    6: 'bg-orange-500',
};

const categoryStyles: Record<string, string> = {
    aerobics: 'bg-fuchsia-500/10 text-fuchsia-600 ring-fuchsia-500/20 dark:bg-fuchsia-400/10 dark:text-fuchsia-300',
    strength: 'bg-blue-500/10 text-blue-600 ring-blue-500/20 dark:bg-blue-400/10 dark:text-blue-300',
    yoga: 'bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:bg-emerald-400/10 dark:text-emerald-300',
    boxing: 'bg-red-500/10 text-red-600 ring-red-500/20 dark:bg-red-400/10 dark:text-red-300',
    spin: 'bg-cyan-500/10 text-cyan-600 ring-cyan-500/20 dark:bg-cyan-400/10 dark:text-cyan-300',
    hiit: 'bg-orange-500/10 text-orange-600 ring-orange-500/20 dark:bg-orange-400/10 dark:text-orange-300',
    mobility: 'bg-teal-500/10 text-teal-600 ring-teal-500/20 dark:bg-teal-400/10 dark:text-teal-300',
    other: 'bg-slate-500/10 text-slate-600 ring-slate-500/20 dark:bg-slate-400/10 dark:text-slate-300',
};

export interface ClassScheduleProps {
    [key: string]: unknown;
    classes: ClassItem[];
    nextDates: Record<number, string>;
    categories: CategoryOption[];
    filters: { category?: string; day?: string; q?: string };
    lockedCategory: string | null;
    canManage: boolean;
    canBook: boolean;
    isMember: boolean;
    memberOptions?: MemberOption[];
    trainerOptions?: TrainerOption[];
    currency?: string;
}

export default function ClassSchedule({
    classes,
    nextDates,
    categories,
    filters,
    lockedCategory,
    canManage,
    canBook,
    isMember,
    memberOptions = [],
    trainerOptions = [],
    currency = 'MWK',
}: ClassScheduleProps) {
    const [bookTarget, setBookTarget] = useState<ClassItem | null>(null);
    const [editing, setEditing] = useState<ClassItem | 'new' | null>(null);
    const [deleting, setDeleting] = useState<ClassItem | null>(null);
    const [searchQ, setSearchQ] = useState(filters.q ?? '');
    const [categoryFilter, setCategoryFilter] = useState(filters.category ?? '');
    const [dayFilter, setDayFilter] = useState<string>(filters.day ?? 'all');

    const form = useForm({
        name: '',
        description: '',
        category: lockedCategory ?? 'aerobics',
        trainer_id: '',
        day_of_week: 1,
        start_time: '17:00',
        duration_minutes: 60,
        capacity: 20,
        price: '',
        is_active: true,
        _method: 'post' as string,
    });

    const openEditor = (item: ClassItem | 'new') => {
        if (item === 'new') {
            form.setData({
                name: '', description: '', category: lockedCategory ?? 'aerobics',
                trainer_id: '', day_of_week: 1, start_time: '17:00',
                duration_minutes: 60, capacity: 20, price: '', is_active: true,
                _method: 'post',
            });
        } else {
            form.setData({
                name: item.name,
                description: item.description ?? '',
                category: item.category,
                trainer_id: item.trainer_id ? String(item.trainer_id) : '',
                day_of_week: item.day_of_week,
                start_time: item.start_time,
                duration_minutes: item.duration_minutes,
                capacity: item.capacity,
                price: item.price != null ? String(item.price) : '',
                is_active: item.is_active,
                _method: 'put',
            });
        }
        setEditing(item);
    };

    const submitClass = (e: FormEvent) => {
        e.preventDefault();
        const isNew = editing === 'new';
        form.transform((d) => ({
            ...d,
            trainer_id: d.trainer_id || undefined,
            price: d.price === '' ? null : d.price,
        }));
        const url = isNew ? route('classes.store') : route('classes.update', (editing as ClassItem).id);
        form.post(url, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => setEditing(null),
        });
    };

    const destroyClass = (item: ClassItem) => {
        setDeleting(item);
    };

    const confirmDestroy = () => {
        if (!deleting) return;
        router.delete(route('classes.destroy', deleting.id), {
            preserveScroll: true,
            onFinish: () => setDeleting(null),
        });
    };

    const applyFilters = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const params: Record<string, string> = {};
        if (searchQ.trim()) params.q = searchQ.trim();
        if (!lockedCategory && categoryFilter) params.category = categoryFilter;
        if (dayFilter !== 'all') params.day = dayFilter;
        router.get(route(lockedCategory ? 'classes.aerobics' : 'classes.index'), params, {
            preserveState: true,
            replace: true,
        });
    };

    const clearFilters = () => {
        setSearchQ('');
        setCategoryFilter('');
        setDayFilter('all');
        router.get(route(lockedCategory ? 'classes.aerobics' : 'classes.index'), {}, {
            preserveState: true,
            replace: true,
        });
    };

    const inputCls =
        'mt-1 block w-full rounded-lg border border-line bg-white px-3 py-2 text-body-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 dark:border-night-line dark:bg-night-800 dark:text-night-ink';

    const visible = classes.filter((c) => dayFilter === 'all' || String(c.day_of_week) === dayFilter);

    const bookPreset = (c: ClassItem): BookPreset => ({
        type: 'class',
        gymClassId: c.id,
        defaultAt: nextDates[c.id],
        durationMinutes: c.duration_minutes,
        price: c.price,
        title: `${c.name} · ${c.day_name} ${c.start_time}`,
    });

    return (
        <div className="space-y-5">
            {/* Filters */}
            <motion.form
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                onSubmit={applyFilters}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white p-3 shadow-sm dark:border-night-line dark:bg-night-800"
            >
                <div className="relative min-w-52 flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-variant" />
                    <input
                        name="q"
                        value={searchQ}
                        onChange={(e) => setSearchQ(e.target.value)}
                        placeholder="Search classes…"
                        className="w-full rounded-lg border border-line bg-canvas py-2 pl-9 pr-3 text-body-sm text-ink focus:border-brand focus:outline-none dark:border-night-line dark:bg-night-900 dark:text-night-ink"
                    />
                </div>
                {!lockedCategory && (
                    <select
                        name="category"
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm text-ink dark:border-night-line dark:bg-night-900 dark:text-night-ink"
                    >
                        <option value="">All categories</option>
                        {categories.map((c) => (
                            <option key={c.key} value={c.key}>{c.label}</option>
                        ))}
                    </select>
                )}
                <select
                    value={dayFilter}
                    onChange={(e) => setDayFilter(e.target.value)}
                    className="rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm text-ink dark:border-night-line dark:bg-night-900 dark:text-night-ink"
                >
                    <option value="all">All days</option>
                    {DAYS.map((d, i) => (
                        <option key={d} value={i}>{d}</option>
                    ))}
                </select>
                <button
                    type="submit"
                    className="rounded-lg bg-brand px-4 py-2 text-body-sm font-semibold text-white dark:bg-night-primary dark:text-night-950"
                >
                    Filter
                </button>
                {(searchQ || categoryFilter || dayFilter !== 'all') && (
                    <button
                        type="button"
                        onClick={clearFilters}
                        className="rounded-lg border border-line px-3 py-2 text-body-sm font-medium text-ink-variant hover:bg-surface-low dark:border-night-line dark:text-night-variant dark:hover:bg-night-700"
                    >
                        Clear
                    </button>
                )}
                {canManage && (
                    <button
                        type="button"
                        onClick={() => openEditor('new')}
                        className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-body-sm font-semibold text-white dark:bg-night-primary dark:text-night-950"
                    >
                        <Plus className="h-4 w-4" /> New class
                    </button>
                )}
            </motion.form>

            {/* Week grid */}
            {visible.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line p-12 text-center text-ink-variant dark:border-night-line dark:text-night-variant">
                    No classes scheduled{lockedCategory ? ' for aerobics' : ''} yet.
                    {canManage && ' Add one with "New class".'}
                </div>
            ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    {DAYS.map((day, dayIdx) => {
                        const dayClasses = visible.filter((c) => c.day_of_week === dayIdx);
                        if (dayFilter !== 'all' && dayFilter !== String(dayIdx)) return null;
                        return (
                            <div
                                key={day}
                                className="rounded-xl border border-line bg-white p-4 shadow-sm dark:border-night-line dark:bg-night-800"
                            >
                                <div className="mb-3 flex items-center gap-2">
                                    <span className={`h-2.5 w-2.5 rounded-full ${DAY_COLORS[dayIdx]}`} />
                                    <h3 className="font-headline text-body-md font-semibold text-ink dark:text-night-ink">
                                        {day}
                                    </h3>
                                    <span className="ml-auto text-xs tabular-nums text-ink-variant dark:text-night-variant">
                                        {dayClasses.length}
                                    </span>
                                </div>
                                <div className="space-y-2.5">
                                    <AnimatePresence>
                                        {dayClasses.map((c) => (
                                            <motion.div
                                                key={c.id}
                                                layout
                                                initial={{ opacity: 0, y: 8 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                exit={{ opacity: 0, scale: 0.96 }}
                                                className={`rounded-lg border p-3 ${
                                                    c.is_active
                                                        ? 'border-line bg-canvas dark:border-night-line dark:bg-night-900'
                                                        : 'border-line bg-surface-low opacity-60 dark:border-night-line dark:bg-night-800'
                                                }`}
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <p className="truncate text-body-sm font-semibold text-ink dark:text-night-ink">
                                                            {c.name}
                                                        </p>
                                                        <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-variant dark:text-night-variant">
                                                            <Clock className="h-3 w-3" />
                                                            {c.start_time} · {c.duration_minutes} min
                                                        </p>
                                                    </div>
                                                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${categoryStyles[c.category] ?? categoryStyles.other}`}>
                                                        {c.category_label}
                                                    </span>
                                                </div>

                                                {c.trainer && (
                                                    <p className="mt-1 truncate text-xs text-ink-variant dark:text-night-variant">
                                                        with {c.trainer}
                                                    </p>
                                                )}

                                                <div className="mt-2 space-y-1.5">
                                                    <div className="flex items-center justify-between text-xs text-ink-variant dark:text-night-variant">
                                                        <span className="inline-flex items-center gap-1">
                                                            <Users className="h-3 w-3" />
                                                            {c.booked}/{c.capacity}
                                                        </span>
                                                        <span className={c.spots_left === 0 ? 'font-semibold text-red-500' : c.spots_left <= 3 ? 'font-semibold text-amber-500' : ''}>
                                                            {c.spots_left === 0 ? 'Full' : `${c.spots_left} left`}
                                                        </span>
                                                        {c.price != null && c.price > 0 && (
                                                            <span className="font-semibold tabular-nums text-ink dark:text-night-ink">
                                                                {currency} {Number(c.price).toLocaleString()}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-low dark:bg-night-700">
                                                        <div
                                                            className={`h-full rounded-full transition-all ${
                                                                c.spots_left === 0
                                                                    ? 'bg-red-500'
                                                                    : c.spots_left <= 3
                                                                      ? 'bg-amber-500'
                                                                      : 'bg-brand dark:bg-night-primary'
                                                            }`}
                                                            style={{ width: `${Math.min(100, (c.booked / Math.max(1, c.capacity)) * 100)}%` }}
                                                        />
                                                    </div>
                                                </div>

                                                <div className="mt-2.5 flex gap-1.5">
                                                    {canBook && c.is_active && c.spots_left > 0 && (
                                                        <button
                                                            onClick={() => setBookTarget(c)}
                                                            className="flex-1 rounded-md bg-brand px-2 py-1 text-xs font-semibold text-white transition hover:brightness-110 dark:bg-night-primary dark:text-night-950"
                                                        >
                                                            Book
                                                        </button>
                                                    )}
                                                    {canManage && (
                                                        <>
                                                            <button
                                                                onClick={() => openEditor(c)}
                                                                className="rounded-md border border-line p-1 text-ink-variant transition hover:bg-surface-low dark:border-night-line dark:text-night-variant dark:hover:bg-night-700"
                                                                title="Edit class"
                                                            >
                                                                <Pencil className="h-3.5 w-3.5" />
                                                            </button>
                                                            <button
                                                                onClick={() => destroyClass(c)}
                                                                className="rounded-md border border-line p-1 text-red-500 transition hover:bg-red-50 dark:border-night-line dark:hover:bg-red-500/10"
                                                                title="Delete class"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </motion.div>
                                        ))}
                                    </AnimatePresence>
                                    {dayClasses.length === 0 && (
                                        <p className="py-4 text-center text-xs text-ink-variant/60 dark:text-night-variant/50">
                                            Rest day
                                        </p>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Booking modal */}
            <BookSessionModal
                show={!!bookTarget}
                onClose={() => setBookTarget(null)}
                preset={bookTarget ? bookPreset(bookTarget) : null}
                memberOptions={memberOptions}
                isMember={isMember}
                currency={currency}
            />

            {/* Create / edit class modal */}
            <Modal show={!!editing} onClose={() => setEditing(null)} maxWidth="lg">
                <form onSubmit={submitClass} className="p-6">
                    <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                        {editing === 'new' ? 'New class' : 'Edit class'}
                    </h3>
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Class name</label>
                            <input className={inputCls} value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} required />
                            {form.errors.name && <p className="mt-1 text-xs text-red-600">{form.errors.name}</p>}
                        </div>
                        <div>
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Category</label>
                            <select className={inputCls} value={form.data.category} onChange={(e) => form.setData('category', e.target.value)} disabled={!!lockedCategory}>
                                {categories.map((c) => (
                                    <option key={c.key} value={c.key}>{c.label}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Trainer (optional)</label>
                            <select className={inputCls} value={form.data.trainer_id} onChange={(e) => form.setData('trainer_id', e.target.value)}>
                                <option value="">Unassigned</option>
                                {trainerOptions.map((t) => (
                                    <option key={t.id} value={t.id}>{t.name}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Day of week</label>
                            <select className={inputCls} value={form.data.day_of_week} onChange={(e) => form.setData('day_of_week', Number(e.target.value))}>
                                {DAYS.map((d, i) => (
                                    <option key={d} value={i}>{d}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Start time</label>
                            <input type="time" className={inputCls} value={form.data.start_time} onChange={(e) => form.setData('start_time', e.target.value)} required />
                        </div>
                        <div>
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Duration (min)</label>
                            <input type="number" min="15" max="480" step="15" className={inputCls} value={form.data.duration_minutes} onChange={(e) => form.setData('duration_minutes', Number(e.target.value))} />
                        </div>
                        <div>
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Capacity</label>
                            <input type="number" min="1" max="500" className={inputCls} value={form.data.capacity} onChange={(e) => form.setData('capacity', Number(e.target.value))} />
                        </div>
                        <div>
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Price ({currency}, optional)</label>
                            <input type="number" min="0" step="0.01" className={inputCls} value={form.data.price} onChange={(e) => form.setData('price', e.target.value)} placeholder="Members free / pay per class" />
                        </div>
                        <div className="sm:col-span-2">
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Description</label>
                            <textarea className={`${inputCls} min-h-16`} value={form.data.description} onChange={(e) => form.setData('description', e.target.value)} />
                        </div>
                        <label className="flex items-center gap-2 text-body-sm text-ink dark:text-night-ink sm:col-span-2">
                            <input
                                type="checkbox"
                                checked={form.data.is_active}
                                onChange={(e) => form.setData('is_active', e.target.checked)}
                                className="rounded border-line text-brand focus:ring-brand dark:border-night-line"
                            />
                            Active (visible & bookable)
                        </label>
                    </div>
                    <div className="mt-6 flex justify-end gap-2">
                        <button type="button" onClick={() => setEditing(null)} className="rounded-xl border border-line px-4 py-2 text-body-sm font-medium text-ink-variant dark:border-night-line dark:text-night-variant">Cancel</button>
                        <button type="submit" disabled={form.processing} className="rounded-xl bg-brand px-5 py-2 text-body-sm font-semibold text-white disabled:opacity-50 dark:bg-night-primary dark:text-night-950">
                            {form.processing ? 'Saving…' : 'Save class'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Delete confirm modal */}
            <Modal show={!!deleting} onClose={() => setDeleting(null)} maxWidth="sm">
                <div className="p-6">
                    <h3 className="font-headline text-title-md text-ink dark:text-night-ink">Delete class?</h3>
                    <p className="mt-2 text-body-sm text-ink-variant dark:text-night-variant">
                        Remove <span className="font-semibold text-ink dark:text-night-ink">{deleting?.name}</span> from the weekly schedule? Existing booking history will remain.
                    </p>
                    <div className="mt-6 flex justify-end gap-2">
                        <button type="button" onClick={() => setDeleting(null)} className="rounded-xl border border-line px-4 py-2 text-body-sm font-medium text-ink-variant dark:border-night-line dark:text-night-variant">Cancel</button>
                        <button type="button" onClick={confirmDestroy} className="rounded-xl bg-red-600 px-4 py-2 text-body-sm font-semibold text-white hover:bg-red-700">Delete class</button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
