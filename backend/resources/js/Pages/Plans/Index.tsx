import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import Modal from '@/Components/Modal';
import TextInput from '@/Components/TextInput';
import { PageProps } from '@/types';
import { Head, router, useForm } from '@inertiajs/react';
import {
    Calendar,
    Check,
    CreditCard,
    Layers,
    Pencil,
    Plus,
    Power,
    Sparkles,
    Users,
    X,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';

interface RatePlan {
    id: number;
    name: string;
    amount: string | number;
    frequency: string;
    validity_days?: number | null;
    effective_from?: string | null;
    effective_to?: string | null;
    conditions?: string | null;
    category?: string | null;
    discount_percent?: number | string | null;
    is_active: boolean;
    active_subscribers_count?: number;
    total_subscribers_count?: number;
}

type PlansProps = PageProps<{
    plans: RatePlan[];
    canManage: boolean;
    popularPlanId: number | null;
    stats: {
        total: number;
        active: number;
        inactive: number;
        subscribers: number;
        top_plan?: string | null;
    };
}>;

const FREQUENCIES = [
    { value: 'daily', label: 'Daily', short: '/ day' },
    { value: 'weekly', label: 'Weekly', short: '/ week' },
    { value: 'monthly', label: 'Monthly', short: '/ month' },
    { value: 'quarterly', label: 'Quarterly', short: '/ quarter' },
    { value: 'annual', label: 'Annual', short: '/ year' },
    { value: 'session', label: 'Per session', short: '/ session' },
];

const freqShort = (freq: string) =>
    FREQUENCIES.find((f) => f.value === freq)?.short ?? `/ ${freq}`;

const fmtDate = (value?: string | null) => {
    if (!value) return null;
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
};

function parseConditions(raw?: string | null): string[] {
    if (!raw) return [];
    return raw
        .split(/\r?\n|;|•/)
        .map((line) => line.replace(/^[-*]\s*/, '').trim())
        .filter(Boolean);
}

function PlanModal({
    show,
    plan,
    currency,
    onClose,
}: {
    show: boolean;
    plan: RatePlan | null;
    currency: string;
    onClose: () => void;
}) {
    const form = useForm({
        name: plan?.name ?? '',
        amount: plan ? String(plan.amount) : '',
        frequency: plan?.frequency ?? 'monthly',
        validity_days: plan?.validity_days ? String(plan.validity_days) : '',
        effective_from: plan?.effective_from?.slice(0, 10) ?? '',
        effective_to: plan?.effective_to?.slice(0, 10) ?? '',
        conditions: plan?.conditions ?? '',
        category: plan?.category ?? '',
        discount_percent: plan?.discount_percent ? String(plan.discount_percent) : '',
        is_active: plan?.is_active ?? true,
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (plan) {
            form.put(route('plans.update', plan.id), {
                preserveScroll: true,
                onSuccess: () => onClose(),
            });
        } else {
            form.post(route('plans.store'), {
                preserveScroll: true,
                onSuccess: () => {
                    form.reset();
                    onClose();
                },
            });
        }
    };

    return (
        <Modal show={show} onClose={onClose} maxWidth="xl">
            <div className="overflow-hidden">
                <div className="flex items-center justify-between border-b border-line px-6 py-4 dark:border-night-line">
                    <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/10 text-brand dark:bg-night-primary/15 dark:text-night-primary">
                            <CreditCard className="h-5 w-5" />
                        </span>
                        <div>
                            <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                {plan ? 'Edit membership plan' : 'Add membership plan'}
                            </h3>
                            <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                Prices are in {currency}. Existing invoices keep their rate snapshot.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close modal"
                        className="rounded-lg p-1.5 text-ink-variant transition-colors hover:bg-surface-low hover:text-ink dark:text-night-variant dark:hover:bg-night-700"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <form onSubmit={submit} className="space-y-4 p-6">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                            <InputLabel htmlFor="plan_name" value="Plan name" />
                            <TextInput
                                id="plan_name"
                                className="mt-1 w-full"
                                placeholder="e.g. Monthly Unlimited"
                                value={form.data.name}
                                onChange={(e) => form.setData('name', e.target.value)}
                                required
                            />
                            <InputError message={form.errors.name} className="mt-1" />
                        </div>

                        <div>
                            <InputLabel htmlFor="plan_amount" value={`Price (${currency})`} />
                            <TextInput
                                id="plan_amount"
                                className="mt-1 w-full"
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="15000"
                                value={form.data.amount}
                                onChange={(e) => form.setData('amount', e.target.value)}
                                required
                            />
                            <InputError message={form.errors.amount} className="mt-1" />
                        </div>

                        <div>
                            <InputLabel htmlFor="plan_frequency" value="Billing cycle" />
                            <select
                                id="plan_frequency"
                                className="mt-1 h-10 w-full rounded-lg border border-line bg-white px-3 text-body-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 dark:border-night-line dark:bg-night-900 dark:text-night-ink"
                                value={form.data.frequency}
                                onChange={(e) => form.setData('frequency', e.target.value)}
                            >
                                {FREQUENCIES.map((freq) => (
                                    <option key={freq.value} value={freq.value}>
                                        {freq.label}
                                    </option>
                                ))}
                            </select>
                            <InputError message={form.errors.frequency} className="mt-1" />
                        </div>

                        <div>
                            <InputLabel htmlFor="plan_category" value="Membership category (optional)" />
                            <TextInput
                                id="plan_category"
                                className="mt-1 w-full"
                                placeholder="e.g. Student, Corporate — leave blank for all members"
                                value={form.data.category}
                                onChange={(e) => form.setData('category', e.target.value)}
                            />
                            <InputError message={form.errors.category} className="mt-1" />
                        </div>

                        <div>
                            <InputLabel htmlFor="plan_validity" value="Validity (days, optional)" />
                            <TextInput
                                id="plan_validity"
                                className="mt-1 w-full"
                                type="number"
                                min="1"
                                placeholder="30"
                                value={form.data.validity_days}
                                onChange={(e) => form.setData('validity_days', e.target.value)}
                            />
                            <InputError message={form.errors.validity_days} className="mt-1" />
                        </div>

                        <div>
                            <InputLabel htmlFor="plan_discount" value="Default discount % (optional)" />
                            <TextInput
                                id="plan_discount"
                                className="mt-1 w-full"
                                type="number"
                                min="0"
                                max="100"
                                step="0.5"
                                placeholder="0"
                                value={form.data.discount_percent}
                                onChange={(e) => form.setData('discount_percent', e.target.value)}
                            />
                            <InputError message={form.errors.discount_percent} className="mt-1" />
                        </div>

                        <label className="flex cursor-pointer items-center gap-2.5 self-end rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-body-sm text-ink dark:border-night-line dark:bg-night-900 dark:text-night-ink">
                            <input
                                type="checkbox"
                                className="rounded border-line text-brand focus:ring-brand/30 dark:border-night-line"
                                checked={form.data.is_active}
                                onChange={(e) => form.setData('is_active', e.target.checked)}
                            />
                            <span>Available for new members</span>
                        </label>

                        <div>
                            <InputLabel htmlFor="plan_from" value="Effective from (optional)" />
                            <TextInput
                                id="plan_from"
                                className="mt-1 w-full"
                                type="date"
                                value={form.data.effective_from}
                                onChange={(e) => form.setData('effective_from', e.target.value)}
                            />
                            <InputError message={form.errors.effective_from} className="mt-1" />
                        </div>

                        <div>
                            <InputLabel htmlFor="plan_to" value="Effective to (optional)" />
                            <TextInput
                                id="plan_to"
                                className="mt-1 w-full"
                                type="date"
                                value={form.data.effective_to}
                                onChange={(e) => form.setData('effective_to', e.target.value)}
                            />
                            <InputError message={form.errors.effective_to} className="mt-1" />
                        </div>

                        <div className="sm:col-span-2">
                            <InputLabel
                                htmlFor="plan_conditions"
                                value="Included features & conditions (one per line)"
                            />
                            <textarea
                                id="plan_conditions"
                                rows={3}
                                placeholder={'Full gym floor access\nLocker & shower access\nMonthly progress check-in'}
                                className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-body-sm text-ink placeholder:text-ink-variant focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 dark:border-night-line dark:bg-night-900 dark:text-night-ink"
                                value={form.data.conditions}
                                onChange={(e) => form.setData('conditions', e.target.value)}
                            />
                            <InputError message={form.errors.conditions} className="mt-1" />
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 border-t border-line pt-4 dark:border-night-line">
                        <button
                            type="button"
                            onClick={onClose}
                            className="inline-flex h-10 items-center justify-center rounded-lg border border-line bg-white px-4 font-label text-label-md uppercase tracking-wider text-ink-variant transition-colors hover:bg-surface-low hover:text-ink dark:border-night-line dark:bg-night-700 dark:text-night-variant dark:hover:text-night-ink"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={form.processing}
                            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand px-5 font-label text-label-md uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-brand-dark disabled:opacity-50 dark:bg-night-primary dark:text-night-950"
                        >
                            {form.processing
                                ? 'Saving…'
                                : plan
                                  ? 'Save changes'
                                  : 'Create plan'}
                        </button>
                    </div>
                </form>
            </div>
        </Modal>
    );
}

function MiniStat({
    icon: Icon,
    label,
    value,
    tone = 'brand',
}: {
    icon: typeof Layers;
    label: string;
    value: string | number;
    tone?: 'brand' | 'green' | 'blue' | 'amber';
}) {
    const tones = {
        brand: 'bg-brand/10 text-brand dark:bg-night-primary/15 dark:text-night-primary',
        green: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
        blue: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
        amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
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
            </div>
        </div>
    );
}

export default function PlansIndex({
    plans,
    canManage,
    popularPlanId,
    stats,
    gym,
}: PlansProps) {
    const currency = gym?.currency ?? 'MWK';
    const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
    const [freqFilter, setFreqFilter] = useState<string>('all');
    const [modalOpen, setModalOpen] = useState(false);
    const [editingPlan, setEditingPlan] = useState<RatePlan | null>(null);

    const openCreate = () => {
        setEditingPlan(null);
        setModalOpen(true);
    };

    const openEdit = (plan: RatePlan) => {
        setEditingPlan(plan);
        setModalOpen(true);
    };

    const toggleActive = (plan: RatePlan) => {
        router.put(
            route('plans.update', plan.id),
            {
                name: plan.name,
                amount: plan.amount,
                frequency: plan.frequency,
                validity_days: plan.validity_days ?? null,
                effective_from: plan.effective_from?.slice(0, 10) ?? null,
                effective_to: plan.effective_to?.slice(0, 10) ?? null,
                conditions: plan.conditions ?? null,
                category: plan.category ?? null,
                is_active: !plan.is_active,
            },
            { preserveScroll: true },
        );
    };

    const filteredPlans = useMemo(() => {
        return plans.filter((plan) => {
            if (statusFilter === 'active' && !plan.is_active) return false;
            if (statusFilter === 'inactive' && plan.is_active) return false;
            if (freqFilter !== 'all' && plan.frequency !== freqFilter) return false;
            return true;
        });
    }, [plans, statusFilter, freqFilter]);

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="font-headline text-headline-sm font-semibold uppercase tracking-wide text-ink dark:text-night-ink">
                            Membership plans
                        </h2>
                        <p className="mt-0.5 text-body-sm text-ink-variant dark:text-night-variant">
                            Available gym pricing packages in {currency}
                        </p>
                    </div>
                    {canManage && (
                        <button
                            type="button"
                            onClick={openCreate}
                            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand px-4 font-label text-label-md uppercase tracking-wider text-white shadow-sm transition-all hover:bg-brand-dark focus:outline-none focus:ring-2 focus:ring-brand/30 dark:bg-night-primary dark:text-night-950 dark:hover:opacity-90"
                        >
                            <Plus className="h-4 w-4" />
                            Add new plan
                        </button>
                    )}
                </div>
            }
        >
            <Head title="Membership plans" />

            <div className="space-y-6 px-4 pb-10 sm:px-8">
                {/* Summary KPIs */}
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <MiniStat icon={Layers} label="Total plans" value={stats.total} tone="brand" />
                    <MiniStat icon={Check} label="Active plans" value={stats.active} tone="green" />
                    <MiniStat icon={Users} label="Active subscribers" value={stats.subscribers} tone="blue" />
                    <MiniStat
                        icon={Sparkles}
                        label="Most popular"
                        value={stats.top_plan ?? '—'}
                        tone="amber"
                    />
                </div>

                {/* Filter bar */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-1 rounded-lg border border-line bg-white p-1 dark:border-night-line dark:bg-night-800">
                        {(
                            [
                                { value: 'all', label: 'All', count: stats.total },
                                { value: 'active', label: 'Active', count: stats.active },
                                { value: 'inactive', label: 'Inactive', count: stats.inactive },
                            ] as const
                        ).map((tab) => (
                            <button
                                key={tab.value}
                                type="button"
                                onClick={() => setStatusFilter(tab.value)}
                                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-label text-[11px] uppercase tracking-wider transition-colors ${
                                    statusFilter === tab.value
                                        ? 'bg-brand text-white dark:bg-night-primary dark:text-night-950'
                                        : 'text-ink-variant hover:text-ink dark:text-night-variant dark:hover:text-night-ink'
                                }`}
                            >
                                {tab.label}
                                <span
                                    className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none tabular-nums ${
                                        statusFilter === tab.value
                                            ? 'bg-white/20 text-white dark:bg-night-950/20 dark:text-night-950'
                                            : 'bg-surface-low text-ink-variant dark:bg-night-700 dark:text-night-variant'
                                    }`}
                                >
                                    {tab.count}
                                </span>
                            </button>
                        ))}
                    </div>

                    <select
                        value={freqFilter}
                        onChange={(e) => setFreqFilter(e.target.value)}
                        aria-label="Filter by billing cycle"
                        className="h-10 rounded-lg border border-line bg-white px-3 text-body-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 dark:border-night-line dark:bg-night-800 dark:text-night-ink"
                    >
                        <option value="all">All billing cycles</option>
                        {FREQUENCIES.map((f) => (
                            <option key={f.value} value={f.value}>
                                {f.label}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Modern Pricing Cards — 3 per row on desktop */}
                {filteredPlans.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-white px-6 py-16 text-center dark:border-night-line dark:bg-night-800">
                        <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/10 text-brand dark:bg-night-primary/15 dark:text-night-primary">
                            <CreditCard className="h-6 w-6" />
                        </span>
                        <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                            No membership plans found
                        </h3>
                        <p className="mt-1 max-w-sm text-body-sm text-ink-variant dark:text-night-variant">
                            {plans.length === 0
                                ? 'Create your first plan so staff can start subscribing members.'
                                : 'Try switching your status or billing cycle filters.'}
                        </p>
                        {canManage && plans.length === 0 && (
                            <button
                                type="button"
                                onClick={openCreate}
                                className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-brand px-4 font-label text-label-md uppercase tracking-wider text-white shadow-sm hover:bg-brand-dark"
                            >
                                <Plus className="h-4 w-4" />
                                Add first plan
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                        {filteredPlans.map((plan) => {
                            const isPopular = plan.id === popularPlanId;
                            const features = parseConditions(plan.conditions);
                            const fromLabel = fmtDate(plan.effective_from);
                            const toLabel = fmtDate(plan.effective_to);

                            return (
                                <article
                                    key={plan.id}
                                    className={`relative flex flex-col overflow-hidden rounded-2xl border bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg dark:bg-night-800 ${
                                        isPopular
                                            ? 'border-brand ring-2 ring-brand/15 dark:border-night-primary dark:ring-night-primary/20'
                                            : plan.is_active
                                              ? 'border-line dark:border-night-line'
                                              : 'border-dashed border-line opacity-75 dark:border-night-line'
                                    }`}
                                >
                                    {isPopular && (
                                        <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand via-link to-emerald-500" />
                                    )}

                                    {/* Card Header */}
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="rounded-full bg-surface-low px-2.5 py-0.5 font-label text-[10px] uppercase tracking-wider text-ink-variant dark:bg-night-700 dark:text-night-variant">
                                                    {plan.frequency}
                                                </span>
                                                {plan.category && (
                                                    <span className="rounded-full bg-violet-50 px-2.5 py-0.5 font-label text-[10px] uppercase tracking-wider text-violet-700 ring-1 ring-inset ring-violet-600/20 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-500/30">
                                                        {plan.category}
                                                    </span>
                                                )}
                                                {isPopular && (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand dark:bg-night-primary/15 dark:text-night-primary">
                                                        <Sparkles className="h-3 w-3" />
                                                        Most popular
                                                    </span>
                                                )}
                                            </div>
                                            <h3 className="mt-2.5 truncate font-headline text-headline-sm text-ink dark:text-night-ink">
                                                {plan.name}
                                            </h3>
                                        </div>

                                        <span
                                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                                                plan.is_active
                                                    ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/30'
                                                    : 'bg-gray-100 text-gray-600 ring-gray-500/20 dark:bg-gray-500/10 dark:text-gray-400 dark:ring-gray-500/30'
                                            }`}
                                        >
                                            {plan.is_active ? 'Active' : 'Inactive'}
                                        </span>
                                    </div>

                                    {/* Price */}
                                    <div className="mt-5 flex items-baseline gap-1.5">
                                        <span className="text-sm font-semibold text-ink-variant dark:text-night-variant">
                                            {currency}
                                        </span>
                                        <span className="font-headline text-3xl font-bold tracking-tight tabular-nums text-ink dark:text-night-ink">
                                            {Number(plan.amount).toLocaleString()}
                                        </span>
                                        <span className="text-body-sm text-ink-variant dark:text-night-variant">
                                            {freqShort(plan.frequency)}
                                        </span>
                                    </div>

                                    {/* Validity & Subscribers */}
                                    <div className="mt-4 flex flex-wrap items-center gap-3 border-y border-line py-3 text-body-sm text-ink-variant dark:border-night-line dark:text-night-variant">
                                        <span className="inline-flex items-center gap-1.5">
                                            <Users className="h-4 w-4 text-brand dark:text-night-primary" />
                                            <strong className="tabular-nums text-ink dark:text-night-ink">
                                                {plan.active_subscribers_count ?? 0}
                                            </strong>{' '}
                                            active
                                        </span>
                                        {plan.validity_days && (
                                            <span className="inline-flex items-center gap-1.5">
                                                <Calendar className="h-4 w-4" />
                                                {plan.validity_days} day validity
                                            </span>
                                        )}
                                    </div>

                                    {/* Features / Conditions checklist */}
                                    <div className="mt-4 flex-1">
                                        {features.length > 0 ? (
                                            <ul className="space-y-2">
                                                {features.map((item, idx) => (
                                                    <li
                                                        key={idx}
                                                        className="flex items-start gap-2.5 text-body-sm text-ink dark:text-night-ink"
                                                    >
                                                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                                            <Check className="h-3 w-3" />
                                                        </span>
                                                        <span>{item}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        ) : (
                                            <p className="text-body-sm italic text-ink-variant dark:text-night-variant">
                                                Standard {plan.frequency} gym membership access.
                                            </p>
                                        )}
                                    </div>

                                    {(fromLabel || toLabel) && (
                                        <p className="mt-4 text-[11px] text-ink-variant dark:text-night-variant">
                                            Effective: {fromLabel ?? 'Any'} – {toLabel ?? 'Ongoing'}
                                        </p>
                                    )}

                                    {/* Card Actions */}
                                    {canManage && (
                                        <div className="mt-5 flex items-center gap-2 pt-2">
                                            <button
                                                type="button"
                                                onClick={() => openEdit(plan)}
                                                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-surface-low px-3 text-body-sm font-semibold text-ink transition-colors hover:bg-brand hover:text-white dark:bg-night-700 dark:text-night-ink dark:hover:bg-night-primary dark:hover:text-night-950"
                                            >
                                                <Pencil className="h-3.5 w-3.5" />
                                                Edit plan
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => toggleActive(plan)}
                                                title={plan.is_active ? 'Deactivate plan' : 'Activate plan'}
                                                aria-label={plan.is_active ? 'Deactivate plan' : 'Activate plan'}
                                                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                                                    plan.is_active
                                                        ? 'border-line text-ink-variant hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700 dark:border-night-line dark:text-night-variant dark:hover:bg-amber-500/10 dark:hover:text-amber-400'
                                                        : 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400'
                                                }`}
                                            >
                                                <Power className="h-4 w-4" />
                                            </button>
                                        </div>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                )}

                <p className="text-body-sm text-ink-variant dark:text-night-variant">
                    All prices are displayed in {currency}. Historical invoices preserve the rate snapshot agreed at the time of billing.
                </p>
            </div>

            {canManage && (
                <PlanModal
                    key={editingPlan ? `edit-${editingPlan.id}` : `new-${modalOpen}`}
                    show={modalOpen}
                    plan={editingPlan}
                    currency={currency}
                    onClose={() => setModalOpen(false)}
                />
            )}
        </AuthenticatedLayout>
    );
}
