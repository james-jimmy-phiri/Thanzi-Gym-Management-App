const colors: Record<string, string> = {
    active: 'bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300',
    trial: 'bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300',
    present: 'bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300',
    paid: 'bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300',
    confirmed: 'bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300',
    sent: 'bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300',
    delivered: 'bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300',
    late: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
    part_paid: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
    queued: 'bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300',
    draft: 'bg-gray-100 text-gray-700 dark:bg-night-600 dark:text-night-ink',
    issued: 'bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300',
    overdue: 'bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300',
    failed: 'bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300',
    absent: 'bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300',
    suspended: 'bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300',
    inactive: 'bg-gray-100 text-gray-700 dark:bg-night-600 dark:text-night-ink',
    expired: 'bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300',
    archived: 'bg-gray-100 text-gray-700 dark:bg-night-600 dark:text-night-ink',
    excused: 'bg-purple-100 text-purple-800 dark:bg-purple-500/15 dark:text-purple-300',
    not_marked: 'bg-gray-100 text-gray-700 dark:bg-night-600 dark:text-night-ink',
    cancelled: 'bg-gray-100 text-gray-700 dark:bg-night-600 dark:text-night-ink',
    reversed: 'bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300',
    adjusted: 'bg-teal-100 text-teal-800 dark:bg-teal-500/15 dark:text-teal-300',
};

export default function StatusBadge({ status, label }: { status?: string | null; label?: string }) {
    const value = status ?? 'unknown';

    return (
        <span
            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${colors[value] ?? 'bg-gray-100 text-gray-700 dark:bg-night-600 dark:text-night-ink'}`}
        >
            {label ?? value.replaceAll('_', ' ')}
        </span>
    );
}
