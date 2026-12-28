import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import { PageProps } from '@/types';
import { ACCENTS, ThemeMode, useAppearance } from '@/theme';
import { Head, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';

type SettingsProps = PageProps<{
    gym: any;
    paymentMethodOptions?: string[];
}>;

const METHOD_LABELS: Record<string, string> = {
    cash: 'Cash',
    bank_transfer: 'Bank transfer',
    mobile_money: 'Mobile money (generic)',
    airtel_money: 'Airtel Money',
    tnm_mpamba: 'TNM Mpamba',
    card: 'Card',
    other: 'Other',
};

export default function SettingsIndex({ gym, paymentMethodOptions = [] }: SettingsProps) {
    const { mode, accent, setMode, setAccent } = useAppearance();

    const form = useForm({
        name: gym?.name ?? '',
        owner_name: gym?.owner_name ?? '',
        email: gym?.email ?? '',
        phone: gym?.phone ?? '',
        whatsapp_number: gym?.whatsapp_number ?? '',
        address: gym?.address ?? '',
        city: gym?.city ?? '',
        country: gym?.country ?? 'Malawi',
        latitude: gym?.latitude ?? '',
        longitude: gym?.longitude ?? '',
        timezone: gym?.timezone ?? 'Africa/Blantyre',
        currency: gym?.currency ?? 'MWK',
        invoice_prefix: gym?.invoice_prefix ?? 'INV',
        receipt_prefix: gym?.receipt_prefix ?? 'RCP',
        member_prefix: gym?.member_prefix ?? 'THZ',
        billing_cutoff_day: gym?.billing_cutoff_day ?? 1,
        invoice_due_days: gym?.invoice_due_days ?? 0,
        overdue_grace_days: gym?.overdue_grace_days ?? 0,
        billing_run_day: gym?.billing_run_day ?? 3,
        payment_methods:
            (gym?.settings?.payment_methods as string[] | undefined) ?? paymentMethodOptions,
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.put(route('settings.update'), { preserveScroll: true });
    };

    return (
        <AuthenticatedLayout
            header={
                <h2 className="font-headline text-headline-sm uppercase tracking-wide text-ink dark:text-night-ink">
                    Gym settings
                </h2>
            }
        >
            <Head title="Settings" />

            <div className="py-8">
                <div className="mx-auto max-w-6xl space-y-6">
                <section className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm dark:border-night-line dark:bg-night-800">
                    <div className="mb-5">
                        <h3 className="font-semibold text-gray-900 dark:text-white">
                            Appearance
                        </h3>
                        <p className="text-sm text-gray-500 dark:text-night-variant">
                            Personalize how the app looks on this device.
                        </p>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div>
                            <p className="mb-2 text-sm font-medium text-gray-700 dark:text-night-ink">
                                Theme mode
                            </p>
                            <div className="inline-flex rounded-xl border border-gray-200 p-1 dark:border-night-line">
                                {(
                                    [
                                        ['light', 'Light'],
                                        ['dark', 'Dark'],
                                        ['system', 'System'],
                                    ] as [ThemeMode, string][]
                                ).map(([value, label]) => (
                                    <button
                                        key={value}
                                        type="button"
                                        onClick={() => setMode(value)}
                                        className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
                                            mode === value
                                                ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                                                : 'text-gray-600 hover:text-gray-900 dark:text-night-variant dark:hover:text-white'
                                        }`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <p className="mb-2 text-sm font-medium text-gray-700 dark:text-night-ink">
                                Accent color
                            </p>
                            <div className="flex flex-wrap gap-2.5">
                                {(
                                    Object.entries(ACCENTS) as [
                                        keyof typeof ACCENTS,
                                        (typeof ACCENTS)[keyof typeof ACCENTS],
                                    ][]
                                ).map(([key, preset]) => (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() => setAccent(key)}
                                        title={preset.name}
                                        className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                                            accent === key
                                                ? 'ring-2 ring-offset-2 ring-[var(--accent)] dark:ring-offset-night-900'
                                                : 'hover:scale-105'
                                        }`}
                                        style={{ backgroundColor: preset.hex }}
                                    >
                                        {accent === key && (
                                            <svg
                                                viewBox="0 0 20 20"
                                                className="h-4 w-4 text-[var(--accent-ink)]"
                                                fill="currentColor"
                                            >
                                                <path
                                                    fillRule="evenodd"
                                                    d="M16.7 5.3a1 1 0 010 1.4l-8 8a1 1 0 01-1.4 0l-4-4a1 1 0 111.4-1.4L8 12.6l7.3-7.3a1 1 0 011.4 0z"
                                                    clipRule="evenodd"
                                                />
                                            </svg>
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </section>

                <form
                    onSubmit={submit}
                    className="space-y-6 rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm dark:border-night-line dark:bg-night-800"
                >
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        <div>
                            <InputLabel value="Gym name" />
                            <TextInput
                                className="mt-1 w-full"
                                value={form.data.name}
                                onChange={(e) => form.setData('name', e.target.value)}
                            />
                            <InputError message={form.errors.name} />
                        </div>
                        <div>
                            <InputLabel value="Owner name" />
                            <TextInput
                                className="mt-1 w-full"
                                value={form.data.owner_name}
                                onChange={(e) => form.setData('owner_name', e.target.value)}
                            />
                        </div>
                        <div>
                            <InputLabel value="Email" />
                            <TextInput
                                className="mt-1 w-full"
                                type="email"
                                value={form.data.email}
                                onChange={(e) => form.setData('email', e.target.value)}
                            />
                            <InputError message={form.errors.email} />
                        </div>
                        <div>
                            <InputLabel value="Phone" />
                            <TextInput
                                className="mt-1 w-full"
                                value={form.data.phone}
                                onChange={(e) => form.setData('phone', e.target.value)}
                            />
                        </div>
                        <div>
                            <InputLabel value="WhatsApp number" />
                            <TextInput
                                className="mt-1 w-full"
                                value={form.data.whatsapp_number}
                                onChange={(e) => form.setData('whatsapp_number', e.target.value)}
                            />
                        </div>
                        <div>
                            <InputLabel value="Timezone" />
                            <TextInput
                                className="mt-1 w-full"
                                value={form.data.timezone}
                                onChange={(e) => form.setData('timezone', e.target.value)}
                            />
                        </div>
                        <div className="sm:col-span-2">
                            <InputLabel value="Address" />
                            <TextInput
                                className="mt-1 w-full"
                                value={form.data.address}
                                onChange={(e) => form.setData('address', e.target.value)}
                            />
                        </div>
                        <div>
                            <InputLabel value="City" />
                            <TextInput
                                className="mt-1 w-full"
                                value={form.data.city}
                                onChange={(e) => form.setData('city', e.target.value)}
                            />
                        </div>
                        <div>
                            <InputLabel value="Country" />
                            <TextInput
                                className="mt-1 w-full"
                                value={form.data.country}
                                onChange={(e) => form.setData('country', e.target.value)}
                            />
                        </div>
                        <div>
                            <InputLabel value="Currency" />
                            <TextInput
                                className="mt-1 w-full"
                                value={form.data.currency}
                                onChange={(e) => form.setData('currency', e.target.value)}
                            />
                        </div>
                        <div>
                            <InputLabel value="Latitude" />
                            <TextInput
                                className="mt-1 w-full"
                                type="number"
                                step="any"
                                value={form.data.latitude}
                                onChange={(e) => form.setData('latitude', e.target.value)}
                            />
                        </div>
                        <div>
                            <InputLabel value="Longitude" />
                            <TextInput
                                className="mt-1 w-full"
                                type="number"
                                step="any"
                                value={form.data.longitude}
                                onChange={(e) => form.setData('longitude', e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="grid gap-4 rounded-xl border border-gray-200/70 bg-gray-50 p-4 dark:border-night-line dark:bg-night-900 sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                            <InputLabel value="Invoice prefix" />
                            <TextInput
                                className="mt-1 w-full"
                                value={form.data.invoice_prefix}
                                onChange={(e) => form.setData('invoice_prefix', e.target.value)}
                            />
                        </div>
                        <div>
                            <InputLabel value="Receipt prefix" />
                            <TextInput
                                className="mt-1 w-full"
                                value={form.data.receipt_prefix}
                                onChange={(e) => form.setData('receipt_prefix', e.target.value)}
                            />
                        </div>
                        <div>
                            <InputLabel value="Member prefix" />
                            <TextInput
                                className="mt-1 w-full"
                                value={form.data.member_prefix}
                                onChange={(e) => form.setData('member_prefix', e.target.value)}
                            />
                        </div>
                        <div>
                            <InputLabel value="Billing cutoff day" />
                            <TextInput
                                className="mt-1 w-full"
                                type="number"
                                min="1"
                                max="28"
                                value={form.data.billing_cutoff_day}
                                onChange={(e) => form.setData('billing_cutoff_day', Number(e.target.value))}
                            />
                            <InputError message={form.errors.billing_cutoff_day} />
                        </div>
                        <div>
                            <InputLabel value="Invoice due (days after issue)" />
                            <TextInput
                                className="mt-1 w-full"
                                type="number"
                                min="0"
                                max="365"
                                value={form.data.invoice_due_days}
                                onChange={(e) => form.setData('invoice_due_days', Number(e.target.value))}
                            />
                            <p className="mt-1 text-xs text-gray-500">0 = due on the billing period end date.</p>
                            <InputError message={form.errors.invoice_due_days} />
                        </div>
                        <div>
                            <InputLabel value="Overdue grace (days)" />
                            <TextInput
                                className="mt-1 w-full"
                                type="number"
                                min="0"
                                max="90"
                                value={form.data.overdue_grace_days}
                                onChange={(e) => form.setData('overdue_grace_days', Number(e.target.value))}
                            />
                            <p className="mt-1 text-xs text-gray-500">Days after the due date before an invoice is marked overdue.</p>
                            <InputError message={form.errors.overdue_grace_days} />
                        </div>
                        <div>
                            <InputLabel value="Weekly billing run day" />
                            <select
                                className="mt-1 w-full rounded-md border-gray-300 text-sm"
                                value={form.data.billing_run_day}
                                onChange={(e) => form.setData('billing_run_day', Number(e.target.value))}
                            >
                                <option value={0}>Sunday</option>
                                <option value={1}>Monday</option>
                                <option value={2}>Tuesday</option>
                                <option value={3}>Wednesday</option>
                                <option value={4}>Thursday</option>
                                <option value={5}>Friday</option>
                                <option value={6}>Saturday</option>
                            </select>
                            <p className="mt-1 text-xs text-gray-500">Members with unpaid invoices get a WhatsApp reminder and an in-app notification.</p>
                            <InputError message={form.errors.billing_run_day} />
                        </div>
                        <div className="sm:col-span-2">
                            <InputLabel value="Accepted payment methods" />
                            <div className="mt-2 flex flex-wrap gap-3">
                                {paymentMethodOptions.map((method) => (
                                    <label
                                        key={method}
                                        className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm dark:border-night-line"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={form.data.payment_methods.includes(method)}
                                            onChange={(e) =>
                                                form.setData(
                                                    'payment_methods',
                                                    e.target.checked
                                                        ? [...form.data.payment_methods, method]
                                                        : form.data.payment_methods.filter((m) => m !== method),
                                                )
                                            }
                                        />
                                        {METHOD_LABELS[method] ?? method.replaceAll('_', ' ')}
                                    </label>
                                ))}
                            </div>
                            <p className="mt-1 text-xs text-gray-500">
                                Shown on the record-payment form. Keep at least one enabled.
                            </p>
                            <InputError message={form.errors.payment_methods} />
                        </div>
                    </div>

                    <div className="flex justify-end">
                        <PrimaryButton disabled={form.processing}>Save settings</PrimaryButton>
                    </div>
                </form>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
