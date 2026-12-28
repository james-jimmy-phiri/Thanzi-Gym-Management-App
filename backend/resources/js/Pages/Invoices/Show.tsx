import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import StatusBadge from '@/Components/StatusBadge';
import { PageProps, User } from '@/types';
import { hasAnyRole } from '@/roles';
import { Head, Link, router, usePage } from '@inertiajs/react';

/* eslint-disable @typescript-eslint/no-explicit-any */
type InvoiceShowProps = PageProps<{
    invoice: any;
}>;

const date = (value?: string | null) =>
    value ? new Date(value).toLocaleDateString() : '—';

export default function InvoiceShow({ invoice, gym }: InvoiceShowProps) {
    const user = usePage().props.auth.user as User;
    const canSend = hasAnyRole(user, 'admin', 'owner', 'manager', 'reception');
    const canCancel =
        hasAnyRole(user, 'admin', 'owner', 'manager') &&
        ['draft', 'issued', 'overdue'].includes(invoice.status) &&
        Number(invoice.amount_paid ?? 0) === 0;
    const currency = gym?.currency ?? 'MWK';
    const money = (value: string | number) =>
        `${currency} ${Number(value).toLocaleString()}`;

    const sendInvoice = () => {
        router.post(route('invoices.send', invoice.id), {}, { preserveScroll: true });
    };

    const cancelInvoice = () => {
        const reason = window.prompt('Reason for cancelling this invoice');
        if (!reason) {
            return;
        }
        router.post(
            route('invoices.cancel', invoice.id),
            { reason },
            { preserveScroll: true },
        );
    };

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h2 className="font-headline text-headline-sm uppercase tracking-wide text-ink dark:text-night-ink">
                            Invoice {invoice.invoice_number}
                        </h2>
                        <p className="text-sm text-gray-500">
                            {invoice.member?.first_name} {invoice.member?.last_name} ·{' '}
                            {invoice.member?.member_number}
                        </p>
                    </div>
                    <StatusBadge status={invoice.status} />
                </div>
            }
        >
            <Head title={`Invoice ${invoice.invoice_number}`} />

            <div className="py-8">
                <div className="mx-auto max-w-5xl space-y-6 px-4 sm:px-6 lg:px-8">
                    <div className="grid gap-4 rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200 sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                            <p className="text-xs uppercase text-gray-500">Issued</p>
                            <p className="font-medium">{date(invoice.issued_on)}</p>
                        </div>
                        <div>
                            <p className="text-xs uppercase text-gray-500">Period</p>
                            <p className="font-medium">
                                {date(invoice.period_start)} – {date(invoice.period_end)}
                            </p>
                        </div>
                        <div>
                            <p className="text-xs uppercase text-gray-500">Due date</p>
                            <p className="font-medium">{date(invoice.due_on)}</p>
                        </div>
                        <div>
                            <p className="text-xs uppercase text-gray-500">Balance</p>
                            <p className="font-medium">{money(invoice.balance)}</p>
                        </div>
                    </div>

                    <div className="grid gap-6 lg:grid-cols-3">
                        <section className="rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200 lg:col-span-2">
                            <h3 className="mb-4 font-semibold text-gray-900">Line items</h3>
                            <table className="min-w-full divide-y divide-gray-200 text-sm">
                                <thead className="text-left text-xs uppercase text-gray-500">
                                    <tr>
                                        <th className="py-2">Description</th>
                                        <th className="py-2">Qty</th>
                                        <th className="py-2">Rate</th>
                                        <th className="py-2 text-right">Amount</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {(invoice.lines ?? []).map((line: any) => (
                                        <tr key={line.id}>
                                            <td className="py-3">{line.description}</td>
                                            <td className="py-3">{line.quantity}</td>
                                            <td className="py-3">{money(line.rate)}</td>
                                            <td className="py-3 text-right">{money(line.amount)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr>
                                        <td colSpan={3} className="py-2 text-right text-gray-500">
                                            Subtotal
                                        </td>
                                        <td className="py-2 text-right">{money(invoice.subtotal)}</td>
                                    </tr>
                                    <tr>
                                        <td colSpan={3} className="py-2 text-right text-gray-500">
                                            Discount
                                        </td>
                                        <td className="py-2 text-right">{money(invoice.discount)}</td>
                                    </tr>
                                    <tr className="font-semibold">
                                        <td colSpan={3} className="py-2 text-right">
                                            Total
                                        </td>
                                        <td className="py-2 text-right">{money(invoice.total)}</td>
                                    </tr>
                                    <tr>
                                        <td colSpan={3} className="py-2 text-right text-gray-500">
                                            Paid
                                        </td>
                                        <td className="py-2 text-right">{money(invoice.amount_paid)}</td>
                                    </tr>
                                </tfoot>
                            </table>
                        </section>

                        <section className="rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200">
                            <h3 className="mb-4 font-semibold text-gray-900">Payments applied</h3>
                            <div className="space-y-2">
                                {(invoice.allocations ?? []).length === 0 && (
                                    <p className="text-sm text-gray-500">No payments allocated.</p>
                                )}
                                {(invoice.allocations ?? []).map((allocation: any) => (
                                    <div
                                        key={allocation.id}
                                        className="flex items-center justify-between rounded-md border border-gray-100 p-3 text-sm"
                                    >
                                        <div>
                                            <p className="font-medium">
                                                {allocation.payment?.receipt_number ?? 'Payment'}
                                            </p>
                                            <p className="text-xs text-gray-500">
                                                {allocation.payment?.method} ·{' '}
                                                {date(allocation.payment?.paid_on)}
                                            </p>
                                        </div>
                                        <span>{money(allocation.amount)}</span>
                                    </div>
                                ))}
                            </div>
                        </section>
                    </div>

                    <div className="flex flex-wrap justify-between gap-3">
                        <Link
                            href={route('invoices.index')}
                            className="text-sm text-gray-600 hover:underline"
                        >
                            ← Back to invoices
                        </Link>
                        <div className="flex flex-wrap gap-2">
                            <button
                                onClick={() => window.print()}
                                className="rounded-md bg-white px-4 py-2 text-sm font-medium text-gray-700 ring-1 ring-gray-300"
                            >
                                Print
                            </button>
                            <a
                                href={route('invoices.pdf', invoice.id)}
                                className="rounded-md bg-white px-4 py-2 text-sm font-medium text-gray-700 ring-1 ring-gray-300"
                            >
                                Download PDF
                            </a>
                            {canCancel && (
                                <button
                                    onClick={cancelInvoice}
                                    className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white"
                                >
                                    Cancel invoice
                                </button>
                            )}
                            {canSend && (
                                <button
                                    onClick={sendInvoice}
                                    className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white"
                                >
                                    Send via WhatsApp
                                </button>
                            )}
                            <Link
                                href={route('payments.create', {
                                    member_id: invoice.member_id,
                                    invoice_id: invoice.id,
                                })}
                                className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white"
                            >
                                Record payment
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
