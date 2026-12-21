import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import StatusBadge from '@/Components/StatusBadge';
import TextInput from '@/Components/TextInput';
import { PageProps } from '@/types';
import { Head, useForm } from '@inertiajs/react';
import { FormEvent, useState } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
type StaffProps = PageProps<{
    staff: any[];
}>;

const roles = ['admin', 'owner', 'manager', 'reception', 'cashier', 'trainer', 'auditor'];
const statuses = ['active', 'suspended', 'inactive'];

function StaffForm({ staff, onDone }: { staff?: any; onDone?: () => void }) {
    const form = useForm({
        name: staff?.name ?? '',
        email: staff?.email ?? '',
        phone: staff?.phone ?? '',
        role: staff?.role ?? 'reception',
        status: staff?.status ?? 'active',
        password: '',
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (staff) {
            form.put(route('staff.update', staff.id), {
                preserveScroll: true,
                onSuccess: onDone,
            });
        } else {
            form.post(route('staff.store'), {
                preserveScroll: true,
                onSuccess: () => form.reset(),
            });
        }
    };

    return (
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
                <InputLabel value="Name" />
                <TextInput
                    className="mt-1 w-full"
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                />
                <InputError message={form.errors.name} />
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
                <InputLabel value="Role" />
                <select
                    className="mt-1 w-full rounded-md border-gray-300 text-sm"
                    value={form.data.role}
                    onChange={(e) => form.setData('role', e.target.value)}
                >
                    {roles.map((role) => (
                        <option key={role} value={role}>
                            {role}
                        </option>
                    ))}
                </select>
                <InputError message={form.errors.role} />
            </div>
            <div>
                <InputLabel value="Status" />
                <select
                    className="mt-1 w-full rounded-md border-gray-300 text-sm"
                    value={form.data.status}
                    onChange={(e) => form.setData('status', e.target.value)}
                >
                    {statuses.map((status) => (
                        <option key={status} value={status}>
                            {status}
                        </option>
                    ))}
                </select>
            </div>
            <div>
                <InputLabel value={staff ? 'New password (optional)' : 'Password'} />
                <TextInput
                    className="mt-1 w-full"
                    type="password"
                    value={form.data.password}
                    onChange={(e) => form.setData('password', e.target.value)}
                />
                <InputError message={form.errors.password} />
            </div>
            <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
                <PrimaryButton disabled={form.processing}>
                    {staff ? 'Save staff member' : 'Create staff account'}
                </PrimaryButton>
                {onDone && (
                    <button
                        type="button"
                        onClick={onDone}
                        className="rounded-md px-4 py-2 text-sm text-gray-600 hover:bg-gray-100"
                    >
                        Cancel
                    </button>
                )}
            </div>
        </form>
    );
}

function StaffCard({ member }: { member: any }) {
    const [editing, setEditing] = useState(false);

    return (
        <div className="rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200">
            {editing ? (
                <StaffForm staff={member} onDone={() => setEditing(false)} />
            ) : (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <div className="flex items-center gap-3">
                            <h3 className="font-semibold text-gray-900">{member.name}</h3>
                            <StatusBadge status={member.status} />
                        </div>
                        <p className="mt-1 text-sm text-gray-600">
                            {member.email} · {member.phone ?? 'No phone'}
                        </p>
                        <p className="text-xs text-gray-500">
                            Role: {member.role} · Last login:{' '}
                            {member.last_login_at
                                ? new Date(member.last_login_at).toLocaleString()
                                : 'Never'}
                        </p>
                    </div>
                    <button
                        onClick={() => setEditing(true)}
                        className="rounded-md bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200"
                    >
                        Edit
                    </button>
                </div>
            )}
        </div>
    );
}

export default function StaffIndex({ staff }: StaffProps) {
    return (
        <AuthenticatedLayout
            header={
                <h2 className="text-xl font-semibold leading-tight text-gray-800">
                    Staff & roles
                </h2>
            }
        >
            <Head title="Staff" />

            <div className="py-8">
                <div className="mx-auto max-w-7xl space-y-5 px-4 sm:px-6 lg:px-8">
                    <div className="rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200">
                        <h3 className="mb-4 font-semibold text-gray-900">New staff account</h3>
                        <StaffForm />
                    </div>
                    <div className="space-y-3">
                        {staff.map((member) => (
                            <StaffCard key={member.id} member={member} />
                        ))}
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
