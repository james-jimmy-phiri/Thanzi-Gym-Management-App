import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import GuestLayout from '@/Layouts/GuestLayout';
import { Head, useForm } from '@inertiajs/react';
import { Eye, EyeOff, Lock, MailCheck } from 'lucide-react';
import { FormEventHandler, useState } from 'react';

export default function Invite({
    token,
    email,
    gymName,
}: {
    token: string;
    email: string;
    gymName?: string;
}) {
    const [showPassword, setShowPassword] = useState(false);
    const { data, setData, post, processing, errors } = useForm({
        password: '',
        password_confirmation: '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('invite.update', token));
    };

    return (
        <GuestLayout>
            <Head title="Accept invitation" />

            {/* 2-step progress indicator */}
            <div className="mb-5 flex items-center gap-2 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-2.5 py-1 text-brand">
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-brand text-[10px] text-white">
                        1
                    </span>
                    Set password
                </span>
                <span className="h-px flex-1 bg-line" />
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-low px-2.5 py-1 text-ink-variant">
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-line text-[10px] text-ink-variant">
                        2
                    </span>
                    Profile
                </span>
            </div>

            <div className="mb-6">
                <span className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/10 text-brand">
                    <MailCheck className="h-6 w-6" />
                </span>
                <h1 className="font-headline text-2xl font-bold tracking-tight text-ink">
                    Welcome to {gymName ?? 'Aerobics & Fitness Center'}
                </h1>
                <p className="mt-1 text-sm text-ink-variant">
                    Create a password for your invited account to continue.
                </p>
            </div>

            <form onSubmit={submit} className="space-y-4">
                <div>
                    <InputLabel htmlFor="invite_email" value="Invited email" />
                    <div className="relative mt-1">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
                        <input
                            id="invite_email"
                            type="email"
                            value={email}
                            readOnly
                            disabled
                            className="block w-full rounded-lg border border-line bg-surface-low py-2 pl-9 pr-3 text-sm text-ink-variant"
                        />
                    </div>
                </div>

                <div>
                    <InputLabel htmlFor="password" value="New password" />
                    <div className="relative mt-1">
                        <TextInput
                            id="password"
                            type={showPassword ? 'text' : 'password'}
                            name="password"
                            value={data.password}
                            className="block w-full pr-10"
                            autoComplete="new-password"
                            isFocused={true}
                            onChange={(e) => setData('password', e.target.value)}
                            required
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-variant hover:text-ink"
                        >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                    </div>
                    <p className="mt-1 text-xs text-ink-variant">Minimum 8 characters.</p>
                    <InputError message={errors.password} className="mt-1" />
                </div>

                <div>
                    <InputLabel htmlFor="password_confirmation" value="Confirm password" />
                    <TextInput
                        id="password_confirmation"
                        type={showPassword ? 'text' : 'password'}
                        name="password_confirmation"
                        value={data.password_confirmation}
                        className="mt-1 block w-full"
                        autoComplete="new-password"
                        onChange={(e) => setData('password_confirmation', e.target.value)}
                        required
                    />
                    <InputError message={errors.password_confirmation} className="mt-1" />
                </div>

                <div className="pt-2">
                    <PrimaryButton className="w-full justify-center" disabled={processing}>
                        {processing ? 'Setting password…' : 'Continue to profile'}
                    </PrimaryButton>
                </div>
            </form>
        </GuestLayout>
    );
}
