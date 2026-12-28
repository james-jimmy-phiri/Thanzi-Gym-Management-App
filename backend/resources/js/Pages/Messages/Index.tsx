import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Pagination from '@/Components/Pagination';
import StatusBadge from '@/Components/StatusBadge';
import { PageProps, User } from '@/types';
import { hasAnyRole } from '@/roles';
import { Head, router, usePage } from '@inertiajs/react';

interface MessageLog {
    id: number;
    channel: string;
    type: string;
    recipient: string;
    body?: string | null;
    status: string;
    provider_reference?: string | null;
    sent_at?: string | null;
    error_message?: string | null;
    member?: {
        id: number;
        member_number: string;
        first_name: string;
        last_name: string;
    } | null;
    sent_by?: { name: string } | null;
}

type MessagesIndexProps = PageProps<{
    logs: {
        data: MessageLog[];
        links?: { url: string | null; label: string; active: boolean }[];
    };
    filters: { type: string; status: string };
}>;

const types = ['invoice', 'receipt', 'progress_report', 'welcome', 'reminder', 'motivational'];
const statuses = ['queued', 'sent', 'delivered', 'read', 'failed'];
const date = (value?: string | null) =>
    value ? new Date(value).toLocaleString() : '—';

export default function MessagesIndex({ logs, filters }: MessagesIndexProps) {
    const user = usePage().props.auth.user as User;
    const canManageTemplates = hasAnyRole(user, 'admin', 'owner', 'manager');

    const applyFilters = (key: 'type' | 'status', value: string) => {
        router.get(
            route('messages.index'),
            {
                type: key === 'type' ? value || undefined : filters.type || undefined,
                status: key === 'status' ? value || undefined : filters.status || undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    return (
        <AuthenticatedLayout
            header={
                <div className="flex items-center justify-between">
                    <h2 className="font-headline text-headline-sm uppercase tracking-wide text-ink dark:text-night-ink">
                        WhatsApp message log
                    </h2>
                    {canManageTemplates && (
                        <a
                            href={route('messages.templates')}
                            className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white"
                        >
                            Templates
                        </a>
                    )}
                </div>
            }
        >
            <Head title="Messages" />

            <div className="py-8">
                <div className="mx-auto max-w-7xl space-y-5 px-4 sm:px-6 lg:px-8">
                    <div className="flex flex-wrap gap-3 rounded-lg bg-white p-4 shadow-sm ring-1 ring-gray-200">
                        <select
                            className="rounded-md border-gray-300 text-sm"
                            value={filters.type}
                            onChange={(e) => applyFilters('type', e.target.value)}
                        >
                            <option value="">All types</option>
                            {types.map((type) => (
                                <option key={type} value={type}>
                                    {type.replaceAll('_', ' ')}
                                </option>
                            ))}
                        </select>
                        <select
                            className="rounded-md border-gray-300 text-sm"
                            value={filters.status}
                            onChange={(e) => applyFilters('status', e.target.value)}
                        >
                            <option value="">All statuses</option>
                            {statuses.map((status) => (
                                <option key={status} value={status}>
                                    {status}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-gray-200">
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200 text-sm">
                                <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                                    <tr>
                                        <th className="px-4 py-3">Sent</th>
                                        <th className="px-4 py-3">Client</th>
                                        <th className="px-4 py-3">Type</th>
                                        <th className="px-4 py-3">Recipient</th>
                                        <th className="px-4 py-3">Message</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">By</th>
                                        <th className="px-4 py-3">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {logs.data.length === 0 && (
                                        <tr>
                                            <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                                                No messages logged yet.
                                            </td>
                                        </tr>
                                    )}
                                    {logs.data.map((log) => (
                                        <tr key={log.id}>
                                            <td className="px-4 py-3">{date(log.sent_at ?? undefined)}</td>
                                            <td className="px-4 py-3">
                                                {log.member
                                                    ? `${log.member.first_name} ${log.member.last_name}`
                                                    : '—'}
                                            </td>
                                            <td className="px-4 py-3">{log.type.replaceAll('_', ' ')}</td>
                                            <td className="px-4 py-3">{log.recipient}</td>
                                            <td className="max-w-xs px-4 py-3">
                                                <p className="truncate">{log.body ?? '—'}</p>
                                                {log.error_message && (
                                                    <p className="text-xs text-red-600">{log.error_message}</p>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                <StatusBadge status={log.status} />
                                                {log.provider_reference && (
                                                    <p className="mt-1 text-xs text-gray-400">{log.provider_reference}</p>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">{log.sent_by?.name ?? 'System'}</td>
                                            <td className="px-4 py-3">
                                                {['queued', 'failed'].includes(log.status) && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            router.post(route('messages.retry', log.id), {}, { preserveScroll: true })
                                                        }
                                                        className="rounded-md bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700 hover:bg-gray-200"
                                                    >
                                                        Retry
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="border-t border-gray-100 p-4">
                            <Pagination links={logs.links} />
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
