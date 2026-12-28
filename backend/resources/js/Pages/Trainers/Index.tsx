import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import BookSessionModal, { BookPreset } from '@/Components/Bookings/BookSessionModal';
import Modal from '@/Components/Modal';
import { PageProps } from '@/types';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { motion } from 'framer-motion';
import {
    CalendarClock,
    Dumbbell,
    Plus,
    Search,
    Star,
    UserRound,
} from 'lucide-react';
import { FormEvent, useState } from 'react';

interface TrainerCard {
    id: number;
    user_id: number;
    name: string;
    email?: string;
    avatar_url?: string | null;
    headline?: string | null;
    specialties: string[];
    hourly_rate: number;
    session_minutes: number;
    rating_avg: number;
    rating_count: number;
    is_active: boolean;
    upcoming_sessions: number;
    my_rating?: number | null;
}

interface TrainerUserOption {
    id: number;
    name: string;
    email: string;
}

type TrainersProps = PageProps<{
    trainers: TrainerCard[];
    trainerUsers: TrainerUserOption[];
    specialties: string[];
    filters: { q?: string; specialty?: string };
    canManage: boolean;
    canBook: boolean;
    isMember: boolean;
    memberOptions: { id: number; name: string; member_number?: string | null }[];
    currency: string;
}>;

function Stars({ value, size = 'h-4 w-4' }: { value: number; size?: string }) {
    return (
        <span className="inline-flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map((i) => (
                <Star
                    key={i}
                    className={`${size} ${
                        i <= Math.round(value)
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-line dark:text-night-line'
                    }`}
                />
            ))}
        </span>
    );
}

