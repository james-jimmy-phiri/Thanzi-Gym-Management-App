import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import StatusBadge from '@/Components/StatusBadge';
import TextInput from '@/Components/TextInput';
import { PageProps } from '@/types';
import { Head, useForm } from '@inertiajs/react';
import { FormEvent, useState } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
type PlansProps = PageProps<{
    plans: any[];
}>;

const frequencies = ['daily', 'weekly', 'monthly', 'quarterly', 'annual', 'session'];
const date = (value?: string | null) =>
    value ? new Date(value).toLocaleDateString() : '—';

function PlanForm({ plan, onDone }: { plan?: any; onDone?: () => void }) {
    const form = useForm({
        name: plan?.name ?? '',
        amount: plan?.amount ?? '',
        frequency: plan?.frequency ?? 'monthly',
        validity_days: plan?.validity_days ?? '',
        effective_from: plan?.effective_from?.slice(0, 10) ?? '',
        effective_to: plan?.effective_to?.slice(0, 10) ?? '',
        conditions: plan?.conditions ?? '',
        is_active: plan?.is_active ?? true,
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (plan) {
            form.put(route('plans.update', plan.id), {
                preserveScroll: true,
                onSuccess: onDone,
            });
        } else {
            form.post(route('plans.store'), {
                preserveScroll: true,
                onSuccess: () => form.reset(),
            });
        }
    };

    return (
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
                <InputLabel value="Plan name" />
                <TextInput
                    className="mt-1 w-full"
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                />
            </div>
            <div>
                <InputLabel value="Amount" />
                <TextInput
                    className="mt-1 w-full"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.data.amount}
                    onChange={(e) => form.setData('amount', e.target.value)}
                />
            </div>
            <div>
                <InputLabel value="Frequency" />
                <select
                    className="mt-1 w-full rounded-md border-gray-300 text-sm"
                    value={form.data.frequency}
                    onChange={(e) => form.setData('frequency', e.target.value)}
                >
                    {frequencies.map((frequency) => (
                        <option key={frequency} value={frequency}>
                            {frequency}
                        </option>
                    ))}
                </select>
            </div>
            <div>
                <InputLabel value="Validity days" />
                <TextInput
                    className="mt-1 w-full"
                    type="number"
                    min="1"
                    value={form.data.validity_days}
                    onChange={(e) => form.setData('validity_days', e.target.value)}
                />
            </div>
            <div>
                <InputLabel value="Effective from" />
                <TextInput
                    className="mt-1 w-full"
                    type="date"
                    value={form.data.effective_from}
                    onChange={(e) => form.setData('effective_from', e.target.value)}
                />
            </div>
            <div>
                <InputLabel value="Effective to" />
                <TextInput
                    className="mt-1 w-full"
                    type="date"
                    value={form.data.effective_to}
                    onChange={(e) => form.setData('effective_to', e.target.value)}
                />
            </div>
            <label className="flex items-center gap-2 self-end text-sm text-gray-700">
                <input
                    type="checkbox"
                    checked={form.data.is_active}
                    onChange={(e) => form.setData('is_active', e.target.checked)}
                />
                Active
            </label>
            <div className="sm:col-span-2 lg:col-span-4">
                <InputLabel value="Conditions" />
                <textarea
                    className="mt-1 w-full rounded-md border-gray-300 text-sm"
                    rows={2}
                    value={form.data.conditions}
                    onChange={(e) => form.setData('conditions', e.target.value)}
                />
            </div>
            <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
                <PrimaryButton disabled={form.processing}>
                    {plan ? 'Save plan' : 'Create plan'}
                </PrimaryButton>
                {onDone && (
                    <button
                        type="button"
                        onClick={onDone}
                        className="rounded-md px-4 py-2 text-sm text-gray-600 hover:bg-gray-100"
                    >
                        Cancel
                    </button>
                )}
            </div>
        </form>
    );
}

function PlanCard({ plan }: { plan: any }) {
    const [editing, setEditing] = useState(false);

    return (
        <div className="rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200">
            {editing ? (
                <PlanForm plan={plan} onDone={() => setEditing(false)} />
            ) : (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <div className="flex items-center gap-3">
                            <h3 className="font-semibold text-gray-900">{plan.name}</h3>
                            <StatusBadge status={plan.is_active ? 'active' : 'inactive'} />
                        </div>
                        <p className="mt-1 text-sm text-gray-600">
                            {plan.amount} · {plan.frequency}
                            {plan.validity_days ? ` · ${plan.validity_days} days` : ''}
                        </p>
                        <p className="text-xs text-gray-500">
                            Effective {date(plan.effective_from)} – {date(plan.effective_to)}
                        </p>
                        {plan.conditions && (
                            <p className="mt-2 text-sm text-gray-600">{plan.conditions}</p>
                        )}
                    </div>
                    <button
                        onClick={() => setEditing(true)}
                        className="rounded-md bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200"
                    >
                        Edit
                    </button>
                </div>
            )}
        </div>
    );
}

export default function PlansIndex({ plans, gym }: PlansProps) {
    const currency = gym?.currency ?? 'MWK';

    return (
        <AuthenticatedLayout
            header={
                <h2 className="text-xl font-semibold leading-tight text-gray-800">
                    Rate plans & memberships
                </h2>
            }
        >
            <Head title="Rate plans" />

            <div className="py-8">
                <div className="mx-auto max-w-7xl space-y-5 px-4 sm:px-6 lg:px-8">
                    <div className="rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200">
                        <h3 className="mb-4 font-semibold text-gray-900">New plan</h3>
                        <PlanForm />
                    </div>

                    <div className="space-y-3">
                        {plans.length === 0 && (
                            <div className="rounded-lg bg-white p-8 text-center text-gray-500 shadow-sm ring-1 ring-gray-200">
                                No rate plans configured. Add one before registering clients.
                            </div>
                        )}
                        {plans.map((plan) => (
                            <PlanCard key={plan.id} plan={plan} />
                        ))}
                    </div>
                    <p className="text-xs text-gray-500">
                        Amounts are shown in {currency}. Historical invoices keep the agreed rate snapshot.
                    </p>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
