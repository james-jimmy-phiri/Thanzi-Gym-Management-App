import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import { PageProps } from '@/types';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
type InvoiceCreateProps = PageProps<{
    preview: any;
    payload: {
        member_id: number;
        period_start: string | null;
        discount: number;
        fee: number;
        amount: number | null;
    };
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
        discount: payload.discount ? String(payload.discount) : '',
        fee: payload.fee ? String(payload.fee) : '',
        amount: payload.amount !== null && payload.amount !== undefined ? String(payload.amount) : '',
        notes: '',
    });

    const refreshPreview = () => {
        router.get(
            route('invoices.create'),
            {
                member_id: payload.member_id,
                period_start: form.data.period_start || undefined,
                discount: form.data.discount || undefined,
                fee: form.data.fee || undefined,
                amount: form.data.amount || undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const issue = (event: FormEvent) => {
        event.preventDefault();
        form.post(route('invoices.store'), { preserveScroll: true });
    };

    const fee = Number(preview.fee ?? 0);
    const discount = Number(preview.discount ?? 0);
    const subtotal = Number(preview.subtotal ?? preview.amount);
    const total = Number(preview.total ?? preview.amount);

    return (
        <AuthenticatedLayout
            header={
                <h2 className="font-headline text-headline-sm uppercase tracking-wide text-ink dark:text-night-ink">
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

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <InputLabel value="Period start (optional)" />
                            <TextInput
                                className="mt-1 w-full"
                                type="date"
                                value={form.data.period_start}
                                onChange={(e) => form.setData('period_start', e.target.value)}
                                onBlur={refreshPreview}
                            />
                            <InputError message={form.errors.period_start} className="mt-1" />
                        </div>
                        <div>
                            <InputLabel value="Amount override (pro-rata, optional)" />
                            <TextInput
                                className="mt-1 w-full"
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder={String(preview.membership?.agreed_rate ?? '')}
                                value={form.data.amount}
                                onChange={(e) => form.setData('amount', e.target.value)}
                                onBlur={refreshPreview}
                            />
                            <p className="mt-1 text-xs text-gray-500">
                                Leave blank for the agreed rate; set a lower amount for pro-rata billing.
                            </p>
                            <InputError message={form.errors.amount} className="mt-1" />
                        </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                        <div>
                            <InputLabel value="Discount" />
                            <TextInput
                                className="mt-1 w-full"
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="0.00"
                                value={form.data.discount}
                                onChange={(e) => form.setData('discount', e.target.value)}
                                onBlur={refreshPreview}
                            />
                            <InputError message={form.errors.discount} className="mt-1" />
                        </div>
                        <div>
                            <InputLabel value="Fee / surcharge" />
                            <TextInput
                                className="mt-1 w-full"
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="0.00"
                                value={form.data.fee}
                                onChange={(e) => form.setData('fee', e.target.value)}
                                onBlur={refreshPreview}
                            />
                            <InputError message={form.errors.fee} className="mt-1" />
                        </div>
                        <div>
                            <InputLabel value="Notes (optional)" />
                            <TextInput
                                className="mt-1 w-full"
                                value={form.data.notes}
                                onChange={(e) => form.setData('notes', e.target.value)}
                                placeholder="Shown on the invoice"
                            />
                            <InputError message={form.errors.notes} className="mt-1" />
                        </div>
                    </div>

                    <div className="rounded-lg border border-gray-200">
                        <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
                            <span className="text-sm text-gray-600">{preview.description}</span>
                            <span className="font-semibold">{money(preview.amount)}</span>
                        </div>
                        {fee > 0 && (
                            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2 text-sm">
                                <span className="text-gray-600">Surcharge / fee</span>
                                <span>{money(fee)}</span>
                            </div>
                        )}
                        <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2 text-sm">
                            <span className="text-gray-600">Subtotal</span>
                            <span>{money(subtotal)}</span>
                        </div>
                        {discount > 0 && (
                            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2 text-sm">
                                <span className="text-gray-600">Discount</span>
                                <span>-{money(discount)}</span>
                            </div>
                        )}
                        <div className="flex items-center justify-between px-4 py-3">
                            <span className="font-medium">Total</span>
                            <span className="text-lg font-semibold">{money(total)}</span>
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
