import BrandMark from '@/Components/BrandMark';
import { PageProps } from '@/types';
import { Head, Link } from '@inertiajs/react';

const features = [
    {
        title: 'Smart Check-In',
        body: 'Members scan a QR code, barcode, NFC tag or member number at the door. Duplicate check-ins are blocked automatically.',
        icon: (
            <path d="M3.75 4.5h16.5v15H3.75z M7.5 9h9M7.5 13h5" />
        ),
    },
    {
        title: 'Billing & Receipts',
        body: 'Generate invoices from rate plans, record cash or mobile-money payments, and send branded receipts over WhatsApp.',
        icon: (
            <path d="M2.25 8.25h19.5v9H2.25z M6 12.75h4M14.25 12.75h3.75M6 16.5h12" />
        ),
    },
    {
        title: 'Member Progress',
        body: 'Trainers log measurements and goals, members track their journey, and approved reports go out automatically.',
        icon: (
            <path d="M3 17l5-6 4 4 8-9 M21 7v5h-5" />
        ),
    },
    {
        title: 'Live Dashboards',
        body: "Owners see today's check-ins, revenue, outstanding balances and member trends at a glance — on web and mobile.",
        icon: (
            <path d="M4 20V10M10 20V4M16 20v-8M22 20H2" />
        ),
    },
    {
        title: 'WhatsApp Messaging',
        body: 'Payment reminders, receipts and progress reports delivered straight to members — with delivery tracking and retries.',
        icon: (
            <path d="M21 12a8.5 8.5 0 01-12.4 7.5L3 21l1.6-5.4A8.5 8.5 0 1121 12z" />
        ),
    },
    {
        title: 'Role-Based Access',
        body: 'Separate portals for owners, managers, reception, cashiers, trainers and members — each sees only what they need.',
        icon: (
            <path d="M12 11a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
        ),
    },
];

const steps = [
    {
        step: '01',
        title: 'Register members',
        body: 'Capture details, photo, emergency contact and membership plan — a QR code is generated instantly.',
    },
    {
        step: '02',
        title: 'Check in & train',
        body: 'Front desk scans arrivals; trainers mark sessions and log progress from the mobile app — even offline.',
    },
    {
        step: '03',
        title: 'Bill & communicate',
        body: 'Invoices renew automatically, payments post instantly, and members get receipts and reports on WhatsApp.',
    },
];

