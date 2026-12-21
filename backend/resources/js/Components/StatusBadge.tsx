const colors: Record<string, string> = {
    active: 'bg-green-100 text-green-800',
    trial: 'bg-blue-100 text-blue-800',
    present: 'bg-green-100 text-green-800',
    paid: 'bg-green-100 text-green-800',
    confirmed: 'bg-green-100 text-green-800',
    sent: 'bg-green-100 text-green-800',
    delivered: 'bg-green-100 text-green-800',
    late: 'bg-amber-100 text-amber-800',
    part_paid: 'bg-amber-100 text-amber-800',
    queued: 'bg-blue-100 text-blue-800',
    draft: 'bg-gray-100 text-gray-700',
    issued: 'bg-blue-100 text-blue-800',
    overdue: 'bg-red-100 text-red-800',
    failed: 'bg-red-100 text-red-800',
    absent: 'bg-red-100 text-red-800',
    suspended: 'bg-red-100 text-red-800',
    inactive: 'bg-gray-100 text-gray-700',
    expired: 'bg-orange-100 text-orange-800',
    archived: 'bg-gray-100 text-gray-700',
    excused: 'bg-purple-100 text-purple-800',
    not_marked: 'bg-gray-100 text-gray-700',
    cancelled: 'bg-gray-100 text-gray-700',
    reversed: 'bg-orange-100 text-orange-800',
};

export default function StatusBadge({ status }: { status?: string | null }) {
    const value = status ?? 'unknown';

    return (
        <span
            className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${colors[value] ?? 'bg-gray-100 text-gray-700'}`}
        >
            {value.replaceAll('_', ' ')}
        </span>
    );
}
