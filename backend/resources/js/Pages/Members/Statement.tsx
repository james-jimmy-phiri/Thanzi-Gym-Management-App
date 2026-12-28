import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import StatusBadge from '@/Components/StatusBadge';
import { PageProps } from '@/types';
import { Head, router } from '@inertiajs/react';
import { FormEvent } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
type StatementProps = PageProps<{
    member: any;
    transactions: any[];
    summary: { opening: number; closing: number; billed: number; paid: number };
    filters: { from: string | null; to: string };
}>;

const date = (value?: string | null) =>
    value ? new Date(value).toLocaleDateString() : '—';

export default function MemberStatement({ member, transactions, summary, filters, gym }: StatementProps) {
    const currency = gym?.currency ?? 'MWK';
    const money = (value: string | number) => `${currency} ${Number(value).toLocaleString()}`;

    let running = Number(summary.opening);
    const rows = transactions.map((transaction) => {
        running += Number(transaction.debit) - Number(transaction.credit);
        return { ...transaction, balance: running };
    });

    const applyFilters = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        router.get(
            route('members.statement', member.id),
            { from: data.get('from') || undefined, to: data.get('to') || undefined },
            { preserveState: true, replace: true },
        );
    };

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h2 className="font-headline text-headline-sm uppercase tracking-wide text-ink dark:text-night-ink">
                            Account statement
                        </h2>
                        <p className="text-sm text-gray-500">
                            {member.first_name} {member.last_name} · {member.member_number}
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <a
                            href={route('members.statement.pdf', {
                                member: member.id,
                                from: filters.from ?? undefined,
                                to: filters.to,
                            })}
                            className="rounded-md bg-white px-4 py-2 text-sm font-medium text-gray-700 ring-1 ring-gray-300"
                        >
                            Download PDF
                        </a>
                        <button
                            onClick={() => window.print()}
                            className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white"
                        >
                            Print
                        </button>
                    </div>
                </div>
            }
        >
            <Head title="Account statement" />

            <div className="py-8">
                <div className="mx-auto max-w-6xl space-y-5 px-4 sm:px-6 lg:px-8">
                    <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-3 rounded-lg bg-white p-4 shadow-sm ring-1 ring-gray-200">
                        <label className="text-xs font-medium text-gray-600">
                            From
                            <input type="date" name="from" defaultValue={filters.from ?? ''} className="mt-1 block rounded-md border-gray-300 text-sm" />
                        </label>
                        <label className="text-xs font-medium text-gray-600">
                            To
                            <input type="date" name="to" defaultValue={filters.to} className="mt-1 block rounded-md border-gray-300 text-sm" />
                        </label>
                        <button className="rounded-md bg-gray-900 px-4 py-2 text-sm text-white">Apply</button>
                    </form>

                    <div className="grid gap-4 sm:grid-cols-4">
                        <div className="rounded-lg bg-white p-4 shadow-sm ring-1 ring-gray-200">
                            <p className="text-xs uppercase text-gray-500">Opening</p>
                            <p className="text-lg font-semibold">{money(summary.opening)}</p>
                        </div>
                        <div className="rounded-lg bg-white p-4 shadow-sm ring-1 ring-gray-200">
                            <p className="text-xs uppercase text-gray-500">Billed</p>
                            <p className="text-lg font-semibold">{money(summary.billed)}</p>
                        </div>
                        <div className="rounded-lg bg-white p-4 shadow-sm ring-1 ring-gray-200">
                            <p className="text-xs uppercase text-gray-500">Paid</p>
                            <p className="text-lg font-semibold">{money(summary.paid)}</p>
                        </div>
                        <div className="rounded-lg bg-white p-4 shadow-sm ring-1 ring-gray-200">
                            <p className="text-xs uppercase text-gray-500">Closing</p>
                            <p className="text-lg font-semibold">{money(summary.closing)}</p>
                        </div>
                    </div>

                    <div className="overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-gray-200">
                        <table className="min-w-full divide-y divide-gray-200 text-sm">
                            <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                                <tr>
                                    <th className="px-4 py-3">Date</th>
                                    <th className="px-4 py-3">Type</th>
                                    <th className="px-4 py-3">Reference</th>
                                    <th className="px-4 py-3">Description</th>
                                    <th className="px-4 py-3 text-right">Debit</th>
                                    <th className="px-4 py-3 text-right">Credit</th>
                                    <th className="px-4 py-3 text-right">Balance</th>
                                    <th className="px-4 py-3">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {rows.length === 0 && (
                                    <tr>
                                        <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                                            No transactions in this period.
                                        </td>
                                    </tr>
                                )}
                                {rows.map((row, index) => (
                                    <tr key={`${row.type}-${row.reference}-${index}`}>
                                        <td className="px-4 py-3">{date(row.date)}</td>
                                        <td className="px-4 py-3 capitalize">{row.type}</td>
                                        <td className="px-4 py-3 font-medium">{row.reference}</td>
                                        <td className="px-4 py-3">{row.description}</td>
                                        <td className="px-4 py-3 text-right">{row.debit ? money(row.debit) : '—'}</td>
                                        <td className="px-4 py-3 text-right">{row.credit ? money(row.credit) : '—'}</td>
                                        <td className="px-4 py-3 text-right font-medium">{money(row.balance)}</td>
                                        <td className="px-4 py-3"><StatusBadge status={row.status} /></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
