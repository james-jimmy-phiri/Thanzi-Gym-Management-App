import { Link } from '@inertiajs/react';

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface PaginationProps {
    links?: PaginationLink[];
}

export default function Pagination({ links = [] }: PaginationProps) {
    if (links.length <= 3) {
        return null;
    }

    return (
        <nav className="mt-4 flex flex-wrap gap-2" aria-label="Pagination">
            {links.map((link, index) => (
                <Link
                    key={index}
                    href={link.url ?? '#'}
                    preserveScroll
                    className={`rounded-md px-3 py-1.5 text-sm ${
                        link.active
                            ? 'bg-[var(--accent)] font-semibold text-[var(--accent-ink)]'
                            : 'bg-white text-gray-700 ring-1 ring-gray-300 hover:bg-gray-50 dark:bg-night-700 dark:text-night-ink dark:ring-night-line dark:hover:bg-night-600'
                    } ${!link.url ? 'pointer-events-none opacity-50' : ''}`}
                    dangerouslySetInnerHTML={{ __html: link.label }}
                />
            ))}
        </nav>
    );
}
