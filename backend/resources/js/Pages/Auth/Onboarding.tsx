import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import GuestLayout from '@/Layouts/GuestLayout';
import { Head, useForm } from '@inertiajs/react';
import { Check, Lock, UserRoundPlus } from 'lucide-react';
import { FormEventHandler } from 'react';

export default function Onboarding({
    email,
    name,
    gymName,
}: {
    email: string;
    name: string;
    gymName?: string;
}) {
    const { data, setData, post, processing, errors } = useForm({
        first_name: name.split(' ')[0] ?? '',
        last_name: name.split(' ').slice(1).join(' ') ?? '',
        phone: '',
        gender: '',
        date_of_birth: '',
        emergency_name: '',
        emergency_phone: '',
        whatsapp_opt_in: true,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('invite.complete.store'));
    };

    return (
        <GuestLayout>
            <Head title="Complete your profile" />

            {/* 2-step progress indicator */}
            <div className="mb-5 flex items-center gap-2 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-white">
                        <Check className="h-2.5 w-2.5" />
                    </span>
                    Password set
                </span>
                <span className="h-px flex-1 bg-brand/30" />
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-2.5 py-1 text-brand">
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-brand text-[10px] text-white">
                        2
                    </span>
                    Profile
                </span>
            </div>

            <div className="mb-6">
                <span className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/10 text-brand">
                    <UserRoundPlus className="h-6 w-6" />
                </span>
                <h1 className="font-headline text-2xl font-bold tracking-tight text-ink">
                    Complete your profile
                </h1>
                <p className="mt-1 text-sm text-ink-variant">
                    Finish setting up your {gymName ?? 'Aerobics & Fitness Center'} member pass to enter your dashboard.
                </p>
            </div>

            <form onSubmit={submit} className="space-y-4">
                <div>
                    <InputLabel htmlFor="onboard_email" value="Account email" />
                    <div className="relative mt-1">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
                        <input
                            id="onboard_email"
                            type="email"
                            value={email}
                            readOnly
                            disabled
                            className="block w-full rounded-lg border border-line bg-surface-low py-2 pl-9 pr-3 text-sm text-ink-variant"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                        <InputLabel htmlFor="first_name" value="First name" />
                        <TextInput
                            id="first_name"
                            value={data.first_name}
                            className="mt-1 block w-full"
                            onChange={(e) => setData('first_name', e.target.value)}
                            required
                        />
                        <InputError message={errors.first_name} className="mt-1" />
                    </div>
                    <div>
                        <InputLabel htmlFor="last_name" value="Last name" />
                        <TextInput
                            id="last_name"
                            value={data.last_name}
                            className="mt-1 block w-full"
                            onChange={(e) => setData('last_name', e.target.value)}
                            required
                        />
                        <InputError message={errors.last_name} className="mt-1" />
                    </div>
                </div>

                <div>
                    <InputLabel htmlFor="phone" value="Phone number (WhatsApp)" />
                    <TextInput
                        id="phone"
                        value={data.phone}
                        placeholder="+265..."
                        className="mt-1 block w-full"
                        onChange={(e) => setData('phone', e.target.value)}
                        required
                    />
                    <InputError message={errors.phone} className="mt-1" />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                        <InputLabel htmlFor="gender" value="Gender (optional)" />
                        <select
                            id="gender"
                            value={data.gender}
                            onChange={(e) => setData('gender', e.target.value)}
                            className="mt-1 block h-10 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                        >
                            <option value="">Select…</option>
                            <option value="male">Male</option>
                            <option value="female">Female</option>
                            <option value="other">Other</option>
                        </select>
                        <InputError message={errors.gender} className="mt-1" />
                    </div>
                    <div>
                        <InputLabel htmlFor="date_of_birth" value="Date of birth (optional)" />
                        <TextInput
                            id="date_of_birth"
                            type="date"
                            value={data.date_of_birth}
                            className="mt-1 block w-full"
                            onChange={(e) => setData('date_of_birth', e.target.value)}
                        />
                        <InputError message={errors.date_of_birth} className="mt-1" />
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                        <InputLabel htmlFor="emergency_name" value="Emergency contact" />
                        <TextInput
                            id="emergency_name"
                            value={data.emergency_name}
                            className="mt-1 block w-full"
                            onChange={(e) => setData('emergency_name', e.target.value)}
                        />
                        <InputError message={errors.emergency_name} className="mt-1" />
                    </div>
                    <div>
                        <InputLabel htmlFor="emergency_phone" value="Emergency phone" />
                        <TextInput
                            id="emergency_phone"
                            value={data.emergency_phone}
                            className="mt-1 block w-full"
                            onChange={(e) => setData('emergency_phone', e.target.value)}
                        />
                        <InputError message={errors.emergency_phone} className="mt-1" />
                    </div>
                </div>

                <label className="flex items-center gap-2 text-sm text-ink">
                    <input
                        type="checkbox"
                        className="rounded border-line text-brand focus:ring-brand/30"
                        checked={data.whatsapp_opt_in}
                        onChange={(e) => setData('whatsapp_opt_in', e.target.checked)}
                    />
                    I agree to receive WhatsApp messages from the gym
                </label>
                <InputError message={errors.whatsapp_opt_in} className="mt-1" />

                <div className="pt-2">
                    <PrimaryButton className="w-full justify-center" disabled={processing}>
                        {processing ? 'Saving…' : 'Finish & open dashboard'}
                    </PrimaryButton>
                </div>
            </form>
        </GuestLayout>
    );
}
