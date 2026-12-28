import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import { PageProps } from '@/types';
import { Head, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';

interface AdjustMember {
    id: number;
    member_number: string;
    first_name: string;
    last_name: string;
    phone: string;
}

interface OpenInvoice {
    id: number;
    invoice_number: string;
    due_on?: string | null;
    total: string | number;
    balance: string | number;
    status: string;
}

type AdjustProps = PageProps<{
    member: AdjustMember;
    invoices?: OpenInvoice[];
}>;

export default function MemberAdjust({ member, invoices = [], gym }: AdjustProps) {
    const currency = gym?.currency ?? 'MWK';
    const form = useForm({
        type: 'credit',
        amount: '',
        reason: '',
        invoice_id: '',
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post(route('members.adjustments.store', member.id), {
            preserveScroll: true,
        });
    };

    return (
        <AuthenticatedLayout
            header={
                <h2 className="font-headline text-headline-sm uppercase tracking-wide text-ink dark:text-night-ink">
                    Account adjustment — {member.first_name} {member.last_name}
                </h2>
            }
        >
            <Head title="Account adjustment" />

            <div className="py-8">
                <form
                    onSubmit={submit}
                    className="mx-auto max-w-xl space-y-6 rounded-lg bg-white p-6 shadow-sm ring-1 ring-gray-200 dark:bg-night-800 dark:ring-night-line"
                >
                    <p className="text-body-sm text-ink-variant dark:text-night-variant">
                        {member.member_number} · {member.phone}
                    </p>

                    <div>
                        <InputLabel value="Type" />
                        <div className="mt-1 flex gap-2">
                            {(['credit', 'debit'] as const).map((type) => (
                                <button
                                    key={type}
                                    type="button"
                                    onClick={() => form.setData('type', type)}
                                    className={`flex-1 rounded-lg border px-4 py-2.5 text-sm font-semibold capitalize transition-colors ${
                                        form.data.type === type
                                            ? type === 'credit'
                                                ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400'
                                                : 'border-red-500 bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400'
                                            : 'border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-night-line dark:text-night-variant'
                                    }`}
                                >
                                    {type === 'credit' ? 'Credit (reduce owed)' : 'Debit (increase owed)'}
                                </button>
                            ))}
                        </div>
                        <InputError message={form.errors.type} className="mt-1" />
                    </div>

                    <div>
                        <InputLabel value={`Amount (${currency})`} />
                        <TextInput
                            className="mt-1 w-full"
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={form.data.amount}
                            onChange={(e) => form.setData('amount', e.target.value)}
                            required
                        />
                        <InputError message={form.errors.amount} className="mt-1" />
                    </div>

                    {invoices.length > 0 && (
                        <div>
                            <InputLabel value="Apply to invoice (optional)" />
                            <select
                                className="mt-1 w-full rounded-md border-gray-300 text-sm"
                                value={form.data.invoice_id}
                                onChange={(e) => form.setData('invoice_id', e.target.value)}
                            >
                                <option value="">Whole account</option>
                                {invoices.map((invoice) => (
                                    <option key={invoice.id} value={invoice.id}>
                                        {invoice.invoice_number} — balance {Number(invoice.balance).toLocaleString()} {currency} ({invoice.status})
                                    </option>
                                ))}
                            </select>
                            <p className="mt-1 text-xs text-gray-500">
                                Invoice credits reduce that invoice's balance directly; account credits apply to the member's overall balance.
                            </p>
                            <InputError message={form.errors.invoice_id} className="mt-1" />
                        </div>
                    )}

                    <div>
                        <InputLabel value="Reason" />
                        <TextInput
                            className="mt-1 w-full"
                            value={form.data.reason}
                            onChange={(e) => form.setData('reason', e.target.value)}
                            placeholder="e.g. Goodwill credit, price correction"
                            required
                        />
                        <InputError message={form.errors.reason} className="mt-1" />
                    </div>

                    <div className="flex justify-end gap-3">
                        <a
                            href={route('members.show', member.id)}
                            className="rounded-md px-4 py-2 text-sm text-gray-600 hover:bg-gray-100"
                        >
                            Cancel
                        </a>
                        <PrimaryButton disabled={form.processing}>Post adjustment</PrimaryButton>
                    </div>
                </form>
            </div>
        </AuthenticatedLayout>
    );
}
