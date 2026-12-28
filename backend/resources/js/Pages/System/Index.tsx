import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import InputError from '@/Components/InputError';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import { PageProps } from '@/types';
import { Head, router, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';

interface Health {
    app_name: string;
    environment: string;
    debug: boolean;
    php_version: string;
    laravel_version: string;
    db_driver: string;
    db_connected: boolean;
    db_error: string | null;
    db_size: number | null;
    storage_used: number | null;
    queue_connection: string;
    failed_jobs: number;
    pending_jobs: number;
    session_driver: string;
    cache_store: string;
}

interface Backup {
    file: string;
    size: number;
    size_label: string;
    created_at: string;
}

type SystemProps = PageProps<{
    health: Health;
    counts: Record<string, number>;
    backups: Backup[];
    mysqldump_available: boolean;
}>;

function bytes(bytes?: number | null): string {
    if (bytes === null || bytes === undefined) return '—';
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let i = 0;
    while (size >= 1024 && i < units.length - 1) {
        size /= 1024;
        i++;
    }
    return `${size.toFixed(1)} ${units[i]}`;
}

export default function SystemIndex({ health, counts, backups, mysqldump_available }: SystemProps) {
    const backupForm = useForm({ confirm: false });
    const restoreForm = useForm({
        backup_file: '',
        sql_file: null as File | null,
        confirm: false,
    });

    const runBackup = (event: FormEvent) => {
        event.preventDefault();
        backupForm.post(route('system.backups.store'), { preserveScroll: true });
    };

    const runRestore = (event: FormEvent) => {
        event.preventDefault();
        restoreForm.post(route('system.backups.restore'), {
            forceFormData: true,
            preserveScroll: true,
        });
    };

    const deleteBackup = (file: string) => {
        if (confirm(`Delete backup ${file}?`)) {
            router.delete(route('system.backups.destroy', file), { preserveScroll: true });
        }
    };

    const row = (label: string, value: React.ReactNode) => (
        <div className="flex items-center justify-between border-b border-gray-100 py-2 last:border-0 dark:border-night-line">
            <span className="text-sm text-gray-500 dark:text-night-variant">{label}</span>
            <span className="text-sm font-medium text-gray-900 dark:text-night-ink">{value}</span>
        </div>
    );

    return (
        <AuthenticatedLayout
            header={
                <h2 className="font-headline text-headline-sm uppercase tracking-wide text-ink dark:text-night-ink">
                    System health &amp; backups
                </h2>
            }
        >
            <Head title="System" />

            <div className="py-8">
                <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6 lg:px-8">
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {Object.entries(counts).map(([key, value]) => (
                            <div
                                key={key}
                                className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-200 dark:bg-night-800 dark:ring-night-line"
                            >
                                <p className="text-xs uppercase tracking-wide text-gray-400 dark:text-night-variant">
                                    {key.replace(/_/g, ' ')}
                                </p>
                                <p className="mt-1 text-2xl font-semibold text-gray-900 dark:text-white">
                                    {value}
                                </p>
                            </div>
                        ))}
                    </div>

                    <section className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-200 dark:bg-night-800 dark:ring-night-line">
                        <h3 className="mb-3 font-semibold text-gray-900 dark:text-white">Environment</h3>
                        {row('Application', `${health.app_name} (${health.environment})`)}
                        {row('PHP', health.php_version)}
                        {row('Laravel', health.laravel_version)}
                        {row('Database', (
                            <span className={health.db_connected ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}>
                                {health.db_driver.toUpperCase()} — {health.db_connected ? 'connected' : 'FAILED'}
                            </span>
                        ))}
                        {!health.db_connected && health.db_error && (
                            <p className="mt-1 text-xs text-red-500">{health.db_error}</p>
                        )}
                        {row('Database size', bytes(health.db_size))}
                        {row('Storage used', bytes(health.storage_used))}
                        {row('Queue', `${health.queue_connection} · ${health.pending_jobs} pending · ${health.failed_jobs} failed`)}
                        {row('Session / cache', `${health.session_driver} / ${health.cache_store}`)}
                    </section>

                    <section className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-200 dark:bg-night-800 dark:ring-night-line">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 className="font-semibold text-gray-900 dark:text-white">Database backups</h3>
                                <p className="text-sm text-gray-500 dark:text-night-variant">
                                    Full MySQL dumps stored in <code>storage/app/backups</code>.
                                    {!mysqldump_available && (
                                        <span className="ml-2 text-amber-600 dark:text-amber-400">
                                            mysqldump binary not found — set MYSQLDUMP_PATH / MYSQL_PATH in .env.
                                        </span>
                                    )}
                                </p>
                            </div>
                            <form onSubmit={runBackup} className="flex items-center gap-2">
                                <label className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-night-variant">
                                    <input
                                        type="checkbox"
                                        checked={backupForm.data.confirm}
                                        onChange={(e) => backupForm.setData('confirm', e.target.checked)}
                                    />
                                    I understand this exports the whole database
                                </label>
                                <PrimaryButton disabled={backupForm.processing || !backupForm.data.confirm}>
                                    {backupForm.processing ? 'Backing up…' : 'Create backup now'}
                                </PrimaryButton>
                            </form>
                        </div>
                        <InputError message={backupForm.errors.confirm} />

                        {backups.length === 0 ? (
                            <p className="text-sm text-gray-400 dark:text-night-variant">No backups yet.</p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-night-line">
                                    <thead>
                                        <tr className="text-left text-xs uppercase tracking-wide text-gray-400">
                                            <th className="py-2 pr-4">File</th>
                                            <th className="py-2 pr-4">Size</th>
                                            <th className="py-2 pr-4">Created</th>
                                            <th className="py-2 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 dark:divide-night-line">
                                        {backups.map((backup) => (
                                            <tr key={backup.file}>
                                                <td className="py-2.5 pr-4 font-mono text-xs text-gray-700 dark:text-night-ink">
                                                    {backup.file}
                                                </td>
                                                <td className="py-2.5 pr-4 text-gray-600 dark:text-night-variant">
                                                    {backup.size_label}
                                                </td>
                                                <td className="py-2.5 pr-4 text-gray-600 dark:text-night-variant">
                                                    {backup.created_at}
                                                </td>
                                                <td className="py-2.5 text-right">
                                                    <a
                                                        href={route('system.backups.download', backup.file)}
                                                        className="mr-3 text-sm text-brand hover:underline dark:text-night-primary"
                                                    >
                                                        Download
                                                    </a>
                                                    <button
                                                        type="button"
                                                        onClick={() => deleteBackup(backup.file)}
                                                        className="text-sm text-red-600 hover:underline dark:text-red-400"
                                                    >
                                                        Delete
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    <section className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-200 dark:bg-night-800 dark:ring-night-line">
                        <h3 className="mb-1 font-semibold text-gray-900 dark:text-white">Restore database</h3>
                        <p className="mb-4 text-sm text-gray-500 dark:text-night-variant">
                            Restoring overwrites all current data with the dump contents. Take a fresh backup first.
                        </p>
                        <form onSubmit={runRestore} className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-night-ink">
                                    From stored backup
                                </label>
                                <select
                                    className="w-full rounded-md border-gray-300 text-sm dark:border-night-line dark:bg-night-900"
                                    value={restoreForm.data.backup_file}
                                    onChange={(e) => restoreForm.setData('backup_file', e.target.value)}
                                >
                                    <option value="">— select —</option>
                                    {backups.map((backup) => (
                                        <option key={backup.file} value={backup.file}>
                                            {backup.file} ({backup.size_label})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-night-ink">
                                    …or upload a .sql dump
                                </label>
                                <input
                                    type="file"
                                    accept=".sql,.txt"
                                    className="w-full text-sm text-gray-600 file:mr-3 file:rounded-md file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-sm dark:text-night-variant dark:file:bg-night-700"
                                    onChange={(e) =>
                                        restoreForm.setData('sql_file', e.target.files?.[0] ?? null)
                                    }
                                />
                                <InputError message={restoreForm.errors.sql_file} />
                            </div>
                            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-night-ink sm:col-span-2">
                                <input
                                    type="checkbox"
                                    checked={restoreForm.data.confirm}
                                    onChange={(e) => restoreForm.setData('confirm', e.target.checked)}
                                />
                                I understand this will overwrite the current database
                            </label>
                            <InputError message={restoreForm.errors.confirm} />
                            <div className="sm:col-span-2">
                                <SecondaryButton
                                    type="submit"
                                    disabled={
                                        restoreForm.processing ||
                                        !restoreForm.data.confirm ||
                                        (!restoreForm.data.backup_file && !restoreForm.data.sql_file)
                                    }
                                >
                                    {restoreForm.processing ? 'Restoring…' : 'Restore database'}
                                </SecondaryButton>
                            </div>
                        </form>
                    </section>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
