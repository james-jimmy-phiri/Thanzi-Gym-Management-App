import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Avatar } from '@/Components/Avatar';
import StatusBadge from '@/Components/StatusBadge';
import { PageProps, User } from '@/types';
import { hasAnyRole } from '@/roles';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { ReactNode } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
type MemberShowProps = PageProps<{
    member: any;
    balance: string;
    qrSvg: string;
    alerts: string[];
    canSeeFinance: boolean;
    canAdjust?: boolean;
    paymentTiming?: {
        status: string;
        label: string;
        invoice_count: number;
        total: number;
        outstanding: number;
        paid_on?: string | null;
    } | null;
    portalUser?: {
        id: number;
        email: string;
        status: string;
        must_change_password: boolean;
        last_login_at?: string | null;
    } | null;
}>;

const date = (value?: string | null) =>
    value ? new Date(value).toLocaleDateString() : '—';

const money = (value: string | number | null | undefined, currency = 'MWK') =>
    `${currency} ${Number(value ?? 0).toLocaleString()}`;

function Section({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) {
    return (
        <section className="rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200">
            <h3 className="mb-4 font-semibold text-gray-900">{title}</h3>
            {children}
        </section>
    );
}

export default function MemberShow({
    member,
    balance,
    qrSvg,
    alerts,
    canSeeFinance,
    canAdjust = false,
    paymentTiming,
    portalUser,
    gym,
}: MemberShowProps) {
    const user = usePage().props.auth.user as User;
    const canWrite = hasAnyRole(user, 'admin', 'owner', 'manager', 'reception');
    const currency = gym?.currency ?? 'MWK';
    const membership = member.current_membership;

    const invite = () => {
        if (
            !window.confirm(
                `Send an invitation email to ${member.email}? They will get a link to set their password.`,
            )
        ) {
            return;
        }
        router.post(route('members.invite', member.id), {}, { preserveScroll: true });
    };

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-4">
                        <Avatar
                            src={
                                member.avatar_url ??
                                (member.avatar_path ? `/storage/${member.avatar_path}` : null)
                            }
                            name={`${member.first_name} ${member.last_name}`}
                            size="lg"
                        />
                        <div>
                            <h2 className="font-headline text-headline-sm uppercase tracking-wide text-ink dark:text-night-ink">
                                {member.first_name} {member.last_name}
                            </h2>
                            <p className="text-sm text-gray-500 dark:text-night-variant">
                                {member.member_number} · {member.phone}
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <StatusBadge status={member.status} />
                        {portalUser && (
                            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 ring-1 ring-blue-200">
                                Portal:{' '}
                                {portalUser.must_change_password
                                    ? 'invited'
                                    : portalUser.status}
                            </span>
                        )}
                        {canWrite && member.email && (
                            <button
                                onClick={invite}
                                className="rounded-md bg-white px-4 py-2 text-sm font-medium text-gray-700 ring-1 ring-gray-300"
                            >
                                {portalUser ? 'Resend invite' : 'Invite to portal'}
                            </button>
                        )}
                        {canWrite && (
                            <Link
                                href={route('members.edit', member.id)}
                                className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white"
                            >
                                Edit client
                            </Link>
                        )}
                    </div>
                </div>
            }
        >
            <Head title={`${member.first_name} ${member.last_name}`} />

            <div className="py-8">
                <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
                    {alerts.length > 0 && (
                        <div className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
                            {alerts.map((alert) => (
                                <p key={alert}>{alert}</p>
                            ))}
                        </div>
                    )}

                    <div className="grid gap-6 lg:grid-cols-3">
                        <Section title="Profile">
                            <dl className="space-y-3 text-sm">
                                <div className="flex justify-between">
                                    <dt className="text-gray-500">Email</dt>
                                    <dd>{member.email ?? '—'}</dd>
                                </div>
                                <div className="flex justify-between">
                                    <dt className="text-gray-500">Joined</dt>
                                    <dd>{date(member.joined_on)}</dd>
                                </div>
                                <div className="flex justify-between">
                                    <dt className="text-gray-500">Trainer</dt>
                                    <dd>{member.trainer?.name ?? 'Unassigned'}</dd>
                                </div>
                                <div className="flex justify-between">
                                    <dt className="text-gray-500">Emergency</dt>
                                    <dd>
                                        {member.emergency_name ?? '—'}{' '}
                                        {member.emergency_phone ?? ''}
                                    </dd>
                                </div>
                                <div className="flex justify-between">
                                    <dt className="text-gray-500">WhatsApp</dt>
                                    <dd>
                                        {member.whatsapp_opt_in
                                            ? 'Opted in'
                                            : 'Opted out'}
                                    </dd>
                                </div>
                            </dl>
                            {member.notes && (
                                <p className="mt-4 rounded-md bg-gray-50 p-3 text-sm text-gray-700">
                                    {member.notes}
                                </p>
                            )}
                        </Section>

                        <Section title="Membership & QR">
                            <div
                                className="mb-4 flex justify-center rounded-md border border-gray-100 p-4 [&>svg]:h-40 [&>svg]:w-40"
                                dangerouslySetInnerHTML={{ __html: qrSvg }}
                            />
                            <dl className="space-y-3 text-sm">
                                <div className="flex justify-between">
                                    <dt className="text-gray-500">Plan</dt>
                                    <dd>
                                        {membership?.rate_plan?.name ?? '—'}
                                    </dd>
                                </div>
                                <div className="flex justify-between">
                                    <dt className="text-gray-500">Rate</dt>
                                    <dd>
                                        {money(membership?.agreed_rate, currency)}{' '}
                                        / {membership?.frequency ?? '—'}
                                    </dd>
                                </div>
                                <div className="flex justify-between">
                                    <dt className="text-gray-500">Starts</dt>
                                    <dd>{date(membership?.starts_on)}</dd>
                                </div>
                                <div className="flex justify-between">
                                    <dt className="text-gray-500">Ends</dt>
                                    <dd>{date(membership?.ends_on)}</dd>
                                </div>
                                {membership?.payment_terms && (
                                    <div className="flex justify-between">
                                        <dt className="text-gray-500">Terms</dt>
                                        <dd className="capitalize">{membership.payment_terms}</dd>
                                    </div>
                                )}
                                {canSeeFinance && paymentTiming && (
                                    <div className="flex justify-between">
                                        <dt className="text-gray-500">Settlement</dt>
                                        <dd>
                                            {paymentTiming.label}
                                            {paymentTiming.paid_on
                                                ? ` (${date(paymentTiming.paid_on)})`
                                                : ''}
                                        </dd>
                                    </div>
                                )}
                                {canSeeFinance && (
                                    <div className="flex justify-between border-t border-gray-100 pt-3 font-medium">
                                        <dt>Balance</dt>
                                        <dd>{money(balance, currency)}</dd>
                                    </div>
                                )}
                            </dl>
                        </Section>

                        <Section title="Identifiers">
                            <div className="space-y-2 text-sm">
                                {(member.identifiers ?? []).length === 0 && (
                                    <p className="text-gray-500">
                                        No identifiers registered.
                                    </p>
                                )}
                                {(member.identifiers ?? []).map((identifier: any) => (
                                    <div
                                        key={identifier.id}
                                        className="flex items-center justify-between rounded-md border border-gray-100 px-3 py-2"
                                    >
                                        <span>{identifier.type}</span>
                                        <StatusBadge
                                            status={
                                                identifier.is_active
                                                    ? 'active'
                                                    : 'inactive'
                                            }
                                        />
                                    </div>
                                ))}
                            </div>
                        </Section>
                    </div>

                    {canSeeFinance && (
                        <div className="grid gap-6 lg:grid-cols-2">
                            <Section title="Invoices">
                                <div className="space-y-2">
                                    {(member.invoices ?? []).length === 0 && (
                                        <p className="text-sm text-gray-500">
                                            No invoices yet.
                                        </p>
                                    )}
                                    {(member.invoices ?? []).map((invoice: any) => (
                                        <Link
                                            key={invoice.id}
                                            href={route('invoices.show', invoice.id)}
                                            className="flex items-center justify-between rounded-md border border-gray-100 p-3 hover:bg-gray-50"
                                        >
                                            <div>
                                                <p className="font-medium text-indigo-700">
                                                    {invoice.invoice_number}
                                                </p>
                                                <p className="text-xs text-gray-500">
                                                    Due {date(invoice.due_on)}
                                                </p>
                                            </div>
                                            <div className="text-right">
                                                <p className="font-medium">
                                                    {money(invoice.total, currency)}
                                                </p>
                                                <StatusBadge status={invoice.status} />
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            </Section>

                            <Section title="Payments">
                                <div className="space-y-2">
                                    {(member.payments ?? []).length === 0 && (
                                        <p className="text-sm text-gray-500">
                                            No payments yet.
                                        </p>
                                    )}
                                    {(member.payments ?? []).map((payment: any) => (
                                        <div
                                            key={payment.id}
                                            className="flex items-center justify-between rounded-md border border-gray-100 p-3"
                                        >
                                            <div>
                                                <p className="font-medium">
                                                    {payment.receipt_number}
                                                </p>
                                                <p className="text-xs text-gray-500">
                                                    {payment.method} ·{' '}
                                                    {date(payment.paid_on)}
                                                </p>
                                            </div>
                                            <div className="text-right">
                                                <p className="font-medium">
                                                    {money(payment.amount, currency)}
                                                </p>
                                                <StatusBadge status={payment.status} />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </Section>
                        </div>
                    )}

                    <div className="grid gap-6 lg:grid-cols-2">
                        <Section title="Attendance history">
                            <div className="space-y-2">
                                {(member.attendance_records ?? []).length === 0 && (
                                    <p className="text-sm text-gray-500">
                                        No attendance records yet.
                                    </p>
                                )}
                                {(member.attendance_records ?? [])
                                    .slice(0, 10)
                                    .map((record: any) => (
                                        <div
                                            key={record.id}
                                            className="flex items-center justify-between rounded-md border border-gray-100 p-3 text-sm"
                                        >
                                            <div>
                                                <p className="font-medium">
                                                    {date(record.session?.session_date)}
                                                </p>
                                                <p className="text-xs text-gray-500">
                                                    {record.session?.name} ·{' '}
                                                    {record.source}
                                                </p>
                                            </div>
                                            <StatusBadge status={record.status} />
                                        </div>
                                    ))}
                            </div>
                        </Section>

                        <Section title="Progress">
                            <div className="space-y-4">
                                <div>
                                    <h4 className="mb-2 text-sm font-medium text-gray-700">
                                        Goals
                                    </h4>
                                    {(member.progress_goals ?? []).length === 0 ? (
                                        <p className="text-sm text-gray-500">
                                            No goals recorded.
                                        </p>
                                    ) : (
                                        member.progress_goals.map((goal: any) => (
                                            <div
                                                key={goal.id}
                                                className="mb-2 rounded-md border border-gray-100 p-3 text-sm"
                                            >
                                                <div className="flex justify-between">
                                                    <span className="font-medium">
                                                        {goal.goal}
                                                    </span>
                                                    <StatusBadge status={goal.status} />
                                                </div>
                                                <p className="text-xs text-gray-500">
                                                    Target: {goal.target ?? '—'} by{' '}
                                                    {date(goal.target_on)}
                                                </p>
                                            </div>
                                        ))
                                    )}
                                </div>
                                <div>
                                    <h4 className="mb-2 text-sm font-medium text-gray-700">
                                        Recent entries
                                    </h4>
                                    {(member.progress_entries ?? []).length === 0 ? (
                                        <p className="text-sm text-gray-500">
                                            No progress entries yet.
                                        </p>
                                    ) : (
                                        member.progress_entries
                                            .slice(0, 8)
                                            .map((entry: any) => (
                                                <div
                                                    key={entry.id}
                                                    className="mb-2 flex justify-between rounded-md border border-gray-100 p-3 text-sm"
                                                >
                                                    <div>
                                                        <p className="font-medium">
                                                            {entry.metric}:{' '}
                                                            {entry.value}{' '}
                                                            {entry.unit ?? ''}
                                                        </p>
                                                        <p className="text-xs text-gray-500">
                                                            {date(entry.measured_on)}
                                                        </p>
                                                    </div>
                                                </div>
                                            ))
                                    )}
                                </div>
                            </div>
                        </Section>
                    </div>

                    <div className="flex justify-between">
                        <Link
                            href={route('members.index')}
                            className="text-sm text-gray-600 hover:underline"
                        >
                            ← Back to clients
                        </Link>
                        {canSeeFinance && (
                            <div className="flex gap-3">
                                <Link
                                    href={route('members.statement', member.id)}
                                    className="rounded-md bg-white px-4 py-2 text-sm font-medium text-gray-700 ring-1 ring-gray-300"
                                >
                                    Statement
                                </Link>
                                <Link
                                    href={route('payments.create', {
                                        member_id: member.id,
                                    })}
                                    className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white"
                                >
                                    Record payment
                                </Link>
                                {canAdjust && (
                                    <Link
                                        href={route('members.adjust.create', member.id)}
                                        className="rounded-md bg-white px-4 py-2 text-sm font-medium text-gray-700 ring-1 ring-gray-300"
                                    >
                                        Adjust
                                    </Link>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
