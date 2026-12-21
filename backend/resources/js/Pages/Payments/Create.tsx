import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import { PageProps } from '@/types';
import { Head, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';

interface MemberOption {
    id: number;
    member_number: string;
    first_name: string;
    last_name: string;
    phone: string;
}

interface InvoiceOption {
    id: number;
    invoice_number: string;
    due_on: string;
    total: string | number;
    balance: string | number;
    member_id: number;
    member?: {
        first_name: string;
        last_name: string;
        member_number: string;
    };
}

type PaymentCreateProps = PageProps<{
    members: MemberOption[];
    invoices: InvoiceOption[];
    prefill: { member_id: number | null; invoice_id: number | null };
}>;

const methods = ['cash', 'bank_transfer', 'mobile_money', 'card', 'other'];
const today = new Date().toISOString().slice(0, 10);
const date = (value?: string | null) =>
    value ? new Date(value).toLocaleDateString() : '—';

export default function PaymentCreate({ members, invoices, prefill, gym }: PaymentCreateProps) {
    const currency = gym?.currency ?? 'MWK';
    const form = useForm({
        member_id: prefill.member_id ?? '',
        invoice_id: prefill.invoice_id ?? '',
        amount: '',
        method: 'cash',
        paid_on: today,
        reference: '',
        notes: '',
        confirm_duplicate: false,
    });

    const clientInvoices = invoices.filter(
        (invoice) => String(invoice.member_id) === String(form.data.member_id),
    );

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post(route('payments.store'), { preserveScroll: true });
    };

    return (
        <AuthenticatedLayout
            header={
                <h2 className="text-xl font-semibold leading-tight text-gray-800">
                    Record payment
                </h2>
            }
        >
            <Head title="Record payment" />

            <div className="py-8">
                <form
                    onSubmit={submit}
                    className="mx-auto max-w-3xl space-y-6 rounded-lg bg-white p-6 shadow-sm ring-1 ring-gray-200"
                >
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <InputLabel value="Client" />
                            <select
                                className="mt-1 w-full rounded-md border-gray-300 text-sm"
                                value={form.data.member_id}
                                onChange={(event) => {
                                    form.setData('member_id', event.target.value);
                                    form.setData('invoice_id', '');
                                }}
                            >
                                <option value="">Select client</option>
                                {members.map((member) => (
                                    <option key={member.id} value={member.id}>
                                        {member.first_name} {member.last_name} ·{' '}
                                        {member.member_number}
                                    </option>
                                ))}
                            </select>
                            <InputError message={form.errors.member_id} />
                        </div>
                        <div>
                            <InputLabel value="Allocate to invoice (optional)" />
                            <select
                                className="mt-1 w-full rounded-md border-gray-300 text-sm"
                                value={form.data.invoice_id}
                                onChange={(event) =>
                                    form.setData('invoice_id', event.target.value)
                                }
                                disabled={!form.data.member_id}
                            >
                                <option value="">Account credit / oldest invoices</option>
                                {clientInvoices.map((invoice) => (
                                    <option key={invoice.id} value={invoice.id}>
                                        {invoice.invoice_number} · balance{' '}
                                        {currency}{' '}
                                        {Number(invoice.balance).toLocaleString()} · due{' '}
                                        {date(invoice.due_on)}
                                    </option>
                                ))}
                            </select>
                            <InputError message={form.errors.invoice_id} />
                        </div>
                        <div>
                            <InputLabel value="Amount" />
                            <TextInput
                                className="mt-1 w-full"
                                type="number"
                                min="0.01"
                                step="0.01"
                                value={form.data.amount}
                                onChange={(event) => form.setData('amount', event.target.value)}
                            />
                            <InputError message={form.errors.amount} />
                        </div>
                        <div>
                            <InputLabel value="Payment method" />
                            <select
                                className="mt-1 w-full rounded-md border-gray-300 text-sm"
                                value={form.data.method}
                                onChange={(event) => form.setData('method', event.target.value)}
                            >
                                {methods.map((method) => (
                                    <option key={method} value={method}>
                                        {method.replaceAll('_', ' ')}
                                    </option>
                                ))}
                            </select>
                            <InputError message={form.errors.method} />
                        </div>
                        <div>
                            <InputLabel value="Payment date" />
                            <TextInput
                                className="mt-1 w-full"
                                type="date"
                                value={form.data.paid_on}
                                onChange={(event) => form.setData('paid_on', event.target.value)}
                            />
                            <InputError message={form.errors.paid_on} />
                        </div>
                        <div>
                            <InputLabel value="Transaction reference" />
                            <TextInput
                                className="mt-1 w-full"
                                value={form.data.reference}
                                onChange={(event) => form.setData('reference', event.target.value)}
                            />
                            <InputError message={form.errors.reference} />
                        </div>
                    </div>

                    <label className="flex items-center gap-2 text-sm text-gray-700">
                        <input
                            type="checkbox"
                            checked={form.data.confirm_duplicate}
                            onChange={(event) =>
                                form.setData('confirm_duplicate', event.target.checked)
                            }
                        />
                        I confirm this is not a duplicate payment
                    </label>
                    <InputError message={form.errors.reference} />

                    <div>
                        <InputLabel value="Notes" />
                        <textarea
                            className="mt-1 w-full rounded-md border-gray-300 text-sm"
                            rows={3}
                            value={form.data.notes}
                            onChange={(event) => form.setData('notes', event.target.value)}
                        />
                    </div>

                    <div className="flex justify-end gap-3">
                        <a
                            href={route('payments.index')}
                            className="rounded-md px-4 py-2 text-sm text-gray-600 hover:bg-gray-100"
                        >
                            Cancel
                        </a>
                        <PrimaryButton disabled={form.processing}>
                            Confirm payment
                        </PrimaryButton>
                    </div>
                </form>
            </div>
        </AuthenticatedLayout>
    );
}
