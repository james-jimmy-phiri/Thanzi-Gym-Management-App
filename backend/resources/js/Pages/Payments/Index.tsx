import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Pagination from '@/Components/Pagination';
import StatusBadge from '@/Components/StatusBadge';
import { PageProps, User } from '@/types';
import { hasAnyRole } from '@/roles';
import { Head, Link, router, usePage } from '@inertiajs/react';

interface Payment {
    id: number;
    receipt_number: string;
    amount: string | number;
    method: string;
    paid_on: string;
    reference?: string | null;
    status: string;
    reversed_at?: string | null;
    proof_url?: string | null;
    member?: {
        id: number;
        member_number: string;
        first_name: string;
        last_name: string;
    };
    membership?: { rate_plan?: { name: string } | null } | null;
    receiver?: { name: string } | null;
}

type PaymentsIndexProps = PageProps<{
    payments: {
        data: Payment[];
        links?: { url: string | null; label: string; active: boolean }[];
    };
}>;

const dateTime = (value?: string | null) =>
    value ? new Date(value).toLocaleString() : '—';

const methodLabel = (method: string) =>
    method.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export default function PaymentsIndex({ payments, gym }: PaymentsIndexProps) {
    const user = usePage().props.auth.user as User;
    const canRecord = hasAnyRole(
        user,
        'admin',
        'owner',
        'manager',
        'reception',
        'cashier',
    );
    const canSend = canRecord;
    const canReverse = hasAnyRole(user, 'admin', 'owner', 'manager');
    const currency = gym?.currency ?? 'MWK';
    const money = (value: string | number) =>
        `${currency} ${Number(value).toLocaleString()}`;

    const sendReceipt = (payment: Payment) => {
        if (!window.confirm(`Queue receipt ${payment.receipt_number} for WhatsApp?`)) {
            return;
        }
        router.post(route('payments.send', payment.id), {}, { preserveScroll: true });
    };

    const reversePayment = (payment: Payment) => {
        const reason = window.prompt(`Reason for reversing ${payment.receipt_number}`);
        if (!reason) {
            return;
        }
        router.post(
            route('payments.reverse', payment.id),
            { reason },
            { preserveScroll: true },
        );
    };

    return (
        <AuthenticatedLayout
            header={
                <div className="flex items-center justify-between">
                    <h2 className="font-headline text-headline-sm uppercase tracking-wide text-ink dark:text-night-ink">
                        Payments & receipts
                    </h2>
                    {canRecord && (
                        <Link
                            href={route('payments.create')}
                            className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white"
                        >
                            Record payment
                        </Link>
                    )}
                </div>
            }
        >
            <Head title="Payments" />

            <div className="py-8">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-gray-200">
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200 text-sm">
                                <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                                    <tr>
                                        <th className="px-4 py-3">Receipt</th>
                                        <th className="px-4 py-3">Client</th>
                                        <th className="px-4 py-3">Date</th>
                                        <th className="px-4 py-3">Method</th>
                                        <th className="px-4 py-3">Reference</th>
                                        <th className="px-4 py-3">Received by</th>
                                        <th className="px-4 py-3">Amount</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {payments.data.length === 0 && (
                                        <tr>
                                            <td colSpan={9} className="px-4 py-8 text-center text-gray-500">
                                                No payments recorded.
                                            </td>
                                        </tr>
                                    )}
                                    {payments.data.map((payment) => (
                                        <tr key={payment.id}>
                                            <td className="px-4 py-3 font-medium">
                                                {payment.receipt_number}
                                            </td>
                                            <td className="px-4 py-3">
                                                {payment.member?.first_name}{' '}
                                                {payment.member?.last_name}
                                                <p className="text-xs text-gray-500">
                                                    {payment.member?.member_number}
                                                    {payment.membership?.rate_plan?.name
                                                        ? ` · ${payment.membership.rate_plan.name}`
                                                        : ''}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3">{dateTime(payment.paid_on)}</td>
                                            <td className="px-4 py-3">{methodLabel(payment.method)}</td>
                                            <td className="px-4 py-3">{payment.reference ?? '—'}</td>
                                            <td className="px-4 py-3">{payment.receiver?.name ?? '—'}</td>
                                            <td className="px-4 py-3 font-medium">
                                                {money(payment.amount)}
                                            </td>
                                            <td className="px-4 py-3">
                                                <StatusBadge status={payment.status} />
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="flex justify-end gap-3">
                                                    <a
                                                        href={route('payments.receipt.pdf', payment.id)}
                                                        className="text-gray-600 hover:underline"
                                                    >
                                                        PDF
                                                    </a>
                                                    {payment.proof_url && (
                                                        <a
                                                            href={payment.proof_url}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="text-gray-600 hover:underline"
                                                        >
                                                            Proof
                                                        </a>
                                                    )}
                                                    {canSend && payment.status === 'confirmed' && (
                                                        <button
                                                            onClick={() => sendReceipt(payment)}
                                                            className="text-indigo-600 hover:underline"
                                                        >
                                                            Send
                                                        </button>
                                                    )}
                                                    {canReverse &&
                                                        payment.status === 'confirmed' &&
                                                        !payment.reversed_at && (
                                                            <button
                                                                onClick={() => reversePayment(payment)}
                                                                className="text-red-600 hover:underline"
                                                            >
                                                                Reverse
                                                            </button>
                                                        )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="border-t border-gray-100 p-4">
                            <Pagination links={payments.links} />
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
