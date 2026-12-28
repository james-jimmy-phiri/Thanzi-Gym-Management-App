import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Pagination from '@/Components/Pagination';
import StatusBadge from '@/Components/StatusBadge';
import { PageProps, User } from '@/types';
import { hasAnyRole } from '@/roles';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { FormEvent } from 'react';

interface Invoice {
    id: number;
    invoice_number: string;
    period_start: string;
    period_end: string;
    due_on: string;
    total: string | number;
    amount_paid: string | number;
    balance: string | number;
    status: string;
    member?: {
        id: number;
        member_number: string;
        first_name: string;
        last_name: string;
        phone?: string | null;
    };
}

type InvoicesIndexProps = PageProps<{
    invoices: {
        data: Invoice[];
        links?: { url: string | null; label: string; active: boolean }[];
    };
    members: {
        id: number;
        member_number: string;
        first_name: string;
        last_name: string;
    }[];
    filters: { status: string };
}>;

const statuses = ['draft', 'issued', 'part_paid', 'paid', 'overdue', 'cancelled'];
const date = (value?: string | null) =>
    value ? new Date(value).toLocaleDateString() : '—';

export default function InvoicesIndex({ invoices, members, filters, gym }: InvoicesIndexProps) {
    const user = usePage().props.auth.user as User;
    const canCreate = hasAnyRole(user, 'admin', 'owner', 'manager', 'reception');
    const currency = gym?.currency ?? 'MWK';
    const formatMoney = (value: string | number) =>
        `${currency} ${Number(value).toLocaleString()}`;

    const invoiceForm = useForm({
        member_id: '',
        period_start: new Date().toISOString().slice(0, 10),
    });

    const submitInvoice = (event: FormEvent) => {
        event.preventDefault();
        router.get(
            route('invoices.create'),
            {
                member_id: invoiceForm.data.member_id,
                period_start: invoiceForm.data.period_start,
            },
            { preserveScroll: true },
        );
    };

    const applyStatus = (status: string) => {
        router.get(
            route('invoices.index'),
            { status: status || undefined },
            { preserveState: true, replace: true },
        );
    };

    return (
        <AuthenticatedLayout
            header={
                <h2 className="font-headline text-headline-sm uppercase tracking-wide text-ink dark:text-night-ink">
                    Invoices
                </h2>
            }
        >
            <Head title="Invoices" />

            <div className="py-8">
                <div className="mx-auto max-w-7xl space-y-5 px-4 sm:px-6 lg:px-8">
                    {canCreate && (
                        <form
                            onSubmit={submitInvoice}
                            className="grid gap-3 rounded-lg bg-white p-4 shadow-sm ring-1 ring-gray-200 sm:grid-cols-4"
                        >
                            <select
                                className="rounded-md border-gray-300 text-sm"
                                value={invoiceForm.data.member_id}
                                onChange={(e) =>
                                    invoiceForm.setData('member_id', e.target.value)
                                }
                            >
                                <option value="">Select client</option>
                                {members.map((member) => (
                                    <option key={member.id} value={member.id}>
                                        {member.first_name} {member.last_name} ·{' '}
                                        {member.member_number}
                                    </option>
                                ))}
                            </select>
                            <input
                                type="date"
                                className="rounded-md border-gray-300 text-sm"
                                value={invoiceForm.data.period_start}
                                onChange={(e) =>
                                    invoiceForm.setData('period_start', e.target.value)
                                }
                            />
                            <button
                                disabled={invoiceForm.processing}
                                className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white"
                            >
                                Preview invoice
                            </button>
                            <p className="self-center text-xs text-gray-500 sm:col-span-1">
                                Uses the client&apos;s active rate plan.
                            </p>
                        </form>
                    )}

                    <div className="flex flex-wrap gap-2">
                        <button
                            onClick={() => applyStatus('')}
                            className={`rounded-full px-3 py-1.5 text-sm ${
                                !filters.status
                                    ? 'bg-gray-900 text-white'
                                    : 'bg-white text-gray-700 ring-1 ring-gray-300'
                            }`}
                        >
                            All
                        </button>
                        {statuses.map((status) => (
                            <button
                                key={status}
                                onClick={() => applyStatus(status)}
                                className={`rounded-full px-3 py-1.5 text-sm ${
                                    filters.status === status
                                        ? 'bg-gray-900 text-white'
                                        : 'bg-white text-gray-700 ring-1 ring-gray-300'
                                }`}
                            >
                                {status.replaceAll('_', ' ')}
                            </button>
                        ))}
                    </div>

                    <div className="overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-gray-200">
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200 text-sm">
                                <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                                    <tr>
                                        <th className="px-4 py-3">Invoice</th>
                                        <th className="px-4 py-3">Client</th>
                                        <th className="px-4 py-3">Period</th>
                                        <th className="px-4 py-3">Due</th>
                                        <th className="px-4 py-3">Total</th>
                                        <th className="px-4 py-3">Balance</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Open</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {invoices.data.length === 0 && (
                                        <tr>
                                            <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                                                No invoices found.
                                            </td>
                                        </tr>
                                    )}
                                    {invoices.data.map((invoice) => (
                                        <tr key={invoice.id}>
                                            <td className="px-4 py-3 font-medium">
                                                {invoice.invoice_number}
                                            </td>
                                            <td className="px-4 py-3">
                                                {invoice.member?.first_name}{' '}
                                                {invoice.member?.last_name}
                                                <p className="text-xs text-gray-500">
                                                    {invoice.member?.member_number}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3">
                                                {date(invoice.period_start)} –{' '}
                                                {date(invoice.period_end)}
                                            </td>
                                            <td className="px-4 py-3">{date(invoice.due_on)}</td>
                                            <td className="px-4 py-3">
                                                {formatMoney(invoice.total)}
                                            </td>
                                            <td className="px-4 py-3">
                                                {formatMoney(invoice.balance)}
                                            </td>
                                            <td className="px-4 py-3">
                                                <StatusBadge status={invoice.status} />
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <Link
                                                    href={route('invoices.show', invoice.id)}
                                                    className="text-indigo-600 hover:underline"
                                                >
                                                    View
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="border-t border-gray-100 p-4">
                            <Pagination links={invoices.links} />
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
