import Checkbox from '@/Components/Checkbox';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import GuestLayout from '@/Layouts/GuestLayout';
import { PageProps } from '@/types';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { FormEventHandler } from 'react';

export default function Login({
    status,
    canResetPassword,
}: {
    status?: string;
    canResetPassword: boolean;
}) {
    const gym = usePage().props.gym as PageProps['gym'];
    const gymName = gym?.name || 'your gym';

    const { data, setData, post, processing, errors, reset } = useForm({
        email: '',
        password: '',
        remember: false as boolean,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();

        post(route('login'), {
            onFinish: () => reset('password'),
        });
    };

    return (
        <GuestLayout>
            <Head title="Log in" />

            <div className="mb-8">
                <h2 className="text-2xl font-bold tracking-tight text-zinc-900">
                    Welcome back
                </h2>
                <p className="mt-1 text-sm text-zinc-500">
                    Sign in to your {gymName} account to continue.
                </p>
            </div>

            {status && (
                <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
                    {status}
                </div>
            )}

            <form onSubmit={submit} className="space-y-5">
                <div>
                    <InputLabel htmlFor="email" value="Email address" />

                    <TextInput
                        id="email"
                        type="email"
                        name="email"
                        value={data.email}
                        className="mt-1.5 block w-full rounded-lg border-zinc-300 px-3.5 py-2.5 text-sm shadow-sm focus:border-lime-500 focus:ring-lime-500"
                        autoComplete="username"
                        placeholder="you@example.com"
                        isFocused={true}
                        onChange={(e) => setData('email', e.target.value)}
                    />

                    <InputError message={errors.email} className="mt-2" />
                </div>

                <div>
                    <div className="flex items-center justify-between">
                        <InputLabel htmlFor="password" value="Password" />
                        {canResetPassword && (
                            <Link
                                href={route('password.request')}
                                className="text-xs font-medium text-lime-700 hover:text-lime-600 hover:underline"
                            >
                                Forgot password?
                            </Link>
                        )}
                    </div>

                    <TextInput
                        id="password"
                        type="password"
                        name="password"
                        value={data.password}
                        className="mt-1.5 block w-full rounded-lg border-zinc-300 px-3.5 py-2.5 text-sm shadow-sm focus:border-lime-500 focus:ring-lime-500"
                        autoComplete="current-password"
                        placeholder="••••••••"
                        onChange={(e) => setData('password', e.target.value)}
                    />

                    <InputError message={errors.password} className="mt-2" />
                </div>

                <div className="block">
                    <label className="flex items-center">
                        <Checkbox
                            name="remember"
                            checked={data.remember}
                            onChange={(e) =>
                                setData(
                                    'remember',
                                    (e.target.checked || false) as false,
                                )
                            }
                        />
                        <span className="ms-2 text-sm text-zinc-600">
                            Keep me signed in
                        </span>
                    </label>
                </div>

                <PrimaryButton
                    className="w-full justify-center rounded-lg bg-zinc-900 px-4 py-3 text-sm font-semibold normal-case tracking-normal text-white transition hover:bg-zinc-800 focus:ring-lime-500 disabled:opacity-50"
                    disabled={processing}
                >
                    {processing ? 'Signing in…' : 'Sign in'}
                </PrimaryButton>
            </form>

            <p className="mt-8 text-center text-xs text-zinc-400">
                Authorized staff and members only. Contact the front desk if
                you need access.
            </p>
        </GuestLayout>
    );
}
