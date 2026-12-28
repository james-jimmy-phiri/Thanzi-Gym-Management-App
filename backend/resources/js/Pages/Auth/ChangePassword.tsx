import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import GuestLayout from '@/Layouts/GuestLayout';
import { PageProps } from '@/types';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Eye, EyeOff, KeyRound, Lock, LogOut } from 'lucide-react';
import { FormEventHandler, useState } from 'react';

export default function ChangePassword({
    email,
    name,
    mustChange = true,
}: {
    email: string;
    name: string;
    mustChange?: boolean;
}) {
    const gym = usePage().props.gym as PageProps['gym'];
    const gymName = gym?.name || 'Aerobics & Fitness Center';
    const [showPasswords, setShowPasswords] = useState(false);

    const { data, setData, put, processing, errors, reset } = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        put(route('password.change.store'), {
            onFinish: () => reset('current_password', 'password', 'password_confirmation'),
        });
    };

    const logout = () => {
        router.post(route('logout'));
    };

    return (
        <GuestLayout>
            <Head title="Change password" />

            <div className="mb-6">
                <span className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/10 text-brand">
                    <KeyRound className="h-6 w-6" />
                </span>
                <h1 className="font-headline text-2xl font-bold tracking-tight text-ink">
                    Change your password
                </h1>
                <p className="mt-1 text-sm text-ink-variant">
                    {mustChange
                        ? `Welcome, ${name}. Update your temporary password to access your ${gymName} dashboard.`
                        : `Update the password for your ${gymName} account.`}
                </p>
            </div>

            <form onSubmit={submit} className="space-y-4">
                <div>
                    <InputLabel htmlFor="account_email" value="Account email" />
                    <div className="relative mt-1">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
                        <input
                            id="account_email"
                            type="email"
                            value={email}
                            readOnly
                            disabled
                            className="block w-full rounded-lg border border-line bg-surface-low py-2 pl-9 pr-3 text-sm text-ink-variant"
                        />
                    </div>
                </div>

                <div>
                    <InputLabel htmlFor="current_password" value="Current password" />
                    <div className="relative mt-1">
                        <TextInput
                            id="current_password"
                            type={showPasswords ? 'text' : 'password'}
                            name="current_password"
                            value={data.current_password}
                            className="block w-full pr-10"
                            autoComplete="current-password"
                            placeholder="Enter your temporary/current password"
                            isFocused={true}
                            onChange={(e) => setData('current_password', e.target.value)}
                            required
                        />
                        <button
                            type="button"
                            onClick={() => setShowPasswords((prev) => !prev)}
                            aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-variant hover:text-ink"
                        >
                            {showPasswords ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                    </div>
                    <InputError message={errors.current_password} className="mt-1" />
                </div>

                <div>
                    <InputLabel htmlFor="password" value="New password" />
                    <TextInput
                        id="password"
                        type={showPasswords ? 'text' : 'password'}
                        name="password"
                        value={data.password}
                        className="mt-1 block w-full"
                        autoComplete="new-password"
                        placeholder="Minimum 8 characters"
                        onChange={(e) => setData('password', e.target.value)}
                        required
                    />
                    <InputError message={errors.password} className="mt-1" />
                </div>

                <div>
                    <InputLabel htmlFor="password_confirmation" value="Confirm password" />
                    <TextInput
                        id="password_confirmation"
                        type={showPasswords ? 'text' : 'password'}
                        name="password_confirmation"
                        value={data.password_confirmation}
                        className="mt-1 block w-full"
                        autoComplete="new-password"
                        placeholder="Re-enter new password"
                        onChange={(e) => setData('password_confirmation', e.target.value)}
                        required
                    />
                    <InputError message={errors.password_confirmation} className="mt-1" />
                </div>

                <div className="pt-2">
                    <PrimaryButton className="w-full justify-center" disabled={processing}>
                        {processing ? 'Updating password…' : 'Update password & continue'}
                    </PrimaryButton>
                </div>
            </form>

            <div className="mt-6 border-t border-line pt-4 text-center">
                <button
                    type="button"
                    onClick={logout}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-variant hover:text-ink"
                >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out and use a different account
                </button>
            </div>
        </GuestLayout>
    );
}
