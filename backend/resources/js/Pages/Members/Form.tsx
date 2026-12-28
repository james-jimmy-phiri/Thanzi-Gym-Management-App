import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { AvatarUpload } from '@/Components/Avatar';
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
    validity_days?: number | null;
    category?: string | null;
    discount_percent?: number | string | null;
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
    membership_category?: string | null;
    emergency_name?: string | null;
    emergency_phone?: string | null;
    whatsapp_opt_in?: boolean;
    consent_given?: boolean;
    notes?: string | null;
    assigned_trainer_id?: number | null;
    avatar_path?: string | null;
    avatar_url?: string | null;
    current_membership?: {
        rate_plan_id?: number;
        starts_on?: string | null;
        ends_on?: string | null;
        frozen_from?: string | null;
        frozen_to?: string | null;
        auto_bill?: boolean;
        auto_bill_days?: number;
        payment_terms?: string | null;
        discount_percent?: number | string | null;
    } | null;
    user?: { id: number; email: string } | null;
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

function dateTimeLocal(value?: string | null) {
    if (!value) {
        return '';
    }
    const d = new Date(value);
    if (isNaN(d.getTime())) {
        return '';
    }
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Mirrors App\Models\Membership::calculateEnd — the subscription end is
// always derived from the start date/time and plan frequency.
function calculatedEnd(start: string, frequency: string, validityDays?: number | null): string {
    if (!start) {
        return '';
    }
    const d = new Date(start);
    if (isNaN(d.getTime())) {
        return '';
    }
    const end = new Date(d);
    switch (frequency) {
        case 'daily':
            end.setDate(end.getDate() + 1);
            end.setMinutes(end.getMinutes() - 1);
            break;
        case 'weekly':
            end.setDate(end.getDate() + 7);
            break;
        case 'quarterly':
            end.setMonth(end.getMonth() + 3);
            end.setDate(end.getDate() - 1);
            break;
        case 'annual':
            end.setFullYear(end.getFullYear() + 1);
            end.setDate(end.getDate() - 1);
            break;
        case 'monthly':
            end.setMonth(end.getMonth() + 1);
            end.setDate(end.getDate() - 1);
            break;
        default:
            if (validityDays) {
                end.setDate(end.getDate() + validityDays);
            } else {
                end.setMonth(end.getMonth() + 1);
                end.setDate(end.getDate() - 1);
            }
    }
    return dateTimeLocal(end.toISOString());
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
        membership_category: member?.membership_category ?? '',
        emergency_name: member?.emergency_name ?? '',
        emergency_phone: member?.emergency_phone ?? '',
        whatsapp_opt_in: member?.whatsapp_opt_in ?? true,
        consent_given: member?.consent_given ?? true,
        notes: member?.notes ?? '',
        assigned_trainer_id: member?.assigned_trainer_id ?? '',
        rate_plan_id: member?.current_membership?.rate_plan_id ?? '',
        membership_starts_on: dateTimeLocal(member?.current_membership?.starts_on) || `${today}T08:00`,
        payment_terms: member?.current_membership?.payment_terms ?? 'prepaid',
        discount_percent: member?.current_membership?.discount_percent ?? '',
        freeze_from: dateOnly(member?.current_membership?.frozen_from),
        freeze_to: dateOnly(member?.current_membership?.frozen_to),
        auto_bill: member?.current_membership?.auto_bill ?? false,
        auto_bill_days: member?.current_membership?.auto_bill_days ?? 3,
        portal_password: '',
        avatar: null as File | null,
        remove_avatar: false,
        change_reason: '',
        confirm_duplicate: false,
        _method: isEdit ? 'put' : 'post',
    });

    const duplicateWarning =
        !isEdit &&
        typeof form.errors.phone === 'string' &&
        form.errors.phone.includes('similar client');

    // Plans restricted to a membership category are hidden when the member
    // belongs to a different category (mirrors server-side validation).
    const memberCategory = (form.data.membership_category ?? '').trim().toLowerCase();
    const selectedPlan = plans.find((p) => String(p.id) === String(form.data.rate_plan_id));
    const visiblePlans = plans.filter(
        (plan) =>
            !plan.category ||
            !memberCategory ||
            plan.category.trim().toLowerCase() === memberCategory,
    );

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (isEdit && member) {
            form.post(route('members.update', member.id), {
                forceFormData: true,
                preserveScroll: true,
            });
        } else {
            form.post(route('members.store'), {
                forceFormData: true,
                preserveScroll: true,
            });
        }
    };

    return (
        <AuthenticatedLayout
            header={
                <h2 className="font-headline text-headline-sm uppercase tracking-wide text-ink dark:text-night-ink">
                    {isEdit ? `Edit ${member?.member_number}` : 'Register client'}
                </h2>
            }
        >
            <Head title={isEdit ? 'Edit client' : 'Register client'} />

            <div className="py-8">
                <form
                    onSubmit={submit}
                    className="mx-auto max-w-5xl space-y-6 rounded-lg bg-white p-6 shadow-sm ring-1 ring-gray-200 dark:bg-night-800 dark:ring-night-line"
                >
                    <AvatarUpload
                        currentUrl={
                            member?.avatar_url ??
                            (member?.avatar_path ? `/storage/${member.avatar_path}` : null)
                        }
                        name={`${form.data.first_name} ${form.data.last_name}`.trim() || 'Member'}
                        file={form.data.avatar}
                        removed={form.data.remove_avatar}
                        onChange={(file) => {
                            form.setData((prev) => ({
                                ...prev,
                                avatar: file,
                                remove_avatar: file ? false : prev.remove_avatar,
                            }));
                        }}
                        onRemove={() => form.setData('remove_avatar', true)}
                        error={(form.errors as Record<string, string | undefined>).avatar}
                    />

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
                            <InputError
                                message={duplicateWarning ? undefined : form.errors.phone}
                            />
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
                        {isEdit && (
                            <div>
                                <InputLabel value="Emergency phone" />
                                <TextInput
                                    className="mt-1 w-full"
                                    value={form.data.emergency_phone ?? ''}
                                    onChange={(e) => form.setData('emergency_phone', e.target.value)}
                                />
                            </div>
                        )}
                        <div>
                            <InputLabel value="Rate plan" />
                            <select
                                className="mt-1 w-full rounded-md border-gray-300 text-sm"
                                value={form.data.rate_plan_id}
                                onChange={(e) => form.setData('rate_plan_id', e.target.value)}
                            >
                                <option value="">No plan</option>
                                {visiblePlans.map((plan) => (
                                    <option key={plan.id} value={plan.id}>
                                        {plan.name} — {plan.amount} {plan.frequency}
                                        {plan.category ? ` (${plan.category})` : ''}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <InputLabel value="Membership starts" />
                            <TextInput
                                className="mt-1 w-full"
                                type="datetime-local"
                                value={form.data.membership_starts_on}
                                onChange={(e) => form.setData('membership_starts_on', e.target.value)}
                            />
                            <p className="mt-1 text-xs text-gray-500">
                                The end date is calculated automatically from the plan frequency.
                            </p>
                        </div>
                        <div>
                            <InputLabel value="Membership ends (calculated)" />
                            <TextInput
                                className="mt-1 w-full bg-gray-50 text-gray-500"
                                type="datetime-local"
                                value={calculatedEnd(
                                    form.data.membership_starts_on,
                                    selectedPlan?.frequency ?? 'monthly',
                                    selectedPlan?.validity_days
                                )}
                                disabled
                                readOnly
                            />
                        </div>
                        <div>
                            <InputLabel value="Payment terms" />
                            <select
                                className="mt-1 w-full rounded-md border-gray-300 text-sm"
                                value={form.data.payment_terms ?? 'prepaid'}
                                onChange={(e) => form.setData('payment_terms', e.target.value)}
                            >
                                <option value="prepaid">Prepaid (pay before/at subscription)</option>
                                <option value="postpaid">Postpaid (billed after use)</option>
                            </select>
                        </div>
                        <div>
                            <InputLabel value="Subscription discount % (optional)" />
                            <TextInput
                                className="mt-1 w-full"
                                type="number"
                                min={0}
                                max={100}
                                step={0.5}
                                placeholder="Plan default"
                                value={form.data.discount_percent ?? ''}
                                onChange={(e) => form.setData('discount_percent', e.target.value)}
                            />
                            <InputError message={form.errors.discount_percent} />
                        </div>
                        {isEdit && (
                            <>
                                <div>
                                    <InputLabel value="Freeze from (optional)" />
                                    <TextInput
                                        className="mt-1 w-full"
                                        type="date"
                                        value={form.data.freeze_from ?? ''}
                                        onChange={(e) => form.setData('freeze_from', e.target.value)}
                                    />
                                    <InputError message={form.errors.freeze_from} />
                                </div>
                                <div>
                                    <InputLabel value="Freeze to (optional)" />
                                    <TextInput
                                        className="mt-1 w-full"
                                        type="date"
                                        value={form.data.freeze_to ?? ''}
                                        onChange={(e) => form.setData('freeze_to', e.target.value)}
                                    />
                                    <InputError message={form.errors.freeze_to} />
                                </div>
                                <div>
                                    <InputLabel value="Membership category (optional)" />
                                    <TextInput
                                        className="mt-1 w-full"
                                        placeholder="e.g. Student, Corporate, VIP"
                                        value={form.data.membership_category ?? ''}
                                        onChange={(e) => form.setData('membership_category', e.target.value)}
                                    />
                                    <InputError message={form.errors.membership_category} />
                                </div>
                            </>
                        )}
                        <div className="flex items-end gap-2">
                            <label className="flex items-center gap-2 pb-2 text-sm text-gray-700 dark:text-night-ink">
                                <input
                                    type="checkbox"
                                    checked={form.data.auto_bill}
                                    onChange={(e) => form.setData('auto_bill', e.target.checked)}
                                />
                                Auto-bill renewal
                            </label>
                            {form.data.auto_bill && (
                                <div className="flex items-center gap-1 pb-1">
                                    <TextInput
                                        className="w-16"
                                        type="number"
                                        min={1}
                                        max={30}
                                        value={form.data.auto_bill_days}
                                        onChange={(e) => form.setData('auto_bill_days', Number(e.target.value))}
                                    />
                                    <span className="text-xs text-gray-500">days before expiry</span>
                                </div>
                            )}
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

                    {isEdit && (
                        <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 dark:border-night-line dark:bg-night-900">
                            <p className="text-sm font-semibold text-gray-900 dark:text-night-ink">
                                Member portal password
                            </p>
                            <p className="mt-1 text-xs text-gray-500 dark:text-night-variant">
                                {member?.user
                                    ? `Linked login: ${member.user.email}. Leave blank to keep the current password.`
                                    : 'No linked login yet — leave blank to auto-generate one.'}
                            </p>
                            <div className="mt-3 max-w-sm">
                                <InputLabel value="New password (optional)" />
                                <TextInput
                                    className="mt-1 w-full"
                                    type="password"
                                    autoComplete="new-password"
                                    placeholder="Leave blank to keep current"
                                    value={form.data.portal_password}
                                    onChange={(e) => form.setData('portal_password', e.target.value)}
                                />
                                <p className="mt-1 text-xs text-gray-500 dark:text-night-variant">
                                    Minimum 8 characters. The member will be asked to change it on next login.
                                </p>
                                <InputError message={form.errors.portal_password} />
                            </div>
                        </div>
                    )}

                    {!isEdit && (
                        <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 dark:border-night-line dark:bg-night-900">
                            <p className="text-sm font-semibold text-gray-900 dark:text-night-ink">
                                Member portal account
                            </p>
                            <p className="mt-1 text-xs text-gray-500 dark:text-night-variant">
                                A linked member login is created automatically — they sign in with their
                                email, or a temporary member ID until an email is added.
                            </p>
                            <div className="mt-3 max-w-sm">
                                <InputLabel value="Initial password (optional)" />
                                <TextInput
                                    className="mt-1 w-full"
                                    type="password"
                                    autoComplete="new-password"
                                    placeholder="Auto-generated if left blank"
                                    value={form.data.portal_password}
                                    onChange={(e) => form.setData('portal_password', e.target.value)}
                                />
                                <p className="mt-1 text-xs text-gray-500 dark:text-night-variant">
                                    Minimum 8 characters. They will be asked to change it on first login.
                                </p>
                                <InputError message={form.errors.portal_password} />
                            </div>
                        </div>
                    )}

                    {duplicateWarning && (
                        <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                            <p>{form.errors.phone}</p>
                            <label className="mt-2 flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={form.data.confirm_duplicate}
                                    onChange={(e) =>
                                        form.setData('confirm_duplicate', e.target.checked)
                                    }
                                />
                                I confirm this is a different person — register anyway
                            </label>
                        </div>
                    )}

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
