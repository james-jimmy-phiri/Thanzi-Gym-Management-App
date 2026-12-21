import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import StatCard from '@/Components/StatCard';
import StatusBadge from '@/Components/StatusBadge';
import { PageProps } from '@/types';
import { Head, router } from '@inertiajs/react';
import { FormEvent } from 'react';

interface RosterMember {
    id: number;
    member_number: string;
    name: string;
    phone: string;
    status: string;
    membership_ok: boolean;
    attendance: string;
    record_id?: number | null;
}

type AttendanceProps = PageProps<{
    date: string;
    session: {
        id: number;
        session_date: string;
        name: string;
        trainer?: { name: string } | null;
    };
    roster: RosterMember[];
    summary: Record<string, number>;
}>;

const statuses = ['present', 'late', 'absent', 'excused'] as const;

export default function AttendanceIndex({
    date,
    session,
    roster,
    summary,
}: AttendanceProps) {
    const applyDate = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        router.get(
            route('attendance.index'),
            { date: data.get('date') },
            { preserveState: true, replace: true },
        );
    };

    const checkIn = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        router.post(
            route('attendance.check-in'),
            {
                identifier: data.get('identifier'),
                source: data.get('source'),
                date: data.get('date'),
            },
            { preserveScroll: true },
        );
    };

    const mark = (member: RosterMember, status: string) => {
        const payload: Record<string, string | number> = {
            member_id: member.id,
            date,
            status,
        };

        if (member.record_id) {
            const reason = window.prompt('Reason for attendance correction');
            if (reason === null) {
                return;
            }
            if (reason) {
                payload.reason = reason;
            }
        }

        router.post(route('attendance.store'), payload, {
            preserveScroll: true,
        });
    };

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h2 className="text-xl font-semibold leading-tight text-gray-800">
                            Attendance roster
                        </h2>
                        <p className="text-sm text-gray-500">
                            {session.name} · {session.session_date}
                            {session.trainer ? ` · ${session.trainer.name}` : ''}
                        </p>
                    </div>
                    <form onSubmit={applyDate} className="flex items-end gap-2">
                        <label className="text-xs font-medium text-gray-600">
                            Date
                            <input
                                type="date"
                                name="date"
                                defaultValue={date}
                                className="mt-1 block rounded-md border-gray-300 text-sm"
                            />
                        </label>
                        <button className="rounded-md bg-gray-900 px-3 py-2 text-sm text-white">
                            Open
                        </button>
                    </form>
                </div>
            }
        >
            <Head title="Attendance" />

            <div className="py-8">
                <div className="mx-auto max-w-7xl space-y-5 px-4 sm:px-6 lg:px-8">
                    <div className="grid gap-4 sm:grid-cols-4">
                        <StatCard label="Present" value={summary.present ?? 0} />
                        <StatCard label="Late" value={summary.late ?? 0} />
                        <StatCard label="Absent" value={summary.absent ?? 0} />
                        <StatCard label="Excused" value={summary.excused ?? 0} />
                    </div>

                    <form
                        onSubmit={checkIn}
                        className="flex flex-col gap-3 rounded-lg bg-white p-4 shadow-sm ring-1 ring-gray-200 sm:flex-row sm:items-end"
                    >
                        <input type="hidden" name="date" value={date} />
                        <label className="flex-1 text-xs font-medium text-gray-600">
                            Check-in identifier
                            <input
                                name="identifier"
                                required
                                placeholder="QR payload, barcode, NFC or member number"
                                className="mt-1 block w-full rounded-md border-gray-300 text-sm"
                            />
                        </label>
                        <label className="text-xs font-medium text-gray-600">
                            Source
                            <select name="source" defaultValue="qr" className="mt-1 block rounded-md border-gray-300 text-sm">
                                <option value="qr">QR</option>
                                <option value="barcode">Barcode</option>
                                <option value="nfc">NFC</option>
                                <option value="device">Device</option>
                            </select>
                        </label>
                        <button className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white">
                            Check in
                        </button>
                    </form>

                    <div className="overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-gray-200">
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200 text-sm">
                                <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                                    <tr>
                                        <th className="px-4 py-3">Client</th>
                                        <th className="px-4 py-3">Membership</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">Mark</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {roster.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan={4}
                                                className="px-4 py-8 text-center text-gray-500"
                                            >
                                                No active clients on the roster.
                                            </td>
                                        </tr>
                                    )}
                                    {roster.map((member) => (
                                        <tr key={member.id}>
                                            <td className="px-4 py-3">
                                                <p className="font-medium text-gray-900">
                                                    {member.name}
                                                </p>
                                                <p className="text-xs text-gray-500">
                                                    {member.member_number} ·{' '}
                                                    {member.phone}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3">
                                                {member.membership_ok ? (
                                                    <StatusBadge status="active" />
                                                ) : (
                                                    <StatusBadge status="expired" />
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                <StatusBadge
                                                    status={member.attendance}
                                                />
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex flex-wrap gap-2">
                                                    {statuses.map((status) => (
                                                        <button
                                                            key={status}
                                                            type="button"
                                                            onClick={() =>
                                                                mark(
                                                                    member,
                                                                    status,
                                                                )
                                                            }
                                                            className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                                                                member.attendance ===
                                                                status
                                                                    ? 'bg-gray-900 text-white'
                                                                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                                            }`}
                                                        >
                                                            {status}
                                                        </button>
                                                    ))}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
