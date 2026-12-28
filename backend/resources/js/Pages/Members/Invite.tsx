import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { PageProps } from '@/types';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeft,
    Check,
    Copy,
    MailPlus,
    RefreshCw,
    Send,
    Trash2,
    UserCheck,
    UserPlus,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';

interface PendingInvite {
    id: number;
    name: string;
    email: string;
    invite_url: string;
    created_at?: string | null;
    updated_at?: string | null;
}

type InviteProps = PageProps<{
    pending: PendingInvite[];
}>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const fmtDate = (value?: string | null) => {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
};

export default function InviteMembers({ pending }: InviteProps) {
    const form = useForm({ emails: '' });
    const [copiedId, setCopiedId] = useState<number | null>(null);
    const [busyId, setBusyId] = useState<number | null>(null);

    const parsed = useMemo(() => {
        const rawTokens = form.data.emails
            .split(/[\s,;]+/)
            .map((e) => e.trim().toLowerCase())
            .filter(Boolean);

        const valid: string[] = [];
        const invalid: string[] = [];
        const seen = new Set<string>();

        for (const token of rawTokens) {
            if (seen.has(token)) continue;
            seen.add(token);
            if (EMAIL_RE.test(token)) {
                valid.push(token);
            } else {
                invalid.push(token);
            }
        }

        return { valid, invalid };
    }, [form.data.emails]);

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post(route('members.invite.store'), {
            preserveScroll: true,
            onSuccess: () => form.reset(),
        });
    };

    const copyLink = async (invite: PendingInvite) => {
        try {
            await navigator.clipboard.writeText(invite.invite_url);
            setCopiedId(invite.id);
            setTimeout(() => setCopiedId((prev) => (prev === invite.id ? null : prev)), 2000);
        } catch {
            // Clipboard API may be unavailable on non-HTTPS origins.
        }
    };

    const resend = (invite: PendingInvite) => {
        setBusyId(invite.id);
        router.post(
            route('members.invite.resend', invite.id),
            {},
            {
                preserveScroll: true,
                onFinish: () => setBusyId(null),
            },
        );
    };

    const revoke = (invite: PendingInvite) => {
        setBusyId(invite.id);
        router.delete(route('members.invite.destroy', invite.id), {
            preserveScroll: true,
            onFinish: () => setBusyId(null),
        });
    };

    return (
        <AuthenticatedLayout
            header={
                <div className="flex items-center gap-3">
                    <Link
                        href={route('members.index')}
                        className="rounded-lg p-2 text-ink-variant transition-colors hover:bg-surface-low hover:text-ink dark:text-night-variant dark:hover:bg-night-700 dark:hover:text-night-ink"
                        aria-label="Back to members"
                    >
                        <ArrowLeft className="h-5 w-5" />
                    </Link>
                    <div>
                        <h2 className="font-headline text-headline-sm font-semibold uppercase tracking-wide text-ink dark:text-night-ink">
                            Invite members
                        </h2>
                        <p className="mt-0.5 text-body-sm text-ink-variant dark:text-night-variant">
                            Send one or bulk email invitations so members can register themselves.
                        </p>
                    </div>
                </div>
            }
        >
            <Head title="Invite members" />

            <div className="mx-auto max-w-4xl space-y-6 px-4 pb-10 sm:px-8">
                {/* 3-step onboarding preview */}
                <div className="grid gap-3 sm:grid-cols-3">
                    {[
                        {
                            step: '1',
                            title: 'Send email invite',
                            desc: 'Add one or many email addresses below.',
                            icon: Send,
                        },
                        {
                            step: '2',
                            title: 'Member sets password',
                            desc: 'Email stays locked; they choose a password.',
                            icon: MailPlus,
                        },
                        {
                            step: '3',
                            title: 'Complete profile',
                            desc: 'They fill details and land on their dashboard.',
                            icon: UserPlus,
                        },
                    ].map(({ step, title, desc, icon: Icon }) => (
                        <div
                            key={step}
                            className="flex items-start gap-3 rounded-xl border border-line bg-white p-4 shadow-sm dark:border-night-line dark:bg-night-800"
                        >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand dark:bg-night-primary/15 dark:text-night-primary">
                                <Icon className="h-4 w-4" />
                            </span>
                            <div>
                                <p className="font-label text-[10px] uppercase tracking-wider text-ink-variant dark:text-night-variant">
                                    Step {step}
                                </p>
                                <p className="text-body-md font-semibold text-ink dark:text-night-ink">
                                    {title}
                                </p>
                                <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                    {desc}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>

                {form.errors.emails && (
                    <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-body-md text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        {form.errors.emails}
                    </div>
                )}

                {/* Invite form */}
                <form
                    onSubmit={submit}
                    className="rounded-2xl border border-line bg-white p-6 shadow-sm dark:border-night-line dark:bg-night-800"
                >
                    <label
                        htmlFor="emails"
                        className="mb-2 block font-label text-label-sm uppercase tracking-wider text-ink-variant dark:text-night-variant"
                    >
                        Email addresses
                    </label>
                    <textarea
                        id="emails"
                        value={form.data.emails}
                        onChange={(e) => form.setData('emails', e.target.value)}
                        rows={5}
                        placeholder={'jane@example.com\njohn@example.com, mary@example.com'}
                        className="w-full rounded-xl border border-line bg-canvas px-4 py-3 text-body-md text-ink placeholder:text-ink-variant focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 dark:border-night-line dark:bg-night-900 dark:text-night-ink dark:placeholder:text-night-variant dark:focus:border-night-primary"
                    />
                    <p className="mt-2 text-body-sm text-ink-variant dark:text-night-variant">
                        Separate multiple addresses with commas, spaces, semicolons, or new lines.
                    </p>

                    {/* Live parsed preview chips */}
                    {(parsed.valid.length > 0 || parsed.invalid.length > 0) && (
                        <div className="mt-4 flex flex-wrap gap-1.5 rounded-xl border border-line bg-canvas p-3 dark:border-night-line dark:bg-night-900/60">
                            {parsed.valid.map((email) => (
                                <span
                                    key={email}
                                    className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300"
                                >
                                    <Check className="h-3 w-3" />
                                    {email}
                                </span>
                            ))}
                            {parsed.invalid.map((bad) => (
                                <span
                                    key={bad}
                                    className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-600/20 dark:bg-red-500/10 dark:text-red-300"
                                >
                                    <AlertCircle className="h-3 w-3" />
                                    {bad}
                                </span>
                            ))}
                        </div>
                    )}

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                        <p className="text-body-sm text-ink-variant dark:text-night-variant">
                            <strong className="tabular-nums text-ink dark:text-night-ink">
                                {parsed.valid.length}
                            </strong>{' '}
                            valid email{parsed.valid.length === 1 ? '' : 's'}
                            {parsed.invalid.length > 0 && (
                                <span className="ml-2 text-red-600 dark:text-red-400">
                                    · {parsed.invalid.length} invalid (will be ignored)
                                </span>
                            )}
                        </p>
                        <button
                            type="submit"
                            disabled={form.processing || parsed.valid.length === 0}
                            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand px-6 font-label text-label-md uppercase tracking-wider text-white shadow-sm transition-all hover:bg-brand-dark focus:outline-none focus:ring-2 focus:ring-brand/30 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-night-primary dark:text-night-950 dark:hover:opacity-90"
                        >
                            <Send className="h-4 w-4" />
                            {form.processing
                                ? 'Sending…'
                                : `Send ${parsed.valid.length || ''} invitation${parsed.valid.length === 1 ? '' : 's'}`}
                        </button>
                    </div>
                </form>

                {/* Pending invitations */}
                <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm dark:border-night-line dark:bg-night-800">
                    <div className="flex items-center justify-between border-b border-line px-5 py-4 dark:border-night-line">
                        <div className="flex items-center gap-2">
                            <MailPlus className="h-4 w-4 text-brand dark:text-night-primary" />
                            <h3 className="font-label text-label-sm uppercase tracking-wider text-ink-variant dark:text-night-variant">
                                Pending invitations
                            </h3>
                        </div>
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                            {pending.length}
                        </span>
                    </div>
                    {pending.length === 0 ? (
                        <p className="px-5 py-10 text-center text-body-md text-ink-variant dark:text-night-variant">
                            No pending invitations right now.
                        </p>
                    ) : (
                        <ul className="divide-y divide-line dark:divide-night-line/60">
                            {pending.map((invite) => (
                                <li
                                    key={invite.id}
                                    className="flex flex-wrap items-center gap-3 px-5 py-3.5"
                                >
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                        <UserCheck className="h-4 w-4" />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate font-medium text-ink dark:text-night-ink">
                                            {invite.email}
                                        </p>
                                        <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                            Invited {fmtDate(invite.updated_at ?? invite.created_at)}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => copyLink(invite)}
                                            title="Copy invitation link"
                                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-xs font-medium text-ink-variant transition-colors hover:bg-surface-low hover:text-ink dark:border-night-line dark:text-night-variant dark:hover:bg-night-700"
                                        >
                                            {copiedId === invite.id ? (
                                                <>
                                                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                                                    Copied
                                                </>
                                            ) : (
                                                <>
                                                    <Copy className="h-3.5 w-3.5" />
                                                    Copy link
                                                </>
                                            )}
                                        </button>
                                        <button
                                            type="button"
                                            disabled={busyId === invite.id}
                                            onClick={() => resend(invite)}
                                            title="Resend invitation email"
                                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-variant transition-colors hover:bg-surface-low hover:text-brand disabled:opacity-50 dark:border-night-line dark:text-night-variant dark:hover:bg-night-700"
                                        >
                                            <RefreshCw className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            disabled={busyId === invite.id}
                                            onClick={() => revoke(invite)}
                                            title="Revoke invitation"
                                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-variant transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:border-night-line dark:text-night-variant dark:hover:bg-red-500/10"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
