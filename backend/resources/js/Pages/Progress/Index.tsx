import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import StatusBadge from '@/Components/StatusBadge';
import TextInput from '@/Components/TextInput';
import { PageProps, User } from '@/types';
import { hasAnyRole } from '@/roles';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { FormEvent, useMemo, useState } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
type ProgressProps = PageProps<{
    members: {
        id: number;
        member_number: string;
        first_name: string;
        last_name: string;
    }[];
    member: any;
}>;

const date = (value?: string | null) =>
    value ? new Date(value).toLocaleDateString() : '—';
const today = new Date().toISOString().slice(0, 10);

export default function ProgressIndex({ members, member }: ProgressProps) {
    const goalForm = useForm({
        member_id: member?.id ?? '',
        goal: '',
        baseline: '',
        target: '',
        starts_on: today,
        target_on: '',
        notes: '',
    });

    const entryForm = useForm({
        member_id: member?.id ?? '',
        measured_on: today,
        metric: 'weight',
        value: '',
        unit: 'kg',
        notes: '',
    });

    const reportForm = useForm({
        member_id: member?.id ?? '',
        period_type: 'weekly',
        period_start: today,
        trainer_comment: '',
    });

    const user = usePage().props.auth.user as User;
    const canApprove = hasAnyRole(user, 'admin', 'owner', 'manager');

    const selectMember = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        router.get(
            route('progress.index'),
            { member_id: data.get('member_id') },
            { preserveState: true, replace: true },
        );
    };

    const submitGoal = (event: FormEvent) => {
        event.preventDefault();
        goalForm.post(route('progress.goals.store'), { preserveScroll: true });
    };

    const submitEntry = (event: FormEvent) => {
        event.preventDefault();
        entryForm.post(route('progress.entries.store'), { preserveScroll: true });
    };

    const submitReport = (event: FormEvent) => {
        event.preventDefault();
        reportForm.post(route('progress.reports.store'), { preserveScroll: true });
    };

    const approveReport = (reportId: number) => {
        router.post(route('progress.reports.approve', reportId), {}, { preserveScroll: true });
    };

    const sendReport = (reportId: number) => {
        router.post(route('progress.reports.send', reportId), {}, { preserveScroll: true });
    };

    const entries = [...(member?.progress_entries ?? [])].sort(
        (a: any, b: any) =>
            new Date(b.measured_on).getTime() - new Date(a.measured_on).getTime(),
    );

    const [chartMetric, setChartMetric] = useState('');
    const metricOptions = useMemo(
        () => [...new Set<string>(['weight', 'body_fat', 'waist', 'chest', 'arms', 'strength', 'endurance', 'other', ...entries.map((e: any) => e.metric)])],
        [entries],
    );
    const activeMetric = chartMetric || metricOptions[0] || '';
    const chartPoints = useMemo(() => {
        return entries
            .filter((e: any) => e.metric === activeMetric)
            .map((e: any) => ({ date: e.measured_on, value: parseFloat(e.value), unit: e.unit }))
            .filter((p: any) => !Number.isNaN(p.value))
            .sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());
    }, [entries, activeMetric]);

    const chartSvg = (() => {
        if (chartPoints.length < 2) return null;
        const W = 320, H = 90, PAD = 8;
        const values = chartPoints.map((p: any) => p.value);
        const min = Math.min(...values), max = Math.max(...values);
        const span = max - min || 1;
        const stepX = (W - PAD * 2) / (chartPoints.length - 1);
        const pts = chartPoints.map((p: any, i: number) => {
            const x = PAD + i * stepX;
            const y = PAD + (H - PAD * 2) * (1 - (p.value - min) / span);
            return `${x},${y}`;
        });
        return { points: pts.join(' '), min, max, unit: chartPoints[0].unit };
    })();

    return (
        <AuthenticatedLayout
            header={
                <h2 className="font-headline text-headline-sm uppercase tracking-wide text-ink dark:text-night-ink">
                    Client progress
                </h2>
            }
        >
            <Head title="Progress" />

            <div className="py-8">
                <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
                    <form
                        onSubmit={selectMember}
                        className="flex flex-col gap-3 rounded-lg bg-white p-4 shadow-sm ring-1 ring-gray-200 sm:flex-row sm:items-end"
                    >
                        <div className="flex-1">
                            <InputLabel value="Client" />
                            <select
                                name="member_id"
                                defaultValue={member?.id ?? ''}
                                className="mt-1 w-full rounded-md border-gray-300 text-sm"
                            >
                                <option value="">Select a client</option>
                                {members.map((option) => (
                                    <option key={option.id} value={option.id}>
                                        {option.first_name} {option.last_name} ·{' '}
                                        {option.member_number}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <button className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white">
                            Load progress
                        </button>
                    </form>

                    {!member ? (
                        <div className="rounded-lg bg-white p-10 text-center text-gray-500 shadow-sm ring-1 ring-gray-200">
                            Select a client to view goals, measurements and reports.
                        </div>
                    ) : (
                        <>
                            <div className="grid gap-6 lg:grid-cols-3">
                                <section className="rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200">
                                    <h3 className="mb-4 font-semibold text-gray-900">
                                        {member.first_name} {member.last_name}
                                    </h3>
                                    <dl className="space-y-2 text-sm">
                                        <div className="flex justify-between">
                                            <dt className="text-gray-500">Member no.</dt>
                                            <dd>{member.member_number}</dd>
                                        </div>
                                        <div className="flex justify-between">
                                            <dt className="text-gray-500">Status</dt>
                                            <dd>
                                                <StatusBadge status={member.status} />
                                            </dd>
                                        </div>
                                    </dl>
                                </section>

                                <section className="rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200 lg:col-span-2">
                                    <h3 className="mb-4 font-semibold text-gray-900">Goals</h3>
                                    <div className="space-y-2">
                                        {(member.progress_goals ?? []).length === 0 && (
                                            <p className="text-sm text-gray-500">No goals recorded.</p>
                                        )}
                                        {(member.progress_goals ?? []).map((goal: any) => (
                                            <div
                                                key={goal.id}
                                                className="rounded-md border border-gray-100 p-3 text-sm"
                                            >
                                                <div className="flex items-center justify-between">
                                                    <span className="font-medium">{goal.goal}</span>
                                                    <StatusBadge status={goal.status} />
                                                </div>
                                                <p className="mt-1 text-xs text-gray-500">
                                                    Baseline {goal.baseline ?? '—'} · Target{' '}
                                                    {goal.target ?? '—'} · Due {date(goal.target_on)}
                                                </p>
                                                {goal.notes && (
                                                    <p className="mt-1 text-xs text-gray-500">{goal.notes}</p>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </section>
                            </div>

                            <section className="rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200">
                                <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                                    <div>
                                        <h3 className="font-semibold text-gray-900">Progress reports</h3>
                                        <p className="text-sm text-gray-500">
                                            Generate a weekly or monthly report, approve it, then queue WhatsApp delivery.
                                        </p>
                                    </div>
                                    <form onSubmit={submitReport} className="grid gap-3 sm:grid-cols-4">
                                        <select
                                            className="rounded-md border-gray-300 text-sm"
                                            value={reportForm.data.period_type}
                                            onChange={(e) => reportForm.setData('period_type', e.target.value)}
                                        >
                                            <option value="weekly">Weekly</option>
                                            <option value="monthly">Monthly</option>
                                        </select>
                                        <input
                                            type="date"
                                            className="rounded-md border-gray-300 text-sm"
                                            value={reportForm.data.period_start}
                                            onChange={(e) => reportForm.setData('period_start', e.target.value)}
                                        />
                                        <input
                                            type="text"
                                            placeholder="Coach note"
                                            className="rounded-md border-gray-300 text-sm"
                                            value={reportForm.data.trainer_comment}
                                            onChange={(e) => reportForm.setData('trainer_comment', e.target.value)}
                                        />
                                        <PrimaryButton disabled={reportForm.processing}>
                                            Generate draft
                                        </PrimaryButton>
                                    </form>
                                </div>

                                <div className="space-y-2">
                                    {(member.progress_reports ?? []).length === 0 && (
                                        <p className="text-sm text-gray-500">No reports generated.</p>
                                    )}
                                    {[...(member.progress_reports ?? [])]
                                        .sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                                        .map((report: any) => (
                                            <div
                                                key={report.id}
                                                className="flex flex-col gap-3 rounded-md border border-gray-100 p-3 sm:flex-row sm:items-center sm:justify-between"
                                            >
                                                <div>
                                                    <p className="font-medium text-gray-900">
                                                        {report.period_type} report · {date(report.period_start)} – {date(report.period_end)}
                                                    </p>
                                                    <p className="text-xs text-gray-500">
                                                        {report.trainer_comment ?? 'No coach note'}
                                                    </p>
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    <StatusBadge status={report.status} />
                                                    <a
                                                        href={route('progress.reports.pdf', report.id)}
                                                        className="text-xs text-gray-600 hover:underline"
                                                    >
                                                        PDF
                                                    </a>
                                                    {canApprove && report.status === 'draft' && (
                                                        <button
                                                            onClick={() => approveReport(report.id)}
                                                            className="rounded-md bg-gray-900 px-3 py-1.5 text-xs font-medium text-white"
                                                        >
                                                            Approve
                                                        </button>
                                                    )}
                                                    {report.status === 'approved' && (
                                                        <button
                                                            onClick={() => sendReport(report.id)}
                                                            className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white"
                                                        >
                                                            Send WhatsApp
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                </div>
                            </section>

                            <div className="grid gap-6 lg:grid-cols-3">
                                <form
                                    onSubmit={submitGoal}
                                    className="space-y-4 rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200"
                                >
                                    <h3 className="font-semibold text-gray-900">Add goal</h3>
                                    <div>
                                        <InputLabel value="Goal" />
                                        <TextInput
                                            className="mt-1 w-full"
                                            value={goalForm.data.goal}
                                            onChange={(e) => goalForm.setData('goal', e.target.value)}
                                        />
                                        <InputError message={goalForm.errors.goal} />
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <InputLabel value="Baseline" />
                                            <TextInput
                                                className="mt-1 w-full"
                                                value={goalForm.data.baseline}
                                                onChange={(e) => goalForm.setData('baseline', e.target.value)}
                                            />
                                        </div>
                                        <div>
                                            <InputLabel value="Target" />
                                            <TextInput
                                                className="mt-1 w-full"
                                                value={goalForm.data.target}
                                                onChange={(e) => goalForm.setData('target', e.target.value)}
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <InputLabel value="Starts" />
                                            <TextInput
                                                className="mt-1 w-full"
                                                type="date"
                                                value={goalForm.data.starts_on}
                                                onChange={(e) => goalForm.setData('starts_on', e.target.value)}
                                            />
                                        </div>
                                        <div>
                                            <InputLabel value="Target date" />
                                            <TextInput
                                                className="mt-1 w-full"
                                                type="date"
                                                value={goalForm.data.target_on}
                                                onChange={(e) => goalForm.setData('target_on', e.target.value)}
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <InputLabel value="Notes (optional)" />
                                        <textarea
                                            className="mt-1 w-full rounded-md border-gray-300 text-sm"
                                            rows={2}
                                            value={goalForm.data.notes}
                                            onChange={(e) => goalForm.setData('notes', e.target.value)}
                                        />
                                        <InputError message={goalForm.errors.notes} />
                                    </div>
                                    <PrimaryButton disabled={goalForm.processing} className="w-full">
                                        Save goal
                                    </PrimaryButton>
                                </form>

                                <form
                                    onSubmit={submitEntry}
                                    className="space-y-4 rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200"
                                >
                                    <h3 className="font-semibold text-gray-900">Add measurement</h3>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <InputLabel value="Date" />
                                            <TextInput
                                                className="mt-1 w-full"
                                                type="date"
                                                value={entryForm.data.measured_on}
                                                onChange={(e) => entryForm.setData('measured_on', e.target.value)}
                                            />
                                        </div>
                                        <div>
                                            <InputLabel value="Metric" />
                                            <TextInput
                                                className="mt-1 w-full"
                                                list="metric-options"
                                                placeholder="e.g. weight, waist, bench_press"
                                                value={entryForm.data.metric}
                                                onChange={(e) => entryForm.setData('metric', e.target.value)}
                                            />
                                            <datalist id="metric-options">
                                                {metricOptions.map((metric) => (
                                                    <option key={metric} value={metric} />
                                                ))}
                                            </datalist>
                                            <InputError message={entryForm.errors.metric} />
                                        </div>
                                        <div>
                                            <InputLabel value="Value" />
                                            <TextInput
                                                className="mt-1 w-full"
                                                value={entryForm.data.value}
                                                onChange={(e) => entryForm.setData('value', e.target.value)}
                                            />
                                            <InputError message={entryForm.errors.value} />
                                        </div>
                                        <div>
                                            <InputLabel value="Unit" />
                                            <TextInput
                                                className="mt-1 w-full"
                                                value={entryForm.data.unit}
                                                onChange={(e) => entryForm.setData('unit', e.target.value)}
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <InputLabel value="Trainer notes" />
                                        <textarea
                                            className="mt-1 w-full rounded-md border-gray-300 text-sm"
                                            rows={3}
                                            value={entryForm.data.notes}
                                            onChange={(e) => entryForm.setData('notes', e.target.value)}
                                        />
                                    </div>
                                    <PrimaryButton disabled={entryForm.processing} className="w-full">
                                        Save measurement
                                    </PrimaryButton>
                                </form>

                                <section className="rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200">
                                    <div className="mb-4 flex items-center justify-between">
                                        <h3 className="font-semibold text-gray-900">Measurement history</h3>
                                        {metricOptions.length > 0 && (
                                            <select
                                                className="rounded-md border-gray-300 text-sm"
                                                value={activeMetric}
                                                onChange={(e) => setChartMetric(e.target.value)}
                                            >
                                                {metricOptions.map((metric) => (
                                                    <option key={metric} value={metric}>
                                                        {metric.replaceAll('_', ' ')}
                                                    </option>
                                                ))}
                                            </select>
                                        )}
                                    </div>

                                    {chartSvg && (
                                        <div className="mb-4 rounded-md border border-gray-100 p-3">
                                            <svg viewBox="0 0 320 90" className="h-24 w-full" preserveAspectRatio="none">
                                                <polyline
                                                    points={chartSvg.points}
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="2"
                                                    className="text-indigo-500"
                                                />
                                            </svg>
                                            <div className="mt-1 flex justify-between text-xs text-gray-500">
                                                <span>{date(chartPoints[0]?.date)} · {chartSvg.min}{chartSvg.unit ? ` ${chartSvg.unit}` : ''}</span>
                                                <span>{date(chartPoints[chartPoints.length - 1]?.date)} · {chartSvg.max}{chartSvg.unit ? ` ${chartSvg.unit}` : ''}</span>
                                            </div>
                                        </div>
                                    )}

                                    <div className="space-y-2">
                                        {entries.length === 0 && (
                                            <p className="text-sm text-gray-500">No measurements yet.</p>
                                        )}
                                        {entries.slice(0, 12).map((entry: any) => (
                                            <div
                                                key={entry.id}
                                                className="rounded-md border border-gray-100 p-3 text-sm"
                                            >
                                                <div className="flex justify-between">
                                                    <span className="font-medium">
                                                        {entry.metric.replaceAll('_', ' ')}:{' '}
                                                        {entry.value} {entry.unit}
                                                    </span>
                                                    <span className="text-xs text-gray-500">
                                                        {date(entry.measured_on)}
                                                    </span>
                                                </div>
                                                {entry.notes && (
                                                    <p className="mt-1 text-xs text-gray-500">{entry.notes}</p>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </section>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
