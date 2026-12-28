import Modal from '@/Components/Modal';
import { useForm } from '@inertiajs/react';
import { useEffect } from 'react';

export interface BookPreset {
    type: 'class' | 'private';
    gymClassId?: number;
    trainerProfileId?: number;
    defaultAt?: string; // datetime-local value
    durationMinutes?: number;
    price?: number | null;
    title: string;
}

interface MemberOption {
    id: number;
    name: string;
    member_number?: string | null;
}

interface ClassOption {
    id: number;
    name: string;
    day_name?: string;
    start_time?: string;
    price?: number | null;
}

interface TrainerOption {
    id: number;
    name: string;
    hourly_rate?: number;
    session_minutes?: number;
}

export default function BookSessionModal({
    show,
    onClose,
    preset,
    memberOptions = [],
    classOptions = [],
    trainerOptions = [],
    isMember = false,
    currency = 'MWK',
}: {
    show: boolean;
    onClose: () => void;
    preset: BookPreset | null;
    memberOptions?: MemberOption[];
    classOptions?: ClassOption[];
    trainerOptions?: TrainerOption[];
    isMember?: boolean;
    currency?: string;
}) {
    const form = useForm({
        booking_type: (preset?.type ?? 'class') as 'class' | 'private',
        member_id: '',
        gym_class_id: preset?.gymClassId ?? '',
        trainer_profile_id: preset?.trainerProfileId ?? '',
        scheduled_at: preset?.defaultAt ?? '',
        duration_minutes: preset?.durationMinutes ?? 60,
        notes: '',
    });

    useEffect(() => {
        if (preset) {
            form.setData({
                booking_type: preset.type,
                member_id: '',
                gym_class_id: preset.gymClassId ?? '',
                trainer_profile_id: preset.trainerProfileId ?? '',
                scheduled_at: preset.defaultAt ?? '',
                duration_minutes: preset.durationMinutes ?? 60,
                notes: '',
            });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [preset, show]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.transform((data) => ({
            ...data,
            member_id: data.member_id || undefined,
            gym_class_id: data.gym_class_id || undefined,
            trainer_profile_id: data.trainer_profile_id || undefined,
            duration_minutes: preset?.type === 'private' ? data.duration_minutes : undefined,
        }));
        form.post(route('bookings.store'), {
            preserveScroll: true,
            onSuccess: () => onClose(),
        });
    };

    const inputCls =
        'mt-1 block w-full rounded-lg border border-line bg-white px-3 py-2 text-body-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 dark:border-night-line dark:bg-night-800 dark:text-night-ink';

    const isClass = preset?.type === 'class';
    const showClassPicker = isClass && classOptions.length > 0;
    const showTrainerPicker = !isClass && trainerOptions.length > 0;

    const selectedClass = classOptions.find((c) => String(c.id) === String(form.data.gym_class_id));
    const selectedTrainer = trainerOptions.find((t) => String(t.id) === String(form.data.trainer_profile_id));

    const estimatedPrice = isClass
        ? (selectedClass?.price ?? preset?.price ?? 0)
        : selectedTrainer?.hourly_rate != null
          ? Math.round(selectedTrainer.hourly_rate * (form.data.duration_minutes / 60))
          : preset?.price != null
            ? Math.round(preset.price * (form.data.duration_minutes / 60))
            : 0;

    return (
        <Modal show={show && !!preset} onClose={onClose} maxWidth="md">
            <form onSubmit={submit} className="p-6">
                <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                    Book {isClass ? 'class' : 'private session'}
                </h3>
                <p className="mt-1 text-body-sm text-ink-variant dark:text-night-variant">
                    {isClass ? selectedClass?.name ?? preset?.title : selectedTrainer ? `Private session with ${selectedTrainer.name}` : preset?.title}
                    {estimatedPrice > 0 ? (
                        <span className="ml-1 font-semibold text-ink dark:text-night-ink">
                            · {currency} {estimatedPrice.toLocaleString()}
                        </span>
                    ) : (
                        <span className="ml-1 font-medium text-emerald-600 dark:text-emerald-400">
                            · Included / Free
                        </span>
                    )}
                </p>

                <div className="mt-5 space-y-4">
                    {!isMember && (
                        <div>
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">
                                Member
                            </label>
                            <select
                                className={inputCls}
                                value={form.data.member_id}
                                onChange={(e) => form.setData('member_id', e.target.value)}
                                required
                            >
                                <option value="">Select member…</option>
                                {memberOptions.map((m) => (
                                    <option key={m.id} value={m.id}>
                                        {m.name} {m.member_number ? `· ${m.member_number}` : ''}
                                    </option>
                                ))}
                            </select>
                            <p className="mt-1 text-xs text-ink-variant dark:text-night-variant">
                                Staff bookings are made on behalf of the member.
                            </p>
                            {form.errors.member_id && (
                                <p className="mt-1 text-xs text-red-600">{form.errors.member_id}</p>
                            )}
                        </div>
                    )}

                    {showClassPicker && classOptions.length > 1 && (
                        <div>
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Class</label>
                            <select
                                className={inputCls}
                                value={form.data.gym_class_id}
                                onChange={(e) => form.setData('gym_class_id', e.target.value)}
                                required
                            >
                                {classOptions.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}{c.day_name ? ` · ${c.day_name} ${c.start_time ?? ''}` : ''}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    {showTrainerPicker && trainerOptions.length > 1 && (
                        <div>
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">Trainer</label>
                            <select
                                className={inputCls}
                                value={form.data.trainer_profile_id}
                                onChange={(e) => {
                                    const nextId = e.target.value;
                                    const tr = trainerOptions.find((t) => String(t.id) === nextId);
                                    form.setData((prev) => ({
                                        ...prev,
                                        trainer_profile_id: nextId,
                                        duration_minutes: tr?.session_minutes ?? prev.duration_minutes,
                                    }));
                                }}
                                required
                            >
                                {trainerOptions.map((t) => (
                                    <option key={t.id} value={t.id}>
                                        {t.name}
                                        {t.hourly_rate ? ` · ${currency} ${t.hourly_rate.toLocaleString()}/hr` : ''}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div>
                        <label className="text-body-sm font-medium text-ink dark:text-night-ink">
                            Date & time
                        </label>
                        <input
                            type="datetime-local"
                            className={inputCls}
                            value={form.data.scheduled_at}
                            onChange={(e) => form.setData('scheduled_at', e.target.value)}
                            required
                        />
                        {form.errors.scheduled_at && (
                            <p className="mt-1 text-xs text-red-600">{form.errors.scheduled_at}</p>
                        )}
                        <p className="mt-1 text-xs text-ink-variant dark:text-night-variant">
                            For weekly classes, pick the date of the session you want to book.
                        </p>
                    </div>

                    {!isClass && (
                        <div>
                            <label className="text-body-sm font-medium text-ink dark:text-night-ink">
                                Session length
                            </label>
                            <select
                                className={inputCls}
                                value={form.data.duration_minutes}
                                onChange={(e) => form.setData('duration_minutes', Number(e.target.value))}
                            >
                                {[30, 45, 60, 90, 120].map((m) => (
                                    <option key={m} value={m}>
                                        {m} minutes
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div>
                        <label className="text-body-sm font-medium text-ink dark:text-night-ink">
                            Notes <span className="font-normal text-ink-variant">(optional)</span>
                        </label>
                        <textarea
                            className={`${inputCls} min-h-16`}
                            value={form.data.notes}
                            onChange={(e) => form.setData('notes', e.target.value)}
                            placeholder="Goals, injuries, preferences…"
                        />
                    </div>
                </div>

                <div className="mt-6 flex justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-xl border border-line px-4 py-2 text-body-sm font-medium text-ink-variant hover:bg-surface-low dark:border-night-line dark:text-night-variant dark:hover:bg-night-700"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={form.processing}
                        className="rounded-xl bg-brand px-5 py-2 text-body-sm font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50 dark:bg-night-primary dark:text-night-950"
                    >
                        {form.processing ? 'Booking…' : 'Confirm booking'}
                    </button>
                </div>
            </form>
        </Modal>
    );
}