function DashboardMock() {
    return (
        <div className="relative">
            <div className="absolute -inset-6 rounded-[2rem] bg-lime-400/20 blur-2xl" />
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-zinc-900 shadow-2xl">
                <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
                    <span className="h-2.5 w-2.5 rounded-full bg-red-400/80" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                    <span className="ml-3 text-xs text-zinc-500">
                        thanzigym.app/dashboard
                    </span>
                </div>
                <div className="grid grid-cols-[64px_1fr]">
                    <div className="flex flex-col items-center gap-4 border-r border-white/10 py-5">
                        <BrandMark className="h-6 w-6 text-lime-400" />
                        {[0, 1, 2, 3].map((i) => (
                            <span
                                key={i}
                                className={`h-2 w-6 rounded-full ${i === 0 ? 'bg-lime-400' : 'bg-white/15'}`}
                            />
                        ))}
                    </div>
                    <div className="space-y-4 p-4">
                        <div className="grid grid-cols-3 gap-3">
                            {[
                                ['Check-ins today', '128'],
                                ['Collected', 'MWK 2.4M'],
                                ['Outstanding', 'MWK 860k'],
                            ].map(([label, value]) => (
                                <div
                                    key={label}
                                    className="rounded-xl border border-white/10 bg-white/5 p-3"
                                >
                                    <p className="text-[10px] uppercase tracking-wide text-zinc-500">
                                        {label}
                                    </p>
                                    <p className="mt-1 text-sm font-bold text-white">
                                        {value}
                                    </p>
                                </div>
                            ))}
                        </div>
                        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                            <p className="mb-3 text-[10px] uppercase tracking-wide text-zinc-500">
                                Weekly attendance
                            </p>
                            <div className="flex h-20 items-end gap-2">
                                {[40, 65, 50, 80, 60, 95, 72].map((h, i) => (
                                    <div
                                        key={i}
                                        className={`flex-1 rounded-t-md ${i === 5 ? 'bg-lime-400' : 'bg-lime-400/30'}`}
                                        style={{ height: `${h}%` }}
                                    />
                                ))}
                            </div>
                        </div>
                        <div className="space-y-2">
                            {[
                                ['Thandiwe Banda', 'Checked in · 06:42'],
                                ['Gift Mhone', 'Payment received · MWK 45,000'],
                                ['Progress report sent', 'WhatsApp · delivered'],
                            ].map(([text, sub]) => (
                                <div
                                    key={text}
                                    className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2"
                                >
                                    <span className="text-xs font-medium text-zinc-200">
                                        {text}
                                    </span>
                                    <span className="text-[10px] text-zinc-500">
                                        {sub}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function Welcome({
    auth,
    gym,
}: PageProps<{
    gym?: { name?: string; currency?: string } | null;
}>) {
    const gymName = gym?.name || 'Aerobics & Fitness Center';

    return (
        <>
            <Head title={gymName} />

            <div className="min-h-screen bg-zinc-950 text-zinc-100 antialiased">
                {/* Nav */}
                <header className="sticky top-0 z-20 border-b border-white/10 bg-zinc-950/80 backdrop-blur">
                    <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
                        <Link href="/" className="flex items-center gap-3">
                            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-lime-400 text-zinc-950">
                                <BrandMark className="h-5 w-5" />
                            </span>
                            <span className="text-base font-bold tracking-tight">
                                {gymName}
                            </span>
                        </Link>
                        <nav className="hidden items-center gap-8 text-sm text-zinc-400 md:flex">
                            <a href="#features" className="hover:text-white">
                                Features
                            </a>
                            <a href="#how" className="hover:text-white">
                                How it works
                            </a>
                        </nav>
                        {auth.user ? (
                            <Link
                                href={route('dashboard')}
                                className="rounded-lg bg-lime-400 px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-lime-300"
                            >
                                Dashboard
                            </Link>
                        ) : (
                            <Link
                                href={route('login')}
                                className="rounded-lg bg-lime-400 px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-lime-300"
                            >
                                Member / Staff login
                            </Link>
                        )}
                    </div>
                </header>

                {/* Hero */}
                <section className="relative overflow-hidden">
                    <div
                        className="pointer-events-none absolute inset-0"
                        style={{
                            background:
                                'radial-gradient(50rem 30rem at 80% -20%, rgba(163,230,53,0.14), transparent 60%), radial-gradient(40rem 25rem at -10% 40%, rgba(163,230,53,0.08), transparent 60%)',
                        }}
                    />
                    <div className="relative mx-auto grid max-w-7xl gap-12 px-6 py-20 lg:grid-cols-2 lg:items-center lg:py-28">
                        <div>
                            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-lime-400/30 bg-lime-400/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-lime-300">
                                <span className="h-1.5 w-1.5 rounded-full bg-lime-400" />
                                Gym management, simplified
                            </p>
                            <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
                                Every member.
                                <br />
                                Every payment.
                                <br />
                                <span className="text-lime-400">
                                    One platform.
                                </span>
                            </h1>
                            <p className="mt-6 max-w-lg text-lg leading-relaxed text-zinc-400">
                                {gymName} runs on a single system for
                                check-ins, billing, member progress and
                                WhatsApp communication — so your team spends
                                less time on admin and more time coaching.
                            </p>
                            <div className="mt-9 flex flex-wrap items-center gap-4">
                                <Link
                                    href={route('login')}
                                    className="rounded-xl bg-lime-400 px-7 py-3.5 text-sm font-bold text-zinc-950 shadow-lg shadow-lime-400/20 transition hover:bg-lime-300"
                                >
                                    Sign in to portal
                                </Link>
                                <a
                                    href="#features"
                                    className="rounded-xl border border-white/15 px-7 py-3.5 text-sm font-semibold text-zinc-200 transition hover:border-white/30 hover:bg-white/5"
                                >
                                    Explore features
                                </a>
                            </div>
                            <dl className="mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-white/10 pt-8">
                                {[
                                    ['24/7', 'Front-desk tools'],
                                    ['3', 'Client portals'],
                                    ['100%', 'Offline-capable app'],
                                ].map(([value, label]) => (
                                    <div key={label}>
                                        <dt className="order-2 mt-1 text-xs text-zinc-500">
                                            {label}
                                        </dt>
                                        <dd className="text-2xl font-extrabold text-white">
                                            {value}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </div>
                        <DashboardMock />
                    </div>
                </section>

                {/* Features */}
                <section
                    id="features"
                    className="border-t border-white/10 bg-zinc-900/60"
                >
                    <div className="mx-auto max-w-7xl px-6 py-20">
                        <div className="mb-12 max-w-2xl">
                            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-lime-400">
                                Features
                            </p>
                            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                                Everything a gym needs, nothing it doesn't.
                            </h2>
                            <p className="mt-4 text-zinc-400">
                                From the front door to the monthly invoice —
                                designed for Malawian gyms, built for real
                                operations.
                            </p>
                        </div>
                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                            {features.map((f) => (
                                <div
                                    key={f.title}
                                    className="group rounded-2xl border border-white/10 bg-zinc-900 p-6 transition hover:border-lime-400/40 hover:bg-zinc-800/60"
                                >
                                    <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-lime-400/10 text-lime-400 transition group-hover:bg-lime-400 group-hover:text-zinc-950">
                                        <svg
                                            className="h-5 w-5"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="1.6"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        >
                                            {f.icon}
                                        </svg>
                                    </div>
                                    <h3 className="text-base font-bold">
                                        {f.title}
                                    </h3>
                                    <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                                        {f.body}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* How it works */}
                <section id="how" className="border-t border-white/10">
                    <div className="mx-auto max-w-7xl px-6 py-20">
                        <div className="mb-12 max-w-2xl">
                            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-lime-400">
                                How it works
                            </p>
                            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                                Live in three steps.
                            </h2>
                        </div>
                        <div className="grid gap-6 md:grid-cols-3">
                            {steps.map((s) => (
                                <div
                                    key={s.step}
                                    className="relative rounded-2xl border border-white/10 bg-zinc-900/50 p-7"
                                >
                                    <span className="text-4xl font-extrabold text-lime-400/25">
                                        {s.step}
                                    </span>
                                    <h3 className="mt-3 text-lg font-bold">
                                        {s.title}
                                    </h3>
                                    <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                                        {s.body}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* CTA */}
                <section className="border-t border-white/10">
                    <div className="mx-auto max-w-7xl px-6 py-20">
                        <div className="relative overflow-hidden rounded-3xl border border-lime-400/20 bg-gradient-to-br from-lime-400/15 via-zinc-900 to-zinc-900 px-8 py-14 text-center sm:px-16">
                            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                                Ready to run a tighter gym?
                            </h2>
                            <p className="mx-auto mt-4 max-w-xl text-zinc-400">
                                Sign in with your staff or member account to
                                get started — or ask the front desk for
                                credentials.
                            </p>
                            <Link
                                href={route('login')}
                                className="mt-8 inline-block rounded-xl bg-lime-400 px-8 py-3.5 text-sm font-bold text-zinc-950 shadow-lg shadow-lime-400/20 transition hover:bg-lime-300"
                            >
                                Go to sign in
                            </Link>
                        </div>
                    </div>
                </section>

                {/* Footer */}
                <footer className="border-t border-white/10 py-8">
                    <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 text-sm text-zinc-500 sm:flex-row">
                        <div className="flex items-center gap-2">
                            <BrandMark className="h-4 w-4 text-lime-400" />
                            <span>
                                {gymName} · Gym Management System
                            </span>
                        </div>
                        <p>
                            Built for {gym?.currency || 'MWK'} · Africa/Blantyre
                        </p>
                    </div>
                </footer>
            </div>
        </>
    );
}
