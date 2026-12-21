import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import { PageProps } from '@/types';
import { Head, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';

interface Plan {
    id: number;
    name: string;
    amount: number | string;
    frequency: string;
}

interface Trainer {
    id: number;
    name: string;
}

interface MemberModel {
    id: number;
    member_number?: string;
    first_name: string;
    last_name: string;
    phone: string;
    email?: string | null;
    gender?: string | null;
    date_of_birth?: string | null;
    joined_on?: string | null;
    status: string;
    emergency_name?: string | null;
    emergency_phone?: string | null;
    whatsapp_opt_in?: boolean;
    consent_given?: boolean;
    notes?: string | null;
    assigned_trainer_id?: number | null;
    current_membership?: {
        rate_plan_id?: number;
        starts_on?: string | null;
        ends_on?: string | null;
    } | null;
}

type MemberFormProps = PageProps<{
    member: MemberModel | null;
    plans: Plan[];
    trainers: Trainer[];
}>;

const statuses = ['active', 'trial', 'inactive', 'suspended', 'expired', 'archived'];
const today = new Date().toISOString().slice(0, 10);

function dateOnly(value?: string | null) {
    return value ? value.slice(0, 10) : '';
}

export default function MemberForm({ member, plans, trainers }: MemberFormProps) {
    const isEdit = Boolean(member);
    const form = useForm({
        first_name: member?.first_name ?? '',
        last_name: member?.last_name ?? '',
        phone: member?.phone ?? '',
        email: member?.email ?? '',
        gender: member?.gender ?? '',
        date_of_birth: dateOnly(member?.date_of_birth),
        joined_on: dateOnly(member?.joined_on) || today,
        status: member?.status ?? 'active',
        emergency_name: member?.emergency_name ?? '',
        emergency_phone: member?.emergency_phone ?? '',
        whatsapp_opt_in: member?.whatsapp_opt_in ?? true,
        consent_given: member?.consent_given ?? true,
        notes: member?.notes ?? '',
        assigned_trainer_id: member?.assigned_trainer_id ?? '',
        rate_plan_id: member?.current_membership?.rate_plan_id ?? '',
        membership_starts_on: dateOnly(member?.current_membership?.starts_on) || today,
        membership_ends_on: dateOnly(member?.current_membership?.ends_on),
        change_reason: '',
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (isEdit && member) {
            form.put(route('members.update', member.id), { preserveScroll: true });
        } else {
            form.post(route('members.store'), { preserveScroll: true });
        }
    };

    return (
        <AuthenticatedLayout
            header={
                <h2 className="text-xl font-semibold leading-tight text-gray-800">
                    {isEdit ? `Edit ${member?.member_number}` : 'Register client'}
                </h2>
            }
        >
            <Head title={isEdit ? 'Edit client' : 'Register client'} />

            <div className="py-8">
                <form
                    onSubmit={submit}
                    className="mx-auto max-w-5xl space-y-6 rounded-lg bg-white p-6 shadow-sm ring-1 ring-gray-200"
                >
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        <div>
                            <InputLabel value="First name" />
                            <TextInput
                                className="mt-1 w-full"
                                value={form.data.first_name}
                                onChange={(e) => form.setData('first_name', e.target.value)}
                            />
                            <InputError message={form.errors.first_name} />
                        </div>
                        <div>
                            <InputLabel value="Last name" />
                            <TextInput
                                className="mt-1 w-full"
                                value={form.data.last_name}
                                onChange={(e) => form.setData('last_name', e.target.value)}
                            />
                            <InputError message={form.errors.last_name} />
                        </div>
                        <div>
                            <InputLabel value="Phone" />
                            <TextInput
                                className="mt-1 w-full"
                                value={form.data.phone}
                                onChange={(e) => form.setData('phone', e.target.value)}
                            />
                            <InputError message={form.errors.phone} />
                        </div>
                        <div>
                            <InputLabel value="Email" />
                            <TextInput
                                className="mt-1 w-full"
                                type="email"
                                value={form.data.email ?? ''}
                                onChange={(e) => form.setData('email', e.target.value)}
                            />
                            <InputError message={form.errors.email} />
                        </div>
                        <div>
                            <InputLabel value="Gender" />
                            <select
                                className="mt-1 w-full rounded-md border-gray-300 text-sm"
                                value={form.data.gender ?? ''}
                                onChange={(e) => form.setData('gender', e.target.value)}
                            >
                                <option value="">Not specified</option>
                                <option value="female">Female</option>
                                <option value="male">Male</option>
                                <option value="other">Other</option>
                            </select>
                        </div>
                        <div>
                            <InputLabel value="Date of birth" />
                            <TextInput
                                className="mt-1 w-full"
                                type="date"
                                value={form.data.date_of_birth}
                                onChange={(e) => form.setData('date_of_birth', e.target.value)}
                            />
                        </div>
                        <div>
                            <InputLabel value="Joined on" />
                            <TextInput
                                className="mt-1 w-full"
                                type="date"
                                value={form.data.joined_on}
                                onChange={(e) => form.setData('joined_on', e.target.value)}
                            />
                            <InputError message={form.errors.joined_on} />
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
                            <InputError message={form.errors.status} />
                        </div>
                        <div>
                            <InputLabel value="Assigned trainer" />
                            <select
                                className="mt-1 w-full rounded-md border-gray-300 text-sm"
                                value={form.data.assigned_trainer_id}
                                onChange={(e) => form.setData('assigned_trainer_id', e.target.value)}
                            >
                                <option value="">Unassigned</option>
                                {trainers.map((trainer) => (
                                    <option key={trainer.id} value={trainer.id}>
                                        {trainer.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="grid gap-4 rounded-lg bg-gray-50 p-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                            <InputLabel value="Emergency contact" />
                            <TextInput
                                className="mt-1 w-full"
                                value={form.data.emergency_name ?? ''}
                                onChange={(e) => form.setData('emergency_name', e.target.value)}
                            />
                        </div>
                        <div>
                            <InputLabel value="Emergency phone" />
                            <TextInput
                                className="mt-1 w-full"
                                value={form.data.emergency_phone ?? ''}
                                onChange={(e) => form.setData('emergency_phone', e.target.value)}
                            />
                        </div>
                        <div>
                            <InputLabel value="Rate plan" />
                            <select
                                className="mt-1 w-full rounded-md border-gray-300 text-sm"
                                value={form.data.rate_plan_id}
                                onChange={(e) => form.setData('rate_plan_id', e.target.value)}
                            >
                                <option value="">No plan</option>
                                {plans.map((plan) => (
                                    <option key={plan.id} value={plan.id}>
                                        {plan.name} — {plan.amount} {plan.frequency}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <InputLabel value="Membership starts" />
                            <TextInput
                                className="mt-1 w-full"
                                type="date"
                                value={form.data.membership_starts_on}
                                onChange={(e) => form.setData('membership_starts_on', e.target.value)}
                            />
                        </div>
                        <div>
                            <InputLabel value="Membership ends" />
                            <TextInput
                                className="mt-1 w-full"
                                type="date"
                                value={form.data.membership_ends_on ?? ''}
                                onChange={(e) => form.setData('membership_ends_on', e.target.value)}
                            />
                        </div>
                        <label className="flex items-center gap-2 self-end text-sm text-gray-700">
                            <input
                                type="checkbox"
                                checked={form.data.whatsapp_opt_in}
                                onChange={(e) => form.setData('whatsapp_opt_in', e.target.checked)}
                            />
                            WhatsApp consent
                        </label>
                        <label className="flex items-center gap-2 self-end text-sm text-gray-700">
                            <input
                                type="checkbox"
                                checked={form.data.consent_given}
                                onChange={(e) => form.setData('consent_given', e.target.checked)}
                            />
                            Consent recorded
                        </label>
                        {isEdit && (
                            <div>
                                <InputLabel value="Reason for critical changes" />
                                <TextInput
                                    className="mt-1 w-full"
                                    value={form.data.change_reason}
                                    onChange={(e) => form.setData('change_reason', e.target.value)}
                                />
                            </div>
                        )}
                    </div>

                    <div>
                        <InputLabel value="Notes" />
                        <textarea
                            className="mt-1 w-full rounded-md border-gray-300 text-sm"
                            rows={4}
                            value={form.data.notes ?? ''}
                            onChange={(e) => form.setData('notes', e.target.value)}
                        />
                        <InputError message={form.errors.notes} />
                    </div>

                    <div className="flex justify-end gap-3">
                        <a
                            href={isEdit && member ? route('members.show', member.id) : route('members.index')}
                            className="rounded-md px-4 py-2 text-sm text-gray-600 hover:bg-gray-100"
                        >
                            Cancel
                        </a>
                        <PrimaryButton disabled={form.processing}>
                            {isEdit ? 'Save changes' : 'Register client'}
                        </PrimaryButton>
                    </div>
                </form>
            </div>
        </AuthenticatedLayout>
    );
}
