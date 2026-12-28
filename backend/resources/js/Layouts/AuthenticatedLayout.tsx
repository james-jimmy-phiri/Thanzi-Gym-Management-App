import { Avatar } from '@/Components/Avatar';
import BrandMark from '@/Components/BrandMark';
import Dropdown from '@/Components/Dropdown';
import { AppNotification, PageProps } from '@/types';
import { Link, router, usePage } from '@inertiajs/react';
import {
    FormEvent,
    PropsWithChildren,
    ReactNode,
    useEffect,
    useMemo,
    useState,
} from 'react';
import { useAppearance } from '@/theme';

interface NavChild {
    name: string;
    label: string;
}

interface NavSection {
    key: string;
    label: string;
    icon: string;
    children: NavChild[];
}

interface StandaloneItem {
    name: string;
    label: string;
    icon: string;
}

const COLLAPSED_KEY = 'gym-sidebar-collapsed';

export default function Authenticated({
    header,
    children,
}: PropsWithChildren<{ header?: ReactNode }>) {
    const page = usePage<PageProps>();
    const user = page.props.auth.user;
    const flash = page.props.flash;
    const gym = page.props.gym;
    const roles = useMemo(
        () => user?.roles ?? (user?.role ? [user.role] : []),
        [user],
    );
    const { mode, setMode } = useAppearance();

    const [mobileOpen, setMobileOpen] = useState(false);
    const [searchQ, setSearchQ] = useState('');
    const [collapsed, setCollapsed] = useState(
        () => localStorage.getItem(COLLAPSED_KEY) === '1',
    );
    const [expanded, setExpanded] = useState<Record<string, boolean>>({});

    useEffect(() => {
        document.body.style.overflow = mobileOpen ? 'hidden' : '';
        return () => {
            document.body.style.overflow = '';
        };
    }, [mobileOpen]);

    // Close the mobile drawer after navigation
    useEffect(() => {
        setMobileOpen(false);
    }, [page.url]);

    const toggleCollapsed = () => {
        setCollapsed((prev) => {
            const next = !prev;
            localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0');
            return next;
        });
    };

    const can = (...allowed: string[]) =>
        roles.some((r) => allowed.includes(r));

    const sections: NavSection[] = useMemo(
        () => [
            {
                key: 'members_plans',
                label: 'Members & Plans',
                icon: 'groups',
                children: [
                    ...(can('admin', 'owner', 'manager', 'reception', 'auditor')
                        ? [{ name: 'members.index', label: 'Members' }]
                        : []),
                    ...(can('admin', 'owner', 'manager', 'reception', 'auditor')
                        ? [{ name: 'plans.index', label: 'Membership Plans' }]
                        : []),
                    ...(can('admin', 'owner', 'manager', 'reception', 'auditor')
                        ? [{ name: 'subscriptions.index', label: 'Subscriptions' }]
                        : []),
                ],
            },
            {
                key: 'access_attendance',
                label: 'Access & Attendance',
                icon: 'fact_check',
                children: [
                    ...(can('admin', 'owner', 'manager', 'reception', 'trainer')
                        ? [{ name: 'access.checkin', label: 'Check-in Desk' }]
                        : []),
                    ...(can('admin', 'owner', 'manager', 'trainer')
                        ? [{ name: 'attendance.index', label: 'Attendance' }]
                        : []),
                    ...(can('admin', 'owner', 'manager', 'trainer')
                        ? [{ name: 'progress.index', label: 'Progress' }]
                        : []),
                ],
            },
            {
                key: 'finance',
                label: 'Billing & Invoicing',
                icon: 'account_balance_wallet',
                children:
                    can('admin', 'owner', 'manager', 'reception', 'cashier', 'auditor')
                        ? [
                              { name: 'invoices.index', label: 'Invoices' },
                              { name: 'payments.index', label: 'Payments' },
                              { name: 'messages.index', label: 'Messages' },
                              { name: 'messages.motivation', label: 'Motivation' },
                          ]
                        : [],
            },
            {
                key: 'classes_trainers',
                label: 'Classes & Trainers',
                icon: 'sports_martial_arts',
                children: [
                    ...(can('admin', 'owner', 'manager', 'reception', 'trainer', 'member')
                        ? [{ name: 'bookings.index', label: roles.includes('member') ? 'My Bookings' : 'Appointments & Bookings' }]
                        : []),
                    ...(can('admin', 'owner', 'manager', 'reception', 'trainer', 'member')
                        ? [{ name: 'classes.index', label: 'Classes Schedule' }]
                        : []),
                    ...(can('admin', 'owner', 'manager', 'reception', 'trainer', 'member')
                        ? [{ name: 'classes.aerobics', label: 'Aerobics' }]
                        : []),
                    ...(can('admin', 'owner', 'manager', 'reception', 'trainer', 'member')
                        ? [{ name: 'trainers.index', label: 'Trainers' }]
                        : []),
                ],
            },
            {
                key: 'system',
                label: 'System',
                icon: 'settings_system_daydream',
                children: [
                    ...(can('admin', 'owner', 'manager')
                        ? [{ name: 'staff.index', label: 'Staff & Users' }]
                        : []),
                    ...(can('admin', 'owner', 'manager', 'auditor')
                        ? [{ name: 'logs.index', label: 'Activity Logs' }]
                        : []),
                    ...(can('admin', 'owner')
                        ? [{ name: 'access.roles', label: 'Roles & Permissions' }]
                        : []),
                    ...(can('admin', 'owner')
                        ? [{ name: 'system.index', label: 'System & Backups' }]
                        : []),
                    ...(can('admin', 'owner')
                        ? [{ name: 'settings.edit', label: 'Settings' }]
                        : []),
                    { name: 'about', label: 'About' },
                ],
            },
            {
                key: 'management',
                label: 'Management',
                icon: 'admin_panel_settings',
                children: [
                    ...(can('admin', 'owner', 'manager', 'auditor')
                        ? [{ name: 'reports.index', label: 'Reports' }]
                        : []),
                ],
            },
        ].filter((s) => s.children.length > 0),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [roles],
    );

    const isMember = roles.includes('member');

    const standalone: StandaloneItem[] = [
        isMember
            ? { name: 'me.show', label: 'Dashboard', icon: 'dashboard' }
            : { name: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
    ];

    const routePatterns: Record<string, string> = {
        dashboard: 'dashboard',
        'me.show': 'me.*',
        'attendance.index': 'attendance.*',
        'access.checkin': 'access.checkin',
        'members.index': 'members.*',
        'plans.index': 'plans.*',
        'subscriptions.index': 'subscriptions.*',
        'progress.index': 'progress.*',
        'invoices.index': 'invoices.*',
        'payments.index': 'payments.*',
        'messages.index': 'messages.*',
        'messages.motivation': 'messages.*',
        'reports.index': 'reports.*',
        'staff.index': 'staff.*',
        'logs.index': 'logs.*',
        'access.roles': 'access.roles',
        'system.index': 'system.*',
        'about': 'about',
        'bookings.index': 'bookings.*',
        'classes.index': 'classes.index',
        'classes.aerobics': 'classes.aerobics',
        'trainers.index': 'trainers.*',
        'settings.edit': 'settings.*',
    };

    const isActive = (name: string) => {
        const pattern = routePatterns[name] ?? name;
        try {
            return !!route().current(pattern);
        } catch {
            return false;
        }
    };

    const isOpen = (key: string) =>
        expanded[key] ?? true;

    const toggleSection = (key: string) =>
        setExpanded((prev) => ({ ...prev, [key]: !isOpen(key) }));

    const gymName = gym?.name ?? 'Aerobics & Fitness Center';
    const initials = (user?.name ?? 'U')
        .split(' ')
        .map((part: string) => part[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

    // Breadcrumb for pages that don't supply a custom header
    const crumb = useMemo(() => {
        const flat = [
            ...standalone.map((i) => ({ ...i, section: null as string | null })),
            ...sections.flatMap((s) =>
                s.children.map((c) => ({ ...c, section: s.label })),
            ),
        ];
        const current = flat.find((i) => isActive(i.name));
        if (!current) return null;
        return { section: current.section, page: current.label };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page.url, roles]);

    const cycleMode = () => {
        setMode(mode === 'light' ? 'dark' : mode === 'dark' ? 'system' : 'light');
    };

    const notifications: AppNotification[] = page.props.notifications ?? [];
    const canScan = can('admin', 'owner', 'manager', 'trainer');
    const canSearchMembers = can('admin', 'owner', 'manager', 'reception', 'auditor');

    const topIconBtn =
        'relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-variant transition-colors duration-150 hover:bg-surface-low hover:text-ink dark:text-night-variant dark:hover:bg-night-700 dark:hover:text-night-ink';

    const submitSearch = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        router.get(
            route('members.index'),
            { q: searchQ || undefined, status: 'all' },
            { preserveState: true, replace: true },
        );
    };

    const iconBtn =
        'inline-flex items-center justify-center p-1 text-ink-variant transition-colors duration-150 hover:text-ink dark:text-night-variant dark:hover:text-night-ink';

    const toneDot: Record<string, string> = {
        amber: 'bg-amber-500',
        red: 'bg-red-500',
        violet: 'bg-violet-500',
    };

    const renderNav = (compact: boolean) => (
        <>
            {/* Brand */}
            <div
                className={`flex items-center pb-5 pt-5 ${
                    compact ? 'justify-center px-2' : 'gap-1.5 px-5'
                }`}
            >
                <BrandMark className="h-5 w-5 shrink-0 text-brand dark:text-night-primary" />
                {!compact && (
                    <>
                        <span className="truncate font-headline text-headline-md font-normal tracking-tight text-ink-variant dark:text-night-variant">
                            {gymName}
                        </span>
                        <button
                            type="button"
                            onClick={() => setMobileOpen(false)}
                            className="ml-auto rounded p-1 text-ink-variant hover:bg-surface-low hover:text-ink dark:hover:bg-night-600 lg:hidden"
                            aria-label="Close menu"
                        >
                            <span className="material-symbols-outlined text-[18px]">
                                close
                            </span>
                        </button>
                    </>
                )}
            </div>

            {/* Nav */}
            <nav
                aria-label="Main navigation"
                className={`min-h-0 flex-1 space-y-0.5 overflow-y-auto overflow-x-hidden pb-4 ${
                    compact ? 'px-1.5' : 'px-2'
                }`}
            >
                {standalone.map((item) => {
                    const active = isActive(item.name);
                    return (
                        <Link
                            key={item.name}
                            href={route(item.name)}
                            title={compact ? item.label : undefined}
                            className={`flex items-center rounded transition-colors duration-150 ${
                                compact
                                    ? 'justify-center px-0 py-2'
                                    : 'gap-3 px-3 py-1.5'
                            } ${
                                active
                                    ? 'font-semibold text-brand dark:text-night-primary'
                                    : 'text-ink-variant hover:bg-surface-low hover:text-ink dark:text-night-variant dark:hover:bg-night-600 dark:hover:text-night-ink'
                            }`}
                        >
                            <span
                                className="material-symbols-outlined text-[17px]"
                                style={
                                    active
                                        ? { fontVariationSettings: "'FILL' 1" }
                                        : undefined
                                }
                            >
                                {item.icon}
                            </span>
                            {!compact && (
                                <span className="font-label text-label-sm uppercase tracking-wider">
                                    {item.label}
                                </span>
                            )}
                        </Link>
                    );
                })}

                {sections.map((section) => {
                    const open = isOpen(section.key);
                    const sectionActive = section.children.some((c) =>
                        isActive(c.name),
                    );

                    if (compact) {
                        return (
                            <div key={section.key} className="group relative">
                                <Link
                                    href={route(section.children[0].name)}
                                    title={section.label}
                                    className={`flex items-center justify-center rounded px-0 py-2 transition-colors duration-150 ${
                                        sectionActive
                                            ? 'font-semibold text-brand dark:text-night-primary'
                                            : 'text-ink-variant hover:bg-surface-low hover:text-ink dark:text-night-variant dark:hover:bg-night-600 dark:hover:text-night-ink'
                                    }`}
                                >
                                    <span
                                        className="material-symbols-outlined text-[17px]"
                                        style={
                                            sectionActive
                                                ? {
                                                      fontVariationSettings:
                                                          "'FILL' 1",
                                                  }
                                                : undefined
                                        }
                                    >
                                        {section.icon}
                                    </span>
                                </Link>
                                {/* Flyout on hover */}
                                <div className="invisible absolute left-full top-0 z-50 ml-1 w-44 rounded-md border border-line bg-white py-1.5 opacity-0 shadow-lg transition-opacity duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 dark:border-night-line dark:bg-night-700">
                                    <p className="px-3 pb-1 pt-0.5 font-label text-label-sm uppercase tracking-wider text-outline dark:text-night-variant">
                                        {section.label}
                                    </p>
                                    {section.children.map((child) => {
                                        const active = isActive(child.name);
                                        return (
                                            <Link
                                                key={child.name}
                                                href={route(child.name)}
                                                className={`block px-3 py-1.5 font-label text-label-sm uppercase tracking-wider transition-colors ${
                                                    active
                                                        ? 'font-semibold text-ink dark:text-night-ink'
                                                        : 'text-ink-variant hover:bg-surface-low hover:text-ink dark:text-night-variant dark:hover:bg-night-600 dark:hover:text-night-ink'
                                                }`}
                                            >
                                                {child.label}
                                            </Link>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    }

                    return (
                        <div key={section.key}>
                            <button
                                type="button"
                                onClick={() => toggleSection(section.key)}
                                className={`flex w-full items-center gap-3 rounded px-3 py-1.5 text-left transition-colors duration-150 ${
                                    sectionActive
                                        ? 'font-semibold text-brand dark:text-night-primary'
                                        : 'text-ink-variant hover:bg-surface-low hover:text-ink dark:text-night-variant dark:hover:bg-night-600 dark:hover:text-night-ink'
                                }`}
                                aria-expanded={open}
                            >
                                <span
                                    className="material-symbols-outlined text-[17px]"
                                    style={
                                        sectionActive
                                            ? { fontVariationSettings: "'FILL' 1" }
                                            : undefined
                                    }
                                >
                                    {section.icon}
                                </span>
                                <span className="font-label text-label-sm uppercase tracking-wider">
                                    {section.label}
                                </span>
                                <span
                                    className={`material-symbols-outlined ml-auto text-[16px] transition-transform duration-150 ${open ? '' : '-rotate-90'}`}
                                >
                                    expand_more
                                </span>
                            </button>
                            {open && (
                                <div className="ml-5 mt-0.5 space-y-0.5 border-l border-line py-0.5 pl-3 dark:border-night-line">
                                    {section.children.map((child) => {
                                        const active = isActive(child.name);
                                        return (
                                            <Link
                                                key={child.name}
                                                href={route(child.name)}
                                                className={`block whitespace-nowrap rounded-md px-2.5 py-1.5 transition-colors duration-150 ${
                                                    active
                                                        ? 'bg-brand/10 font-semibold text-brand dark:bg-night-primary/15 dark:text-night-primary'
                                                        : 'text-ink-variant hover:bg-surface-low hover:text-ink dark:text-night-variant dark:hover:bg-night-600/60 dark:hover:text-night-ink'
                                                }`}
                                            >
                                                <span className="font-label text-[11px] uppercase tracking-wider">
                                                    {child.label}
                                                </span>
                                            </Link>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    );
                })}
            </nav>

            {/* Bottom utilities */}
            <div
                className={`flex items-center border-t border-line px-2 py-3 dark:border-night-line ${
                    compact ? 'flex-col gap-1' : 'justify-between px-4'
                }`}
            >
                <button
                    type="button"
                    onClick={cycleMode}
                    aria-label={`Theme: ${mode}`}
                    title={`Theme: ${mode}`}
                    className={iconBtn}
                >
                    <span className="material-symbols-outlined text-[18px]">
                        {mode === 'dark' ? 'dark_mode' : 'light_mode'}
                    </span>
                </button>
                <Link
                    href={route('profile.edit')}
                    aria-label="Profile"
                    title="Profile"
                    className={iconBtn}
                >
                    <span className="material-symbols-outlined text-[18px]">
                        person_outline
                    </span>
                </Link>
                <button
                    type="button"
                    onClick={() => router.post(route('logout'))}
                    aria-label="Log out"
                    title="Log out"
                    className={iconBtn}
                >
                    <span className="material-symbols-outlined text-[18px]">
                        logout
                    </span>
                </button>
                {!compact && (
                    <button
                        type="button"
                        onClick={toggleCollapsed}
                        aria-label="Collapse sidebar"
                        title="Collapse sidebar"
                        className={`${iconBtn} hidden lg:inline-flex`}
                    >
                        <span className="material-symbols-outlined text-[18px]">
                            left_panel_close
                        </span>
                    </button>
                )}
            </div>
        </>
    );

    return (
        <div className="flex min-h-screen bg-white dark:bg-night-900">
            {/* Desktop sidebar */}
            <aside
                className={`sticky top-0 hidden h-screen shrink-0 select-none flex-col justify-between border-r border-line bg-canvas transition-[width] duration-200 dark:border-night-line dark:bg-night-800 lg:flex ${
                    collapsed ? 'w-[64px]' : 'w-[228px]'
                }`}
            >
                {renderNav(collapsed)}
                {collapsed && (
                    <button
                        type="button"
                        onClick={toggleCollapsed}
                        aria-label="Expand sidebar"
                        title="Expand sidebar"
                        className="absolute -right-3 top-20 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-line bg-white text-ink-variant shadow-sm transition-colors hover:text-ink dark:border-night-line dark:bg-night-700 dark:text-night-variant dark:hover:text-night-ink"
                    >
                        <span className="material-symbols-outlined text-[14px]">
                            left_panel_open
                        </span>
                    </button>
                )}
            </aside>

            {/* Mobile sidebar */}
            {mobileOpen && (
                <div className="fixed inset-0 z-50 lg:hidden">
                    <div
                        className="absolute inset-0 bg-black/40"
                        onClick={() => setMobileOpen(false)}
                    />
                    <aside className="absolute inset-y-0 left-0 flex w-64 flex-col justify-between border-r border-line bg-canvas dark:border-night-line dark:bg-night-800">
                        {renderNav(false)}
                    </aside>
                </div>
            )}

            {/* Main workspace */}
            <main className="flex min-w-0 flex-1 flex-col">
                {/* Top bar */}
                <header className="sticky top-0 z-30 flex h-12 items-center gap-2 border-b border-line bg-white/90 px-3 backdrop-blur sm:gap-3 sm:px-5 dark:border-night-line dark:bg-night-900/90">
                    {/* Far left: collapse (desktop) / menu (mobile) + search */}
                    <button
                        type="button"
                        onClick={toggleCollapsed}
                        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                        className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-variant transition-colors hover:bg-surface-low hover:text-ink dark:text-night-variant dark:hover:bg-night-700 dark:hover:text-night-ink lg:inline-flex"
                    >
                        <span className="material-symbols-outlined text-[20px]">
                            {collapsed ? 'left_panel_open' : 'left_panel_close'}
                        </span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setMobileOpen(true)}
                        aria-label="Open menu"
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-variant transition-colors hover:bg-surface-low hover:text-ink dark:text-night-variant dark:hover:bg-night-700 dark:hover:text-night-ink lg:hidden"
                    >
                        <span className="material-symbols-outlined text-[20px]">
                            menu
                        </span>
                    </button>

                    {canSearchMembers && (
                        <form
                            onSubmit={submitSearch}
                            className="flex h-9 min-w-0 max-w-xs flex-1 items-center gap-2 rounded-md border border-line bg-canvas px-2.5 dark:border-night-line dark:bg-night-800"
                        >
                            <span className="material-symbols-outlined shrink-0 text-[16px] text-outline dark:text-night-variant">
                                search
                            </span>
                            <input
                                type="search"
                                value={searchQ}
                                onChange={(e) => setSearchQ(e.target.value)}
                                placeholder="Search clients..."
                                aria-label="Search clients"
                                className="w-full border-0 bg-transparent text-body-sm text-ink placeholder:text-ink-variant focus:ring-0 dark:bg-transparent dark:text-night-ink dark:placeholder:text-night-variant"
                            />
                        </form>
                    )}
                    <div className="flex-1" />

                    {/* Right side: QR scan, theme, notifications, profile */}
                    {canScan && (
                        <Link
                            href={route('attendance.index')}
                            title="Scan / Check-in"
                            aria-label="Scan / Check-in"
                            className={topIconBtn}
                        >
                            <span className="material-symbols-outlined text-[20px]">
                                qr_code_scanner
                            </span>
                        </Link>
                    )}

                    <button
                        type="button"
                        onClick={cycleMode}
                        title={`Theme: ${mode}`}
                        aria-label={`Theme: ${mode}`}
                        className={topIconBtn}
                    >
                        <span className="material-symbols-outlined text-[20px]">
                            {mode === 'dark' ? 'dark_mode' : 'light_mode'}
                        </span>
                    </button>

                    <Dropdown>
                        <Dropdown.Trigger>
                            <button
                                type="button"
                                aria-label="Notifications"
                                title="Notifications"
                                className={topIconBtn}
                            >
                                <span className="material-symbols-outlined text-[20px]">
                                    notifications
                                </span>
                                {notifications.length > 0 && (
                                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-alert px-1 text-[9px] font-bold leading-none text-white">
                                        {notifications.length}
                                    </span>
                                )}
                            </button>
                        </Dropdown.Trigger>
                        <Dropdown.Content contentClasses="w-72 py-0 bg-white dark:bg-night-700">
                            <p className="border-b border-line px-4 py-2.5 font-label text-label-sm uppercase tracking-wider text-ink-variant dark:border-night-line dark:text-night-variant">
                                Notifications
                            </p>
                            {notifications.length === 0 ? (
                                <p className="px-4 py-6 text-center text-body-sm text-ink-variant dark:text-night-variant">
                                    You&apos;re all caught up.
                                </p>
                            ) : (
                                <div className="max-h-80 overflow-y-auto py-1">
                                    {notifications.map((n, i) => (
                                        <Link
                                            key={i}
                                            href={n.href}
                                            className="flex items-start gap-3 px-4 py-2.5 transition-colors hover:bg-surface-low dark:hover:bg-night-600"
                                        >
                                            <span
                                                className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${toneDot[n.tone] ?? 'bg-brand'}`}
                                            />
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate text-body-sm font-medium text-ink dark:text-night-ink">
                                                    {n.label}
                                                </span>
                                                <span className="block text-body-sm text-ink-variant dark:text-night-variant">
                                                    {n.detail}
                                                </span>
                                            </span>
                                            <span className="material-symbols-outlined shrink-0 text-[16px] text-outline dark:text-night-variant">
                                                chevron_right
                                            </span>
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </Dropdown.Content>
                    </Dropdown>

                    <Dropdown>
                        <Dropdown.Trigger>
                            <button
                                type="button"
                                className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-1.5 transition-colors hover:bg-surface-low dark:hover:bg-night-700 sm:pr-2"
                            >
                                <Avatar
                                    src={user?.avatar_url}
                                    name={user?.name}
                                    size="xs"
                                />
                                <span className="hidden text-left lg:block">
                                    <span className="block text-body-sm font-semibold leading-tight text-ink dark:text-night-ink">
                                        {user?.name}
                                    </span>
                                    <span className="block text-[10px] capitalize leading-tight text-ink-variant dark:text-night-variant">
                                        {roles.join(' · ')}
                                    </span>
                                </span>
                                <svg
                                    viewBox="0 0 20 20"
                                    className="hidden h-4 w-4 text-ink-variant dark:text-night-variant lg:block"
                                    fill="currentColor"
                                >
                                    <path
                                        fillRule="evenodd"
                                        d="M5.3 7.3a1 1 0 011.4 0L10 10.6l3.3-3.3a1 1 0 111.4 1.4l-4 4a1 1 0 01-1.4 0l-4-4a1 1 0 010-1.4z"
                                        clipRule="evenodd"
                                    />
                                </svg>
                            </button>
                        </Dropdown.Trigger>
                        <Dropdown.Content contentClasses="w-52 py-1.5 bg-white dark:bg-night-700">
                            <div className="border-b border-line px-4 py-2.5 dark:border-night-line">
                                <p className="text-body-sm font-semibold text-ink dark:text-night-ink">
                                    {user?.name}
                                </p>
                                <p className="truncate text-body-sm text-ink-variant dark:text-night-variant">
                                    {user?.email}
                                </p>
                            </div>
                            <Dropdown.Link
                                href={route('profile.edit')}
                                className="text-ink-variant hover:bg-surface-low hover:text-ink dark:text-night-variant dark:hover:bg-night-600 dark:hover:text-night-ink"
                            >
                                Profile
                            </Dropdown.Link>
                            <Dropdown.Link
                                href={route('logout')}
                                method="post"
                                as="button"
                                className="text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                            >
                                Log out
                            </Dropdown.Link>
                        </Dropdown.Content>
                    </Dropdown>
                </header>

                {/* Header band */}
                {(header || crumb) && (
                    <header className="flex items-center justify-between gap-4 px-4 pb-4 pt-6 sm:px-8">
                        {header ?? (
                            <div className="flex items-center gap-2">
                                {crumb?.section && (
                                    <>
                                        <span className="font-headline text-headline-sm font-normal uppercase tracking-wide text-ink-variant dark:text-night-variant">
                                            {crumb.section}
                                        </span>
                                        <span className="material-symbols-outlined text-[16px] text-outline dark:text-night-line">
                                            chevron_right
                                        </span>
                                    </>
                                )}
                                <h1 className="font-headline text-headline-sm font-semibold uppercase tracking-wide text-ink dark:text-night-ink">
                                    {crumb?.page ?? gymName}
                                </h1>
                            </div>
                        )}
                    </header>
                )}

                {(flash?.success || flash?.error) && (
                    <div className="px-4 sm:px-8">
                        <div
                            className={`mb-4 rounded border px-3.5 py-2.5 text-body-sm ${
                                flash.success
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300'
                                    : 'border-red-200 bg-red-50 text-red-800 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300'
                            }`}
                        >
                            {flash.success ?? flash.error}
                        </div>
                    </div>
                )}

                <div className="flex-1">{children}</div>
            </main>
        </div>
    );
}
