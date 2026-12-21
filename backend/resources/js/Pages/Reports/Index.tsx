import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import StatCard from '@/Components/StatCard';
import StatusBadge from '@/Components/StatusBadge';
import { PageProps } from '@/types';
import { Head, router } from '@inertiajs/react';
import { FormEvent } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
type ReportsProps = PageProps<{
    filters: { from: string; to: string; inactive_days: number };
    attendance: {
        total: number;
        unique_members: number;
        by_status: Record<string, number>;
        top_visitors: any[];
        inactive_members: any[];
    };
    finance: {
        invoices_by_status: Record<string, number>;
        billed: number;
        collected: number;
        outstanding: number;
        overdue_count: number;
        payments_by_method: Record<string, number>;
        collections_by_method: Record<string, number>;
    };
    auditLogs: any[];
}>;

const date = (value?: string | null) =>
    value ? new Date(value).toLocaleDateString() : '—';

export default function ReportsIndex({ filters, attendance, finance, auditLogs, gym }: ReportsProps) {
    const currency = gym?.currency ?? 'MWK';
    const money = (value: string | number) => `${currency} ${Number(value).toLocaleString()}`;

    const applyFilters = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        router.get(
            route('reports.index'),
            {
                from: data.get('from'),
                to: data.get('to'),
                inactive_days: data.get('inactive_days'),
            },
            { preserveState: true, replace: true },
        );
    };

    const exportHref = (type: string) =>
        route('reports.export', { type, from: filters.from, to: filters.to });

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <h2 className="text-xl font-semibold leading-tight text-gray-800">
                        Reports centre
                    </h2>
                    <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-2">
                        <input type="date" name="from" defaultValue={filters.from} className="rounded-md border-gray-300 text-sm" />
                        <input type="date" name="to" defaultValue={filters.to} className="rounded-md border-gray-300 text-sm" />
                        <input type="number" name="inactive_days" min="1" defaultValue={filters.inactive_days} className="w-24 rounded-md border-gray-300 text-sm" title="Inactive days" />
                        <button className="rounded-md bg-gray-900 px-3 py-2 text-sm text-white">Apply</button>
                    </form>
                </div>
            }
        >
            <Head title="Reports" />

            <div className="py-8">
                <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
                    <div className="flex flex-wrap gap-2">
                        {['attendance', 'finance', 'audit'].map((type) => (
                            <a
                                key={type}
                                href={exportHref(type)}
                                className="rounded-md bg-white px-4 py-2 text-sm font-medium text-gray-700 ring-1 ring-gray-300 hover:bg-gray-50"
                            >
                                Export {type} CSV
                            </a>
                        ))}
                    </div>

                    <section className="rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200">
                        <h3 className="mb-4 font-semibold text-gray-900">Attendance</h3>
                        <div className="mb-5 grid gap-4 sm:grid-cols-3">
                            <StatCard label="Records" value={attendance.total} />
                            <StatCard label="Unique members" value={attendance.unique_members} />
                            <StatCard
                                label="By status"
                                value={Object.entries(attendance.by_status).map(([key, value]) => `${key}: ${value}`).join(' · ') || '—'}
                            />
                        </div>
                        <div className="grid gap-6 lg:grid-cols-2">
                            <div>
                                <h4 className="mb-3 text-sm font-medium text-gray-700">Top visitors</h4>
                                <div className="space-y-2">
                                    {attendance.top_visitors.length === 0 && <p className="text-sm text-gray-500">No visits in period.</p>}
                                    {attendance.top_visitors.map((item: any) => (
                                        <div key={item.member?.id} className="flex justify-between rounded-md border border-gray-100 p-3 text-sm">
                                            <span>{item.member?.first_name} {item.member?.last_name}</span>
                                            <span className="font-medium">{item.visits} visits</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <h4 className="mb-3 text-sm font-medium text-gray-700">Inactive members</h4>
                                <div className="space-y-2">
                                    {attendance.inactive_members.length === 0 && <p className="text-sm text-gray-500">No inactive members.</p>}
                                    {attendance.inactive_members.map((member: any) => (
                                        <div key={member.id} className="flex justify-between rounded-md border border-gray-100 p-3 text-sm">
                                            <div>
                                                <p className="font-medium">{member.first_name} {member.last_name}</p>
                                                <p className="text-xs text-gray-500">Last visit {date(member.last_attendance?.marked_at)}</p>
                                            </div>
                                            <StatusBadge status={member.status} />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </section>

                    <section className="rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200">
                        <h3 className="mb-4 font-semibold text-gray-900">Finance</h3>
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                            <StatCard label="Billed" value={money(finance.billed)} />
                            <StatCard label="Collected" value={money(finance.collected)} />
                            <StatCard label="Outstanding" value={money(finance.outstanding)} />
                            <StatCard label="Overdue invoices" value={finance.overdue_count} />
                            <StatCard
                                label="Invoice statuses"
                                value={Object.entries(finance.invoices_by_status).map(([key, value]) => `${key}: ${value}`).join(' · ') || '—'}
                            />
                        </div>
                        <div className="mt-5 grid gap-4 sm:grid-cols-2">
                            <div>
                                <h4 className="mb-3 text-sm font-medium text-gray-700">Payments by method</h4>
                                {Object.keys(finance.payments_by_method).length === 0 ? (
                                    <p className="text-sm text-gray-500">No payments in period.</p>
                                ) : (
                                    Object.entries(finance.payments_by_method).map(([method, count]) => (
                                        <div key={method} className="flex justify-between border-b border-gray-100 py-2 text-sm">
                                            <span className="capitalize">{method.replaceAll('_', ' ')}</span>
                                            <span>{count} · {money(finance.collections_by_method[method] ?? 0)}</span>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </section>

                    <section className="rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200">
                        <h3 className="mb-4 font-semibold text-gray-900">Audit trail</h3>
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200 text-sm">
                                <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                                    <tr>
                                        <th className="px-4 py-3">Date</th>
                                        <th className="px-4 py-3">User</th>
                                        <th className="px-4 py-3">Action</th>
                                        <th className="px-4 py-3">Entity</th>
                                        <th className="px-4 py-3">Reason</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {auditLogs.length === 0 && (
                                        <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-500">No audit records.</td></tr>
                                    )}
                                    {auditLogs.map((log: any) => (
                                        <tr key={log.id}>
                                            <td className="px-4 py-3">{date(log.created_at)}</td>
                                            <td className="px-4 py-3">{log.user?.name ?? 'System'}</td>
                                            <td className="px-4 py-3">{log.action}</td>
                                            <td className="px-4 py-3">{log.entity_type} #{log.entity_id ?? '—'}</td>
                                            <td className="px-4 py-3">{log.reason ?? '—'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
