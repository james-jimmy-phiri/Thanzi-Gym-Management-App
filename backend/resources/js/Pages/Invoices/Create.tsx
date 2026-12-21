import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PrimaryButton from '@/Components/PrimaryButton';
import { PageProps } from '@/types';
import { Head, Link, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
type InvoiceCreateProps = PageProps<{
    preview: any;
    payload: { member_id: number; period_start: string | null };
}>;

const date = (value?: string | null) =>
    value ? new Date(value).toLocaleDateString() : '—';

export default function InvoiceCreate({ preview, payload, gym }: InvoiceCreateProps) {
    const currency = preview.currency ?? gym?.currency ?? 'MWK';
    const money = (value: string | number) =>
        `${currency} ${Number(value).toLocaleString()}`;
    const form = useForm({
        member_id: payload.member_id,
        period_start: payload.period_start ?? '',
    });

    const issue = (event: FormEvent) => {
        event.preventDefault();
        form.post(route('invoices.store'), { preserveScroll: true });
    };

    return (
        <AuthenticatedLayout
            header={
                <h2 className="text-xl font-semibold leading-tight text-gray-800">
                    Preview invoice
                </h2>
            }
        >
            <Head title="Preview invoice" />

            <div className="py-8">
                <form
                    onSubmit={issue}
                    className="mx-auto max-w-3xl space-y-6 rounded-lg bg-white p-6 shadow-sm ring-1 ring-gray-200"
                >
                    <div className="rounded-lg bg-gray-50 p-4">
                        <p className="text-sm text-gray-600">Client</p>
                        <p className="font-semibold text-gray-900">
                            {preview.member?.first_name} {preview.member?.last_name}
                        </p>
                        <p className="text-sm text-gray-500">
                            {preview.member?.member_number} · {preview.member?.phone}
                        </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="rounded-lg border border-gray-200 p-4">
                            <p className="text-xs uppercase text-gray-500">Rate plan</p>
                            <p className="font-medium">{preview.membership?.rate_plan?.name}</p>
                            <p className="text-sm text-gray-600">
                                {money(preview.membership?.agreed_rate)} /{' '}
                                {preview.membership?.frequency}
                            </p>
                        </div>
                        <div className="rounded-lg border border-gray-200 p-4">
                            <p className="text-xs uppercase text-gray-500">Billing period</p>
                            <p className="font-medium">
                                {date(preview.period_start)} – {date(preview.period_end)}
                            </p>
                            <p className="text-sm text-gray-600">Due {date(preview.due_on)}</p>
                        </div>
                    </div>

                    <div className="rounded-lg border border-gray-200">
                        <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
                            <span className="text-sm text-gray-600">{preview.description}</span>
                            <span className="font-semibold">{money(preview.amount)}</span>
                        </div>
                        <div className="flex items-center justify-between px-4 py-3">
                            <span className="font-medium">Total</span>
                            <span className="text-lg font-semibold">{money(preview.amount)}</span>
                        </div>
                    </div>

                    <div className="flex justify-between gap-3">
                        <Link
                            href={route('invoices.index')}
                            className="rounded-md px-4 py-2 text-sm text-gray-600 hover:bg-gray-100"
                        >
                            Cancel
                        </Link>
                        <PrimaryButton disabled={form.processing}>
                            Issue invoice
                        </PrimaryButton>
                    </div>
                </form>
            </div>
        </AuthenticatedLayout>
    );
}
