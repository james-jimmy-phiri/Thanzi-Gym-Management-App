import BrandMark from '@/Components/BrandMark';
import { PageProps } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { PropsWithChildren } from 'react';

const highlights = [
    'QR, barcode and NFC member check-in',
    'Invoices, payments and WhatsApp receipts',
    'Progress tracking with trainer oversight',
    'Live dashboards and financial reports',
];

export default function Guest({ children }: PropsWithChildren) {
    const gym = usePage().props.gym as PageProps['gym'];
    const gymName = gym?.name || 'Aerobics & Fitness Center';

    return (
        <div className="grid min-h-screen bg-zinc-50 lg:grid-cols-[1.1fr_1fr]">
            <aside className="relative hidden overflow-hidden bg-zinc-950 p-12 text-white lg:flex lg:flex-col lg:justify-between xl:p-16">
                <div
                    className="pointer-events-none absolute inset-0 opacity-40"
                    style={{
                        background:
                            'radial-gradient(60rem 40rem at 10% -10%, rgba(163,230,53,0.25), transparent 60%), radial-gradient(50rem 35rem at 110% 110%, rgba(163,230,53,0.15), transparent 60%)',
                    }}
                />
                <div
                    className="pointer-events-none absolute inset-0 opacity-[0.07]"
                    style={{
                        backgroundImage:
                            'linear-gradient(rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.6) 1px, transparent 1px)',
                        backgroundSize: '56px 56px',
                    }}
                />

                <Link
                    href="/"
                    className="relative flex items-center gap-3 text-lg font-bold tracking-tight"
                >
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-lime-400 text-zinc-950">
                        <BrandMark className="h-6 w-6" />
                    </span>
                    {gymName}
                </Link>

                <div className="relative max-w-lg">
                    <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-lime-300">
                        Management Platform
                    </p>
                    <h1 className="text-4xl font-extrabold leading-tight tracking-tight xl:text-5xl">
                        Run your gym with{' '}
                        <span className="text-lime-400">clarity.</span>
                    </h1>
                    <p className="mt-4 text-base leading-relaxed text-zinc-400">
                        Attendance, billing, member progress and front-desk
                        operations — unified in one calm, modern workspace
                        built for gym teams.
                    </p>

                    <ul className="mt-8 space-y-3">
                        {highlights.map((item) => (
                            <li
                                key={item}
                                className="flex items-center gap-3 text-sm text-zinc-300"
                            >
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-lime-400/15 text-lime-300">
                                    <svg
                                        className="h-3.5 w-3.5"
                                        viewBox="0 0 20 20"
                                        fill="currentColor"
                                    >
                                        <path
                                            fillRule="evenodd"
                                            d="M16.7 5.3a1 1 0 010 1.4l-8 8a1 1 0 01-1.4 0l-4-4a1 1 0 111.4-1.4L8 12.6l7.3-7.3a1 1 0 011.4 0z"
                                            clipRule="evenodd"
                                        />
                                    </svg>
                                </span>
                                {item}
                            </li>
                        ))}
                    </ul>
                </div>

                <p className="relative text-xs text-zinc-500">
                    {gymName} · Member, trainer and staff portal
                </p>
            </aside>

            <main className="relative flex items-center justify-center px-6 py-12 sm:px-10">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-lime-100/60 to-transparent lg:hidden" />
                <div className="relative w-full max-w-md">
                    <div className="mb-8 flex items-center gap-3 lg:hidden">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-400 text-zinc-950">
                            <BrandMark className="h-5 w-5" />
                        </span>
                        <span className="text-lg font-bold tracking-tight text-zinc-900">
                            {gymName}
                        </span>
                    </div>
                    {children}
                </div>
            </main>
        </div>
    );
}
