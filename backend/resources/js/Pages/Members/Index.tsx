import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Pagination from '@/Components/Pagination';
import StatusBadge from '@/Components/StatusBadge';
import { PageProps, User } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { FormEvent } from 'react';

interface Member {
    id: number;
    member_number: string;
    first_name: string;
    last_name: string;
    phone: string;
    email?: string | null;
    status: string;
    joined_on?: string | null;
    current_membership?: {
        rate_plan?: { name?: string } | null;
    } | null;
    last_attendance?: {
        marked_at?: string | null;
        status?: string;
    } | null;
}

type MembersIndexProps = PageProps<{
    members: {
        data: Member[];
        links?: { url: string | null; label: string; active: boolean }[];
    };
    filters: { q: string; status: string; plan: number | null };
    counts: Record<string, number>;
    plans: { id: number; name: string }[];
}>;

const tabs = [
    { value: 'active_on_ramp', label: 'Active & trial' },
    { value: 'all', label: 'All' },
    { value: 'suspended', label: 'Suspended' },
    { value: 'inactive', label: 'Inactive' },
];

export default function MembersIndex({
    members,
    filters,
    counts,
    plans,
}: MembersIndexProps) {
    const user = usePage().props.auth.user as User;
    const canWrite = ['admin', 'owner', 'manager', 'reception'].includes(
        user.role ?? '',
    );

    const applyFilters = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        router.get(
            route('members.index'),
            {
                q: data.get('q') || undefined,
                status: data.get('status') || 'active_on_ramp',
                plan: data.get('plan') || undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    return (
        <AuthenticatedLayout
            header={
                <div className="flex items-center justify-between">
                    <h2 className="text-xl font-semibold leading-tight text-gray-800">
                        Client Register
                    </h2>
                    {canWrite && (
                        <Link
                            href={route('members.create')}
                            className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white"
                        >
                            Add client
                        </Link>
                    )}
                </div>
            }
        >
            <Head title="Clients" />

            <div className="py-8">
                <div className="mx-auto max-w-7xl space-y-5 px-4 sm:px-6 lg:px-8">
                    <div className="grid gap-3 sm:grid-cols-4">
                        {tabs.map((tab) => (
                            <button
                                key={tab.value}
                                onClick={() =>
                                    router.get(
                                        route('members.index'),
                                        {
                                            ...filters,
                                            status: tab.value,
                                        },
                                        {
                                            preserveState: true,
                                            replace: true,
                                        },
                                    )
                                }
                                className={`rounded-lg px-4 py-3 text-left text-sm ${
                                    filters.status === tab.value
                                        ? 'bg-gray-900 text-white'
                                        : 'bg-white text-gray-700 ring-1 ring-gray-200'
                                }`}
                            >
                                <span className="block font-medium">
                                    {tab.label}
                                </span>
                                <span className="text-xs opacity-75">
                                    {counts[tab.value] ?? 0}
                                </span>
                            </button>
                        ))}
                    </div>

                    <form
                        onSubmit={applyFilters}
                        className="grid gap-3 rounded-lg bg-white p-4 shadow-sm ring-1 ring-gray-200 sm:grid-cols-4"
                    >
                        <input
                            type="search"
                            name="q"
                            defaultValue={filters.q}
                            placeholder="Search name, phone, member no."
                            className="rounded-md border-gray-300 text-sm"
                        />
                        <select
                            name="plan"
                            defaultValue={filters.plan ?? ''}
                            className="rounded-md border-gray-300 text-sm"
                        >
                            <option value="">All plans</option>
                            {plans.map((plan) => (
                                <option key={plan.id} value={plan.id}>
                                    {plan.name}
                                </option>
                            ))}
                        </select>
                        <input
                            type="hidden"
                            name="status"
                            value={filters.status}
                        />
                        <button className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white">
                            Search
                        </button>
                    </form>

                    <div className="overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-gray-200">
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200 text-sm">
                                <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                                    <tr>
                                        <th className="px-4 py-3">Client</th>
                                        <th className="px-4 py-3">Phone</th>
                                        <th className="px-4 py-3">Plan</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">Last visit</th>
                                        <th className="px-4 py-3 text-right">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {members.data.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan={6}
                                                className="px-4 py-8 text-center text-gray-500"
                                            >
                                                No clients found.
                                            </td>
                                        </tr>
                                    )}
                                    {members.data.map((member) => (
                                        <tr key={member.id}>
                                            <td className="px-4 py-3">
                                                <Link
                                                    href={route(
                                                        'members.show',
                                                        member.id,
                                                    )}
                                                    className="font-medium text-indigo-700 hover:underline"
                                                >
                                                    {member.first_name}{' '}
                                                    {member.last_name}
                                                </Link>
                                                <p className="text-xs text-gray-500">
                                                    {member.member_number}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3">
                                                {member.phone}
                                            </td>
                                            <td className="px-4 py-3">
                                                {member.current_membership
                                                    ?.rate_plan?.name ??
                                                    '—'}
                                            </td>
                                            <td className="px-4 py-3">
                                                <StatusBadge
                                                    status={member.status}
                                                />
                                            </td>
                                            <td className="px-4 py-3">
                                                {member.last_attendance
                                                    ?.marked_at
                                                    ? new Date(
                                                          member.last_attendance
                                                              .marked_at,
                                                      ).toLocaleDateString()
                                                    : '—'}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="flex justify-end gap-2">
                                                    <Link
                                                        href={route(
                                                            'members.show',
                                                            member.id,
                                                        )}
                                                        className="text-indigo-600 hover:underline"
                                                    >
                                                        View
                                                    </Link>
                                                    {canWrite && (
                                                        <Link
                                                            href={route(
                                                                'members.edit',
                                                                member.id,
                                                            )}
                                                            className="text-gray-700 hover:underline"
                                                        >
                                                            Edit
                                                        </Link>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="border-t border-gray-100 p-4">
                            <Pagination links={members.links} />
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
