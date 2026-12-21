import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import { PageProps } from '@/types';
import { Head, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';

type SettingsProps = PageProps<{
    gym: any;
}>;

export default function SettingsIndex({ gym }: SettingsProps) {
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
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.put(route('settings.update'), { preserveScroll: true });
    };

    return (
        <AuthenticatedLayout
            header={
                <h2 className="text-xl font-semibold leading-tight text-gray-800">
                    Gym settings
                </h2>
            }
        >
            <Head title="Settings" />

            <div className="py-8">
                <form
                    onSubmit={submit}
                    className="mx-auto max-w-6xl space-y-6 rounded-lg bg-white p-6 shadow-sm ring-1 ring-gray-200"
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

                    <div className="grid gap-4 rounded-lg bg-gray-50 p-4 sm:grid-cols-2 lg:grid-cols-4">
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
                    </div>

                    <div className="flex justify-end">
                        <PrimaryButton disabled={form.processing}>Save settings</PrimaryButton>
                    </div>
                </form>
            </div>
        </AuthenticatedLayout>
    );
}
