import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import BookSessionModal, { BookPreset } from '@/Components/Bookings/BookSessionModal';
import Modal from '@/Components/Modal';
import { PageProps } from '@/types';
import { Head, router, useForm } from '@inertiajs/react';
import { motion } from 'framer-motion';
import {
    CalendarClock,
    Mail,
    Pencil,
    Star,
    UserRound,
} from 'lucide-react';
import { FormEvent, useState } from 'react';

interface TrainerDetail {
    id: number;
    user_id: number;
    name: string;
    email?: string;
    avatar_url?: string | null;
    headline?: string | null;
    bio?: string | null;
    specialties: string[];
    hourly_rate: number;
    session_minutes: number;
    rating_avg: number;
    rating_count: number;
    is_active: boolean;
}

interface Review {
    id: number;
    member_name: string;
    rating: number;
    comment?: string | null;
    created_at: string;
    mine: boolean;
}

type ShowProps = PageProps<{
    trainer: TrainerDetail;
    upcoming: {
        id: number;
        member_name: string;
        member_number?: string | null;
        scheduled_at: string;
        duration_minutes: number;
        price: number;
    }[];
    reviews: Review[];
    ratingBreakdown: Record<string, number>;
    myRating?: number | null;
    myComment?: string;
    canManage: boolean;
    canBook: boolean;
    canRate: boolean;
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

export default function TrainerShow({
    trainer,
    upcoming,
    reviews,
    ratingBreakdown,
    myRating,
    myComment = '',
    canManage,
    canBook,
    canRate,
    isMember,
    memberOptions,
    currency,
}: ShowProps) {
    const [bookOpen, setBookOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [rateOpen, setRateOpen] = useState(false);

    const editForm = useForm({
        headline: trainer.headline ?? '',
        bio: trainer.bio ?? '',
        specialties: trainer.specialties.join(', '),
        hourly_rate: String(trainer.hourly_rate),
        session_minutes: trainer.session_minutes,
        is_active: trainer.is_active,
        avatar: null as File | null,
        _method: 'put',
    });

    const rateForm = useForm({ rating: myRating ?? 5, comment: myComment });

    const submitEdit = (e: FormEvent) => {
        e.preventDefault();
        editForm.transform((d) => ({
            ...d,
            specialties: d.specialties
                ? d.specialties.split(',').map((s) => s.trim()).filter(Boolean)
                : [],
        }));
        editForm.post(route('trainers.update', trainer.id), {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => setEditOpen(false),
            });
    };

    const submitRate = (e: FormEvent) => {
        e.preventDefault();
        rateForm.post(route('trainers.rate', trainer.id), {
            preserveScroll: true,
            onSuccess: () => setRateOpen(false),
        });
    };

    const inputCls =
        'mt-1 block w-full rounded-lg border border-line bg-white px-3 py-2 text-body-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 dark:border-night-line dark:bg-night-800 dark:text-night-ink';

    const maxCount = Math.max(1, ...Object.values(ratingBreakdown).map(Number));

    const bookPreset: BookPreset = {
        type: 'private',
        trainerProfileId: trainer.id,
        title: `Private session with ${trainer.name}`,
        price: trainer.hourly_rate,
        durationMinutes: trainer.session_minutes,
    };

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="font-headline text-headline-sm font-semibold uppercase tracking-wide text-ink dark:text-night-ink">
                            Trainer profile
                        </h2>
                        <p className="mt-0.5 text-body-sm text-ink-variant dark:text-night-variant">
                            {trainer.name} · private sessions & reviews
                        </p>
                    </div>
                    <div className="flex gap-2">
                        {canManage && (
                            <button
                                onClick={() => setEditOpen(true)}
                                className="inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2 text-body-sm font-semibold text-ink-variant transition hover:bg-surface-low dark:border-night-line dark:text-night-variant dark:hover:bg-night-700"
                            >
                                <Pencil className="h-4 w-4" /> Edit profile
                            </button>
                        )}
                        {canBook && trainer.is_active && (
                            <button
                                onClick={() => setBookOpen(true)}
                                className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-body-sm font-semibold text-white shadow-sm transition hover:brightness-110 dark:bg-night-primary dark:text-night-950"
                            >
                                <CalendarClock className="h-4 w-4" /> Book private session
                            </button>
                        )}
                    </div>
                </div>
            }
        >
            <Head title={`Trainer — ${trainer.name}`} />

            <div className="space-y-6 px-4 pb-10 sm:px-8">
                {/* Profile hero */}
                <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="overflow-hidden rounded-xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800"
                >
                    <div className="h-24 bg-gradient-to-r from-brand/80 to-emerald-500/70 dark:from-night-primary/60 dark:to-emerald-500/40" />
                    <div className="px-6 pb-6">
                        <div className="-mt-10 flex flex-wrap items-end gap-5">
                            {trainer.avatar_url ? (
                                <img
                                    src={trainer.avatar_url}
                                    alt={trainer.name}
                                    className="h-24 w-24 rounded-2xl border-4 border-white object-cover shadow-md dark:border-night-800"
                                />
                            ) : (
                                <span className="flex h-24 w-24 items-center justify-center rounded-2xl border-4 border-white bg-brand/10 text-brand shadow-md dark:border-night-800 dark:bg-night-primary/15 dark:text-night-primary">
                                    <UserRound className="h-11 w-11" />
                                </span>
                            )}
                            <div className="min-w-0 flex-1 pb-1">
                                <div className="flex flex-wrap items-center gap-3">
                                    <h3 className="font-headline text-headline-md font-bold text-ink dark:text-night-ink">
                                        {trainer.name}
                                    </h3>
                                    {!trainer.is_active && (
                                        <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-600 ring-1 ring-red-600/20 dark:bg-red-500/10 dark:text-red-400">
                                            Inactive
                                        </span>
                                    )}
                                </div>
                                {trainer.headline && (
                                    <p className="text-body-md text-ink-variant dark:text-night-variant">{trainer.headline}</p>
                                )}
                                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-body-sm text-ink-variant dark:text-night-variant">
                                    {trainer.email && (
                                        <span className="inline-flex items-center gap-1.5">
                                            <Mail className="h-3.5 w-3.5" /> {trainer.email}
                                        </span>
                                    )}
                                    <span className="font-semibold tabular-nums text-ink dark:text-night-ink">
                                        {currency} {trainer.hourly_rate.toLocaleString()}/hr
                                    </span>
                                    <span>{trainer.session_minutes}-min sessions</span>
                                </div>
                            </div>
                            <div className="pb-1 text-center">
                                <p className="font-headline text-headline-lg font-bold tabular-nums text-ink dark:text-night-ink">
                                    {trainer.rating_avg > 0 ? trainer.rating_avg.toFixed(1) : '—'}
                                </p>
                                <Stars value={trainer.rating_avg} size="h-4 w-4" />
                                <p className="mt-0.5 text-xs text-ink-variant dark:text-night-variant">
                                    {trainer.rating_count} review{trainer.rating_count === 1 ? '' : 's'}
                                </p>
                            </div>
                        </div>

                        {trainer.specialties.length > 0 && (
                            <div className="mt-4 flex flex-wrap gap-1.5">
                                {trainer.specialties.map((s) => (
                                    <span key={s} className="rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold text-brand dark:bg-night-primary/15 dark:text-night-primary">
                                        {s}
                                    </span>
                                ))}
                            </div>
                        )}
                        {trainer.bio && (
                            <p className="mt-4 max-w-3xl text-body-md leading-relaxed text-ink-variant dark:text-night-variant">
                                {trainer.bio}
                            </p>
                        )}
                    </div>
                </motion.div>

                <div className="grid gap-4 lg:grid-cols-3">
                    {/* Upcoming sessions */}
                    <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.08 }}
                        className="rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800 lg:col-span-2"
                    >
                        <h4 className="mb-3 font-headline text-title-md text-ink dark:text-night-ink">
                            Upcoming private sessions
                        </h4>
                        {upcoming.length === 0 ? (
                            <p className="py-6 text-center text-body-sm text-ink-variant dark:text-night-variant">
                                No upcoming sessions booked.
                            </p>
                        ) : (
                            <ul className="divide-y divide-line dark:divide-night-line">
                                {upcoming.map((b) => (
                                    <li key={b.id} className="flex items-center justify-between py-3">
                                        <div>
                                            <p className="text-body-sm font-semibold text-ink dark:text-night-ink">
                                                {b.member_name}
                                                {b.member_number && (
                                                    <span className="ml-2 font-normal text-ink-variant dark:text-night-variant">
                                                        {b.member_number}
                                                    </span>
                                                )}
                                            </p>
                                            <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                                {b.scheduled_at} · {b.duration_minutes} min
                                            </p>
                                        </div>
                                        <span className="text-body-sm font-semibold tabular-nums text-ink dark:text-night-ink">
                                            {currency} {b.price.toLocaleString()}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </motion.div>

                    {/* Rating breakdown */}
                    <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.12 }}
                        className="rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800"
                    >
                        <div className="mb-3 flex items-center justify-between">
                            <h4 className="font-headline text-title-md text-ink dark:text-night-ink">Rating</h4>
                            {canRate && (
                                <button
                                    onClick={() => setRateOpen(true)}
                                    className="text-body-sm font-semibold text-brand hover:underline dark:text-night-primary"
                                >
                                    {myRating ? 'Update my rating' : 'Rate trainer'}
                                </button>
                            )}
                        </div>
                        {[5, 4, 3, 2, 1].map((star) => {
                            const count = Number(ratingBreakdown[String(star)] ?? 0);
                            return (
                                <div key={star} className="mb-1.5 flex items-center gap-2 text-body-sm">
                                    <span className="w-6 tabular-nums text-ink-variant dark:text-night-variant">{star}★</span>
                                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-low dark:bg-night-700">
                                        <div
                                            className="h-full rounded-full bg-amber-400"
                                            style={{ width: `${(count / maxCount) * 100}%` }}
                                        />
                                    </div>
                                    <span className="w-8 text-right tabular-nums text-ink-variant dark:text-night-variant">{count}</span>
                                </div>
                            );
                        })}
                    </motion.div>
                </div>

                {/* Reviews */}
                <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.16 }}
                    className="rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800"
                >
                    <h4 className="mb-4 font-headline text-title-md text-ink dark:text-night-ink">
                        Member reviews
                    </h4>
                    {reviews.length === 0 ? (
                        <p className="py-4 text-center text-body-sm text-ink-variant dark:text-night-variant">
                            No reviews yet — be the first to rate after a session.
                        </p>
                    ) : (
                        <ul className="space-y-4">
                            {reviews.map((r) => (
                                <li key={r.id} className="flex gap-3">
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-body-sm font-bold text-brand dark:bg-night-primary/15 dark:text-night-primary">
                                        {r.member_name.charAt(0)}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <p className="text-body-sm font-semibold text-ink dark:text-night-ink">
                                                {r.member_name}
                                                {r.mine && (
                                                    <span className="ml-2 rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-brand dark:bg-night-primary/15 dark:text-night-primary">
                                                        You
                                                    </span>
                                                )}
                                            </p>
                                            <Stars value={r.rating} size="h-3.5 w-3.5" />
                                            <span className="text-xs text-ink-variant dark:text-night-variant">{r.created_at}</span>
                                        </div>
                                        {r.comment && (
                                            <p className="mt-1 text-body-sm text-ink-variant dark:text-night-variant">{r.comment}</p>
                                        )}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </motion.div>
            </div>

            <BookSessionModal
                show={bookOpen}
                onClose={() => setBookOpen(false)}
                preset={bookPreset}
                memberOptions={memberOptions}
                isMember={isMember}
                currency={currency}
            />

            {/* Edit profile */}
            <Modal show={editOpen} onClose={() => setEditOpen(false)} maxWidth="lg">
                <form onSubmit={submitEdit} className="p-6">
                    <h3 className="font-headline text-title-md text-ink dark:text-night-ink">Edit trainer profile</h3>
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                        <div>
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Headline</label>
                            <input className={inputCls} value={editForm.data.headline} onChange={(e) => editForm.setData('headline', e.target.value)} />
                        </div>
                        <div>
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Hourly rate ({currency})</label>
                            <input type="number" min="0" step="0.01" className={inputCls} value={editForm.data.hourly_rate} onChange={(e) => editForm.setData('hourly_rate', e.target.value)} />
                        </div>
                        <div>
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Session length (min)</label>
                            <input type="number" min="15" max="480" step="15" className={inputCls} value={editForm.data.session_minutes} onChange={(e) => editForm.setData('session_minutes', Number(e.target.value))} />
                        </div>
                        <div>
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Specialties (comma separated)</label>
                            <input className={inputCls} value={editForm.data.specialties} onChange={(e) => editForm.setData('specialties', e.target.value)} />
                        </div>
                        <div className="sm:col-span-2">
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Bio</label>
                            <textarea className={`${inputCls} min-h-20`} value={editForm.data.bio} onChange={(e) => editForm.setData('bio', e.target.value)} />
                        </div>
                        <div className="sm:col-span-2">
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Avatar photo</label>
                            <input
                                type="file"
                                accept="image/*"
                                className="mt-1 block w-full text-body-sm text-ink-variant file:mr-3 file:rounded-lg file:border-0 file:bg-brand/10 file:px-3 file:py-1.5 file:text-body-sm file:font-medium file:text-brand dark:text-night-variant dark:file:bg-night-primary/15 dark:file:text-night-primary"
                                onChange={(e) => editForm.setData('avatar', e.target.files?.[0] ?? null)}
                            />
                        </div>
                        <label className="flex items-center gap-2 text-body-sm text-ink dark:text-night-ink sm:col-span-2">
                            <input
                                type="checkbox"
                                checked={editForm.data.is_active}
                                onChange={(e) => editForm.setData('is_active', e.target.checked)}
                                className="rounded border-line text-brand focus:ring-brand dark:border-night-line"
                            />
                            Profile active (visible & bookable)
                        </label>
                    </div>
                    <div className="mt-6 flex justify-end gap-2">
                        <button type="button" onClick={() => setEditOpen(false)} className="rounded-xl border border-line px-4 py-2 text-body-sm font-medium text-ink-variant dark:border-night-line dark:text-night-variant">Cancel</button>
                        <button type="submit" disabled={editForm.processing} className="rounded-xl bg-brand px-5 py-2 text-body-sm font-semibold text-white disabled:opacity-50 dark:bg-night-primary dark:text-night-950">
                            {editForm.processing ? 'Saving…' : 'Save changes'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Rate modal */}
            <Modal show={rateOpen} onClose={() => setRateOpen(false)} maxWidth="sm">
                <form onSubmit={submitRate} className="p-6">
                    <h3 className="font-headline text-title-md text-ink dark:text-night-ink">Rate {trainer.name}</h3>
                    <div className="mt-4">
                        <label className="text-body-sm font-medium text-ink dark:text-night-ink">Your rating</label>
                        <div className="mt-2 flex gap-1">
                            {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                    key={star}
                                    type="button"
                                    onClick={() => rateForm.setData('rating', star)}
                                    className="p-1"
                                >
                                    <Star
                                        className={`h-8 w-8 ${
                                            star <= rateForm.data.rating
                                                ? 'fill-amber-400 text-amber-400'
                                                : 'text-line dark:text-night-line'
                                        }`}
                                    />
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="mt-4">
                        <label className="text-body-sm font-medium text-ink dark:text-night-ink">Comment (optional)</label>
                        <textarea
                            className={`${inputCls} min-h-20`}
                            value={rateForm.data.comment}
                            onChange={(e) => rateForm.setData('comment', e.target.value)}
                            placeholder="How was your session?"
                        />
                    </div>
                    <div className="mt-6 flex justify-end gap-2">
                        <button type="button" onClick={() => setRateOpen(false)} className="rounded-xl border border-line px-4 py-2 text-body-sm font-medium text-ink-variant dark:border-night-line dark:text-night-variant">Cancel</button>
                        <button type="submit" disabled={rateForm.processing} className="rounded-xl bg-brand px-5 py-2 text-body-sm font-semibold text-white disabled:opacity-50 dark:bg-night-primary dark:text-night-950">
                            {rateForm.processing ? 'Submitting…' : 'Submit rating'}
                        </button>
                    </div>
                </form>
            </Modal>
        </AuthenticatedLayout>
    );
}
