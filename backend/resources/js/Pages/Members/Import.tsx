import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import InputError from '@/Components/InputError';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import { PageProps } from '@/types';
import { Head, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';

type ImportProps = PageProps<{
    plans: { id: number; name: string; frequency: string }[];
    columns: string[];
    statuses: string[];
    result?: {
        created: number;
        failed: number;
        errors: { row: number; errors: string[] }[];
    } | null;
}>;

export default function MemberImport({ plans, columns, statuses, result }: ImportProps) {
    const form = useForm({ file: null as File | null });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post(route('members.import.store'), { forceFormData: true });
    };

    return (
        <AuthenticatedLayout
            header={
                <h2 className="font-headline text-headline-sm uppercase tracking-wide text-ink dark:text-night-ink">
                    Import clients
                </h2>
            }
        >
            <Head title="Import clients" />

            <div className="py-8">
                <div className="mx-auto max-w-4xl space-y-6 px-4 sm:px-6 lg:px-8">
                    <section className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-200 dark:bg-night-800 dark:ring-night-line">
                        <h3 className="font-semibold text-gray-900 dark:text-white">How it works</h3>
                        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-gray-600 dark:text-night-variant">
                            <li>
                                <a
                                    href={route('members.import.template')}
                                    className="inline-flex items-center gap-1 text-brand hover:underline dark:text-night-primary"
                                >
                                    <Download className="h-4 w-4" /> Download the CSV template
                                </a>{' '}
                                and fill it in (Excel/Google Sheets → “Save as CSV”).
                            </li>
                            <li>Only <strong>first_name</strong>, <strong>last_name</strong> and <strong>phone</strong> are required.</li>
                            <li>
                                Use a <strong>plan_name</strong> exactly as listed:{' '}
                                {plans.map((p) => p.name).join(', ') || '—'} to attach a membership.
                            </li>
                            <li>
                                Each imported client gets a unique member ID, QR + barcode identifiers and a
                                member portal account. Duplicates (phone/email/name in file or database) are
                                reported per row — valid rows still import.
                            </li>
                        </ol>
                    </section>

                    <form
                        onSubmit={submit}
                        className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-200 dark:bg-night-800 dark:ring-night-line"
                    >
                        <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-night-ink">
                            CSV file (max 2 MB)
                        </label>
                        <div className="flex flex-wrap items-center gap-3">
                            <input
                                type="file"
                                accept=".csv,.txt"
                                onChange={(e) => form.setData('file', e.target.files?.[0] ?? null)}
                                className="text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-4 file:py-2 file:text-sm file:font-medium dark:text-night-variant dark:file:bg-night-700"
                            />
                            <PrimaryButton disabled={form.processing || !form.data.file}>
                                <Upload className="h-4 w-4" />
                                {form.processing ? 'Importing…' : 'Import'}
                            </PrimaryButton>
                        </div>
                        <InputError message={form.errors.file} />
                    </form>

                    {result && (
                        <section className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-200 dark:bg-night-800 dark:ring-night-line">
                            <div className="mb-3 flex items-center gap-3">
                                <FileSpreadsheet className="h-5 w-5 text-brand dark:text-night-primary" />
                                <h3 className="font-semibold text-gray-900 dark:text-white">Import result</h3>
                                <span className="rounded-full bg-emerald-50 px-3 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                                    {result.created} created
                                </span>
                                {result.failed > 0 && (
                                    <span className="rounded-full bg-red-50 px-3 py-0.5 text-xs font-semibold text-red-700 dark:bg-red-500/10 dark:text-red-400">
                                        {result.failed} failed
                                    </span>
                                )}
                            </div>
                            {result.errors.length === 0 ? (
                                <p className="text-sm text-gray-500 dark:text-night-variant">
                                    All rows imported successfully.
                                </p>
                            ) : (
                                <div className="max-h-96 overflow-auto rounded-lg border border-gray-200 dark:border-night-line">
                                    <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-night-line">
                                        <thead className="bg-gray-50 dark:bg-night-900">
                                            <tr>
                                                <th className="px-3 py-2 text-left">Row</th>
                                                <th className="px-3 py-2 text-left">Errors</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100 bg-white dark:divide-night-line dark:bg-night-800">
                                            {result.errors.map((err) => (
                                                <tr key={err.row}>
                                                    <td className="px-3 py-2 font-mono text-xs">{err.row}</td>
                                                    <td className="px-3 py-2 text-red-600 dark:text-red-400">
                                                        {err.errors.join(' · ')}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    )}

                    <section className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-200 dark:bg-night-800 dark:ring-night-line">
                        <h3 className="mb-2 font-semibold text-gray-900 dark:text-white">Column reference</h3>
                        <div className="flex flex-wrap gap-2">
                            {columns.map((col) => {
                                const required = ['first_name', 'last_name', 'phone'].includes(col);
                                const optional = ['plan_name', 'membership_starts_on', 'membership_ends_on', 'auto_bill', 'auto_bill_days'].includes(col);
                                return (
                                    <code
                                        key={col}
                                        className={`rounded px-2 py-1 text-xs ${
                                            required
                                                ? 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400'
                                                : optional
                                                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400'
                                                  : 'bg-gray-100 text-gray-600 dark:bg-night-700 dark:text-night-variant'
                                        }`}
                                        title={required ? 'Required' : optional ? 'Optional (membership)' : 'Optional'}
                                    >
                                        {col}
                                        {required ? ' *' : ''}
                                    </code>
                                );
                            })}
                        </div>
                        <p className="mt-2 text-xs text-gray-400 dark:text-night-variant">
                            * required · blue = membership fields · Statuses: {statuses.join(', ')} · auto_bill: yes/no
                        </p>
                    </section>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
