import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { PageProps } from '@/types';
import { Head } from '@inertiajs/react';
import { motion } from 'framer-motion';
import {
    BarChart3,
    Bell,
    CalendarCheck,
    CreditCard,
    Dumbbell,
    QrCode,
    ShieldCheck,
    Users,
    Wallet,
} from 'lucide-react';

type AboutProps = PageProps<{
    gym?: {
        name?: string;
        owner_name?: string;
        email?: string;
        phone?: string;
        city?: string;
        country?: string;
    } | null;
    appVersion: string;
    environment: string;
}>;

const FEATURES = [
    { icon: Users, title: 'Member management', text: 'Profiles, membership plans, subscriptions, invitations and self-service portals.' },
    { icon: QrCode, title: 'Access & check-in', text: 'QR, barcode and manual check-in desk with live attendance stats.' },
    { icon: CalendarCheck, title: 'Attendance tracking', text: 'Daily rosters, period analytics and per-member visit calendars.' },
    { icon: Dumbbell, title: 'Classes & trainers', text: 'Weekly schedules, class bookings, trainer profiles, ratings and private sessions.' },
    { icon: CreditCard, title: 'Billing & invoicing', text: 'Invoices, payments, receipts, statements and overdue tracking.' },
    { icon: BarChart3, title: 'Reports & analytics', text: 'Revenue, attendance and membership insights with exportable reports.' },
    { icon: Bell, title: 'Messaging', text: 'WhatsApp/SMS notification templates and delivery logs.' },
    { icon: ShieldCheck, title: 'Audit & security', text: 'Full activity log, role-based access and forced password changes.' },
];

const ROLES = [
    { role: 'Owner / Admin', desc: 'Full access to every module, settings and staff management.' },
    { role: 'Manager', desc: 'Operations, members, billing, classes and reports — no system settings.' },
    { role: 'Reception', desc: 'Front desk: check-ins, members, bookings and invoicing.' },
    { role: 'Cashier', desc: 'Payments, invoices and member balances.' },
    { role: 'Trainer', desc: 'Roster, attendance, progress reports and own sessions.' },
    { role: 'Auditor', desc: 'Read-only access to records, reports and the audit log.' },
    { role: 'Member', desc: 'Self-service portal: profile, attendance calendar, bookings and billing.' },
];

export default function About({ gym, appVersion, environment }: AboutProps) {
    return (
        <AuthenticatedLayout
            header={
                <div>
                    <h2 className="font-headline text-headline-sm font-semibold uppercase tracking-wide text-ink dark:text-night-ink">
                        About
                    </h2>
                    <p className="mt-0.5 text-body-sm text-ink-variant dark:text-night-variant">
                        {gym?.name ?? 'Aerobics & Fitness Center'} Management System
                    </p>
                </div>
            }
        >
            <Head title="About" />

            <div className="space-y-6 px-4 pb-10 sm:px-8">
                {/* Hero card */}
                <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-brand/90 via-brand to-emerald-600 p-8 text-white shadow-lg dark:border-night-line dark:from-night-primary/80 dark:via-night-primary/60 dark:to-emerald-700"
                >
                    <div className="flex flex-wrap items-center justify-between gap-6">
                        <div>
                            <p className="font-label text-[11px] font-semibold uppercase tracking-[0.2em] text-white/70">
                                Gym Management System
                            </p>
                            <h3 className="mt-2 font-headline text-[32px] font-bold leading-tight">
                                {gym?.name ?? 'Aerobics & Fitness Center'}
                            </h3>
                            <p className="mt-2 max-w-xl text-body-md text-white/85">
                                Members, attendance, classes, billing and everything your gym
                                runs on — in one professional platform for web and mobile.
                            </p>
                            <div className="mt-4 flex flex-wrap gap-2">
                                <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
                                    v{appVersion}
                                </span>
                                <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold capitalize backdrop-blur">
                                    {environment}
                                </span>
                                {gym?.city && (
                                    <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
                                        {gym.city}
                                        {gym.country ? `, ${gym.country}` : ''}
                                    </span>
                                )}
                            </div>
                        </div>
                        <Dumbbell className="h-24 w-24 text-white/25" />
                    </div>
                </motion.div>

                {/* Gym contact */}
                {(gym?.owner_name || gym?.email || gym?.phone) && (
                    <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.08 }}
                        className="grid gap-3 rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800 sm:grid-cols-3"
                    >
                        {gym?.owner_name && (
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-ink-variant dark:text-night-variant">Owner</p>
                                <p className="mt-0.5 text-body-sm font-medium text-ink dark:text-night-ink">{gym.owner_name}</p>
                            </div>
                        )}
                        {gym?.email && (
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-ink-variant dark:text-night-variant">Email</p>
                                <p className="mt-0.5 text-body-sm font-medium text-ink dark:text-night-ink">{gym.email}</p>
                            </div>
                        )}
                        {gym?.phone && (
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-ink-variant dark:text-night-variant">Phone</p>
                                <p className="mt-0.5 text-body-sm font-medium text-ink dark:text-night-ink">{gym.phone}</p>
                            </div>
                        )}
                    </motion.div>
                )}

                {/* Features */}
                <div>
                    <h3 className="mb-3 font-headline text-title-md text-ink dark:text-night-ink">What's inside</h3>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {FEATURES.map((f, i) => (
                            <motion.div
                                key={f.title}
                                initial={{ opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.1 + i * 0.04 }}
                                className="rounded-xl border border-line bg-white p-4 shadow-sm dark:border-night-line dark:bg-night-800"
                            >
                                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/10 text-brand dark:bg-night-primary/15 dark:text-night-primary">
                                    <f.icon className="h-5 w-5" />
                                </span>
                                <p className="mt-3 text-body-sm font-semibold text-ink dark:text-night-ink">{f.title}</p>
                                <p className="mt-1 text-xs leading-relaxed text-ink-variant dark:text-night-variant">{f.text}</p>
                            </motion.div>
                        ))}
                    </div>
                </div>

                {/* Roles */}
                <div>
                    <h3 className="mb-3 font-headline text-title-md text-ink dark:text-night-ink">Roles & access</h3>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {ROLES.map((r, i) => (
                            <motion.div
                                key={r.role}
                                initial={{ opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.15 + i * 0.03 }}
                                className="rounded-xl border border-line bg-white p-4 shadow-sm dark:border-night-line dark:bg-night-800"
                            >
                                <p className="text-body-sm font-semibold text-ink dark:text-night-ink">{r.role}</p>
                                <p className="mt-1 text-xs leading-relaxed text-ink-variant dark:text-night-variant">{r.desc}</p>
                            </motion.div>
                        ))}
                    </div>
                </div>

                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.3 }}
                    className="flex items-center gap-2 rounded-xl border border-line bg-white px-5 py-4 text-body-sm text-ink-variant shadow-sm dark:border-night-line dark:bg-night-800 dark:text-night-variant"
                >
                    <Wallet className="h-4 w-4 text-brand dark:text-night-primary" />
                    Built for {gym?.name ?? 'your gym'} — web dashboard + companion mobile app.
                </motion.div>
            </div>
        </AuthenticatedLayout>
    );
}
