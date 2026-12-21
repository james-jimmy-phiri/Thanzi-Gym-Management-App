import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import StatCard from '@/Components/StatCard';
import StatusBadge from '@/Components/StatusBadge';
import { PageProps } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import { FormEvent } from 'react';

interface MemberRow {
    id: number;
    member_number: string;
    first_name: string;
    last_name: string;
    phone?: string | null;
    status: string;
    current_membership?: {
        ends_on?: string | null;
        rate_plan?: { name?: string } | null;
    } | null;
}

type DashboardProps = PageProps<{
    stats: Record<string, number>;
    filters: { from: string; to: string };
    recentMembers: MemberRow[];
    expiring: MemberRow[];
    canSeeFinance: boolean;
}>;

export default function Dashboard({
    stats,
    filters,
    recentMembers,
    expiring,
    canSeeFinance,
    gym,
}: DashboardProps) {
    const currency = gym?.currency ?? 'MWK';
    const money = (value?: number) =>
        `${currency} ${Number(value ?? 0).toLocaleString()}`;

    const applyFilters = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        router.get(
            route('dashboard'),
            {
                from: data.get('from'),
                to: data.get('to'),
            },
            { preserveState: true, replace: true },
        );
    };

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <h2 className="text-xl font-semibold leading-tight text-gray-800">
                        Gym Dashboard
                    </h2>
                    <form
                        onSubmit={applyFilters}
                        className="flex items-end gap-2"
                    >
                        <label className="text-xs font-medium text-gray-600">
                            From
                            <input
                                type="date"
                                name="from"
                                defaultValue={filters.from}
                                className="mt-1 block rounded-md border-gray-300 text-sm"
                            />
                        </label>
                        <label className="text-xs font-medium text-gray-600">
                            To
                            <input
                                type="date"
                                name="to"
                                defaultValue={filters.to}
                                className="mt-1 block rounded-md border-gray-300 text-sm"
                            />
                        </label>
                        <button className="rounded-md bg-gray-900 px-3 py-2 text-sm text-white">
                            Apply
                        </button>
                    </form>
                </div>
            }
        >
            <Head title="Dashboard" />

            <div className="py-8">
                <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <StatCard
                            label="Registered clients"
                            value={stats.registered ?? 0}
                            hint={`${stats.active ?? 0} active · ${stats.trial ?? 0} trial`}
                        />
                        <StatCard
                            label="New clients"
                            value={stats.new ?? 0}
                            hint="Selected period"
                        />
                        <StatCard
                            label="Attendance today"
                            value={stats.attendance_today ?? 0}
                        />
                        <StatCard
                            label="Expired memberships"
                            value={stats.expired ?? 0}
                        />
                    </div>

                    {canSeeFinance && (
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <StatCard
                                label="Billed"
                                value={money(stats.billed)}
                                hint="Selected period"
                            />
                            <StatCard
                                label="Collected"
                                value={money(stats.collected)}
                                hint="Selected period"
                            />
                            <StatCard
                                label="Outstanding"
                                value={money(stats.outstanding)}
                            />
                            <StatCard
                                label="Overdue invoices"
                                value={stats.overdue ?? 0}
                            />
                        </div>
                    )}

                    <div className="grid gap-6 lg:grid-cols-2">
                        <section className="rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200">
                            <div className="mb-4 flex items-center justify-between">
                                <h3 className="font-semibold text-gray-900">
                                    Recent clients
                                </h3>
                                <Link
                                    href={route('members.index')}
                                    className="text-sm text-indigo-600 hover:underline"
                                >
                                    View all
                                </Link>
                            </div>
                            <div className="space-y-3">
                                {recentMembers.length === 0 && (
                                    <p className="text-sm text-gray-500">
                                        No clients yet.
                                    </p>
                                )}
                                {recentMembers.map((member) => (
                                    <Link
                                        key={member.id}
                                        href={route('members.show', member.id)}
                                        className="flex items-center justify-between rounded-md border border-gray-100 p-3 hover:bg-gray-50"
                                    >
                                        <div>
                                            <p className="font-medium text-gray-900">
                                                {member.first_name}{' '}
                                                {member.last_name}
                                            </p>
                                            <p className="text-xs text-gray-500">
                                                {member.member_number} ·{' '}
                                                {member.current_membership
                                                    ?.rate_plan?.name ??
                                                    'No plan'}
                                            </p>
                                        </div>
                                        <StatusBadge status={member.status} />
                                    </Link>
                                ))}
                            </div>
                        </section>

                        <section className="rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200">
                            <h3 className="mb-4 font-semibold text-gray-900">
                                Memberships expiring soon
                            </h3>
                            <div className="space-y-3">
                                {expiring.length === 0 && (
                                    <p className="text-sm text-gray-500">
                                        No memberships expiring in the next 14
                                        days.
                                    </p>
                                )}
                                {expiring.map((member) => (
                                    <div
                                        key={member.id}
                                        className="flex items-center justify-between rounded-md border border-gray-100 p-3"
                                    >
                                        <div>
                                            <p className="font-medium text-gray-900">
                                                {member.first_name}{' '}
                                                {member.last_name}
                                            </p>
                                            <p className="text-xs text-gray-500">
                                                {member.current_membership
                                                    ?.rate_plan?.name ??
                                                    'No plan'}{' '}
                                                · ends{' '}
                                                {member.current_membership
                                                    ?.ends_on ?? '—'}
                                            </p>
                                        </div>
                                        <StatusBadge status={member.status} />
                                    </div>
                                ))}
                            </div>
                        </section>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