export default function TrainersIndex({
    trainers,
    trainerUsers,
    specialties,
    filters,
    canManage,
    canBook,
    isMember,
    memberOptions,
    currency,
}: TrainersProps) {
    const [bookTarget, setBookTarget] = useState<TrainerCard | null>(null);
    const [showCreate, setShowCreate] = useState(false);

    const createForm = useForm({
        user_id: '',
        headline: '',
        bio: '',
        specialties: '',
        hourly_rate: '',
        session_minutes: 60,
        avatar: null as File | null,
    });

    const applyFilters = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        router.get(
            route('trainers.index'),
            {
                q: data.get('q') || undefined,
                specialty: data.get('specialty') || undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const submitCreate = (e: FormEvent) => {
        e.preventDefault();
        createForm.transform((d) => ({
            ...d,
            specialties: d.specialties
                ? d.specialties.split(',').map((s) => s.trim()).filter(Boolean)
                : [],
        }));
        createForm.post(route('trainers.store'), {
                forceFormData: true,
                onSuccess: () => {
                    setShowCreate(false);
                    createForm.reset();
                },
            });
    };

    const inputCls =
        'mt-1 block w-full rounded-lg border border-line bg-white px-3 py-2 text-body-sm text-ink placeholder:text-ink-variant focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 dark:border-night-line dark:bg-night-800 dark:text-night-ink dark:placeholder:text-night-variant';

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="font-headline text-headline-sm font-semibold uppercase tracking-wide text-ink dark:text-night-ink">
                            Trainers
                        </h2>
                        <p className="mt-0.5 text-body-sm text-ink-variant dark:text-night-variant">
                            {trainers.length} trainer{trainers.length === 1 ? '' : 's'} · profiles, ratings & private sessions
                        </p>
                    </div>
                    {canManage && trainerUsers.length > 0 && (
                        <button
                            onClick={() => setShowCreate(true)}
                            className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-body-sm font-semibold text-white shadow-sm transition hover:brightness-110 dark:bg-night-primary dark:text-night-950"
                        >
                            <Plus className="h-4 w-4" /> Add trainer profile
                        </button>
                    )}
                </div>
            }
        >
            <Head title="Trainers" />

            <div className="space-y-6 px-4 pb-10 sm:px-8">
                {/* Filters */}
                <motion.form
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    onSubmit={applyFilters}
                    className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white p-3 shadow-sm dark:border-night-line dark:bg-night-800"
                >
                    <div className="relative min-w-56 flex-1">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-variant" />
                        <input
                            name="q"
                            defaultValue={filters.q}
                            placeholder="Search trainers…"
                            className="w-full rounded-lg border border-line bg-canvas py-2 pl-9 pr-3 text-body-sm text-ink focus:border-brand focus:outline-none dark:border-night-line dark:bg-night-900 dark:text-night-ink"
                        />
                    </div>
                    <select
                        name="specialty"
                        defaultValue={filters.specialty ?? ''}
                        className="rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm text-ink dark:border-night-line dark:bg-night-900 dark:text-night-ink"
                    >
                        <option value="">All specialties</option>
                        {specialties.map((s) => (
                            <option key={s} value={s}>{s}</option>
                        ))}
                    </select>
                    <button
                        type="submit"
                        className="rounded-lg bg-brand px-4 py-2 text-body-sm font-semibold text-white dark:bg-night-primary dark:text-night-950"
                    >
                        Filter
                    </button>
                </motion.form>

                {/* Trainer grid */}
                {trainers.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-line p-12 text-center text-ink-variant dark:border-night-line dark:text-night-variant">
                        No trainer profiles yet.{canManage ? ' Add one to get started.' : ''}
                    </div>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {trainers.map((t, i) => (
                            <motion.div
                                key={t.id}
                                initial={{ opacity: 0, y: 14 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.3, delay: i * 0.05 }}
                                className="flex flex-col rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800"
                            >
                                <div className="flex items-start gap-4">
                                    {t.avatar_url ? (
                                        <img
                                            src={t.avatar_url}
                                            alt={t.name}
                                            className="h-14 w-14 rounded-full object-cover ring-2 ring-line dark:ring-night-line"
                                        />
                                    ) : (
                                        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand/10 text-brand dark:bg-night-primary/15 dark:text-night-primary">
                                            <UserRound className="h-7 w-7" />
                                        </span>
                                    )}
                                    <div className="min-w-0 flex-1">
                                        <Link
                                            href={route('trainers.show', t.id)}
                                            className="font-headline text-title-md font-semibold text-ink hover:text-brand dark:text-night-ink dark:hover:text-night-primary"
                                        >
                                            {t.name}
                                        </Link>
                                        {t.headline && (
                                            <p className="truncate text-body-sm text-ink-variant dark:text-night-variant">
                                                {t.headline}
                                            </p>
                                        )}
                                        <div className="mt-1 flex items-center gap-2">
                                            <Stars value={t.rating_avg} />
                                            <span className="text-body-sm tabular-nums text-ink-variant dark:text-night-variant">
                                                {t.rating_avg > 0 ? t.rating_avg.toFixed(1) : '—'} ({t.rating_count})
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {t.specialties.length > 0 && (
                                    <div className="mt-3 flex flex-wrap gap-1.5">
                                        {t.specialties.slice(0, 4).map((s) => (
                                            <span
                                                key={s}
                                                className="rounded-full bg-surface-low px-2.5 py-0.5 text-xs font-medium text-ink-variant dark:bg-night-700 dark:text-night-variant"
                                            >
                                                {s}
                                            </span>
                                        ))}
                                        {t.specialties.length > 4 && (
                                            <span className="rounded-full bg-surface-low px-2.5 py-0.5 text-xs text-ink-variant dark:bg-night-700 dark:text-night-variant">
                                                +{t.specialties.length - 4}
                                            </span>
                                        )}
                                    </div>
                                )}

                                <div className="mt-4 flex items-center justify-between border-t border-line pt-3 dark:border-night-line">
                                    <div className="text-body-sm">
                                        <span className="font-semibold tabular-nums text-ink dark:text-night-ink">
                                            {currency} {t.hourly_rate.toLocaleString()}
                                        </span>
                                        <span className="text-ink-variant dark:text-night-variant"> /hr</span>
                                        <span className="mx-1.5 text-line dark:text-night-line">·</span>
                                        <span className="inline-flex items-center gap-1 text-ink-variant dark:text-night-variant">
                                            <CalendarClock className="h-3.5 w-3.5" />
                                            {t.upcoming_sessions} upcoming
                                        </span>
                                    </div>
                                </div>

                                <div className="mt-3 flex gap-2">
                                    <Link
                                        href={route('trainers.show', t.id)}
                                        className="flex-1 rounded-lg border border-line px-3 py-1.5 text-center text-body-sm font-medium text-ink-variant transition hover:bg-surface-low dark:border-night-line dark:text-night-variant dark:hover:bg-night-700"
                                    >
                                        View profile
                                    </Link>
                                    {canBook && t.is_active && (
                                        <button
                                            onClick={() => setBookTarget(t)}
                                            className="flex-1 rounded-lg bg-brand px-3 py-1.5 text-body-sm font-semibold text-white transition hover:brightness-110 dark:bg-night-primary dark:text-night-950"
                                        >
                                            Book session
                                        </button>
                                    )}
                                </div>
                            </motion.div>
                        ))}
                    </div>
                )}
            </div>

            {/* Booking modal */}
            <BookSessionModal
                show={!!bookTarget}
                onClose={() => setBookTarget(null)}
                preset={
                    bookTarget
                        ? {
                              type: 'private',
                              trainerProfileId: bookTarget.id,
                              title: `Private session with ${bookTarget.name}`,
                              price: bookTarget.hourly_rate,
                              durationMinutes: bookTarget.session_minutes,
                          }
                        : null
                }
                memberOptions={memberOptions}
                isMember={isMember}
                currency={currency}
            />

            {/* Create trainer profile modal */}
            <Modal show={showCreate} onClose={() => setShowCreate(false)} maxWidth="lg">
                <form onSubmit={submitCreate} className="p-6">
                    <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                        New trainer profile
                    </h3>
                    <p className="mt-1 text-body-sm text-ink-variant dark:text-night-variant">
                        Link a trainer account to a public profile with pricing & specialties.
                    </p>
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Trainer account</label>
                            <select
                                className={inputCls}
                                value={createForm.data.user_id}
                                onChange={(e) => createForm.setData('user_id', e.target.value)}
                                required
                            >
                                <option value="">Select…</option>
                                {trainerUsers.map((u) => (
                                    <option key={u.id} value={u.id}>{u.name} · {u.email}</option>
                                ))}
                            </select>
                            {createForm.errors.user_id && (
                                <p className="mt-1 text-xs text-red-600">{createForm.errors.user_id}</p>
                            )}
                        </div>
                        <div>
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Headline</label>
                            <input className={inputCls} value={createForm.data.headline} onChange={(e) => createForm.setData('headline', e.target.value)} placeholder="e.g. Strength & conditioning coach" />
                        </div>
                        <div>
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Hourly rate ({currency})</label>
                            <input type="number" min="0" step="0.01" className={inputCls} value={createForm.data.hourly_rate} onChange={(e) => createForm.setData('hourly_rate', e.target.value)} required />
                        </div>
                        <div>
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Session length (min)</label>
                            <input type="number" min="15" max="480" step="15" className={inputCls} value={createForm.data.session_minutes} onChange={(e) => createForm.setData('session_minutes', Number(e.target.value))} />
                        </div>
                        <div>
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Specialties (comma separated)</label>
                            <input className={inputCls} value={createForm.data.specialties} onChange={(e) => createForm.setData('specialties', e.target.value)} placeholder="Weight loss, Hypertrophy, Boxing" />
                        </div>
                        <div className="sm:col-span-2">
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Bio</label>
                            <textarea className={`${inputCls} min-h-20`} value={createForm.data.bio} onChange={(e) => createForm.setData('bio', e.target.value)} />
                        </div>
                        <div className="sm:col-span-2">
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Avatar photo</label>
                            <input
                                type="file"
                                accept="image/*"
                                className="mt-1 block w-full text-body-sm text-ink-variant file:mr-3 file:rounded-lg file:border-0 file:bg-brand/10 file:px-3 file:py-1.5 file:text-body-sm file:font-medium file:text-brand dark:text-night-variant dark:file:bg-night-primary/15 dark:file:text-night-primary"
                                onChange={(e) => createForm.setData('avatar', e.target.files?.[0] ?? null)}
                            />
                        </div>
                    </div>
                    <div className="mt-6 flex justify-end gap-2">
                        <button type="button" onClick={() => setShowCreate(false)} className="rounded-xl border border-line px-4 py-2 text-body-sm font-medium text-ink-variant dark:border-night-line dark:text-night-variant">Cancel</button>
                        <button type="submit" disabled={createForm.processing} className="rounded-xl bg-brand px-5 py-2 text-body-sm font-semibold text-white disabled:opacity-50 dark:bg-night-primary dark:text-night-950">
                            {createForm.processing ? 'Saving…' : 'Create profile'}
                        </button>
                    </div>
                </form>
            </Modal>
        </AuthenticatedLayout>
    );
}
