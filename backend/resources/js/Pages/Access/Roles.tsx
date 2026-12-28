import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import InputError from '@/Components/InputError';
import PrimaryButton from '@/Components/PrimaryButton';
import { PageProps } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';
import { useMemo, useState } from 'react';

interface PermissionRow {
    key: string;
    label: string;
    roles: string[];
}

type RolesProps = PageProps<{
    modules: Record<string, PermissionRow[]>;
    roles: Record<string, string>;
    superRoles: string[];
}>;

export default function RolesIndex({ modules, roles, superRoles }: RolesProps) {
    const { errors } = usePage().props as unknown as { errors?: Record<string, string> };
    const roleKeys = useMemo(() => Object.keys(roles), [roles]);
    const grantableRoles = roleKeys.filter((r) => !superRoles.includes(r));

    const [matrix, setMatrix] = useState<Record<string, string[]>>(() => {
        const initial: Record<string, string[]> = {};
        Object.values(modules).forEach((rows) =>
            rows.forEach((row) => {
                initial[row.key] = [...row.roles];
            }),
        );
        return initial;
    });
    const [processing, setProcessing] = useState(false);
    const [saved, setSaved] = useState(false);

    const toggle = (permission: string, role: string) => {
        setMatrix((prev) => {
            const current = prev[permission] ?? [];
            const next = current.includes(role)
                ? current.filter((r) => r !== role)
                : [...current, role];
            return { ...prev, [permission]: next };
        });
        setSaved(false);
    };

    const toggleModule = (rows: PermissionRow[], grant: boolean) => {
        setMatrix((prev) => {
            const next = { ...prev };
            rows.forEach((row) => {
                next[row.key] = grant
                    ? Array.from(new Set([...next[row.key], ...grantableRoles]))
                    : (next[row.key] ?? []).filter((r) => !grantableRoles.includes(r));
            });
            return next;
        });
        setSaved(false);
    };

    const save = () => {
        setProcessing(true);
        router.put(
            route('access.roles.update'),
            { permissions: matrix },
            {
                preserveScroll: true,
                onFinish: () => setProcessing(false),
                onSuccess: () => setSaved(true),
            },
        );
    };

    const moduleEntries = Object.entries(modules);

    return (
        <AuthenticatedLayout
            header={
                <h2 className="font-headline text-headline-sm uppercase tracking-wide text-ink dark:text-night-ink">
                    Roles &amp; permissions
                </h2>
            }
        >
            <Head title="Roles & Permissions" />

            <div className="py-8">
                <div className="mx-auto max-w-7xl space-y-4 px-4 sm:px-6 lg:px-8">
                    <div className="rounded-lg bg-white p-4 shadow-sm ring-1 ring-gray-200 dark:bg-night-800 dark:ring-night-line">
                        <p className="text-sm text-gray-600 dark:text-night-variant">
                            Tick which roles may <strong>view</strong>, <strong>create</strong>,{' '}
                            <strong>edit</strong> or <strong>delete</strong> within each area.{' '}
                            <strong>Administrator</strong> and <strong>Owner</strong> always have full
                            access. Members only appear where the portal needs it.
                        </p>
                    </div>

                    <div className="overflow-x-auto rounded-lg bg-white shadow-sm ring-1 ring-gray-200 dark:bg-night-800 dark:ring-night-line">
                        <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-night-line">
                            <thead className="bg-gray-50 dark:bg-night-900">
                                <tr>
                                    <th className="px-4 py-3 text-left font-semibold text-gray-700 dark:text-night-ink">
                                        Permission
                                    </th>
                                    {roleKeys.map((role) => (
                                        <th
                                            key={role}
                                            className="px-3 py-3 text-center font-semibold text-gray-700 dark:text-night-ink"
                                        >
                                            {roles[role]}
                                            {superRoles.includes(role) && (
                                                <span className="block text-[10px] font-normal uppercase text-gray-400">
                                                    full access
                                                </span>
                                            )}
                                        </th>
                                    ))}
                                    <th className="px-3 py-3 text-center font-semibold text-gray-700 dark:text-night-ink">
                                        Module
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-night-line">
                                {moduleEntries.map(([module, rows]) => (
                                    <ModuleRows
                                        key={module}
                                        module={module}
                                        rows={rows}
                                        roleKeys={roleKeys}
                                        grantableRoles={grantableRoles}
                                        superRoles={superRoles}
                                        matrix={matrix}
                                        onToggle={toggle}
                                        onToggleModule={toggleModule}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <InputError message={errors?.permissions} />

                    <div className="flex items-center justify-end gap-3">
                        {saved && (
                            <span className="text-sm text-green-600 dark:text-green-400">
                                Permissions saved.
                            </span>
                        )}
                        <PrimaryButton onClick={save} disabled={processing}>
                            {processing ? 'Saving…' : 'Save permissions'}
                        </PrimaryButton>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

function ModuleRows({
    module,
    rows,
    roleKeys,
    grantableRoles,
    superRoles,
    matrix,
    onToggle,
    onToggleModule,
}: {
    module: string;
    rows: PermissionRow[];
    roleKeys: string[];
    grantableRoles: string[];
    superRoles: string[];
    matrix: Record<string, string[]>;
    onToggle: (permission: string, role: string) => void;
    onToggleModule: (rows: PermissionRow[], grant: boolean) => void;
}) {
    const allChecked = rows.every((row) =>
        grantableRoles.every((r) => (matrix[row.key] ?? []).includes(r)),
    );

    return (
        <>
            <tr className="bg-gray-50/70 dark:bg-night-900/60">
                <td
                    colSpan={roleKeys.length + 2}
                    className="px-4 py-2 font-semibold uppercase tracking-wide text-gray-500 dark:text-night-variant"
                >
                    {module}
                    <button
                        type="button"
                        onClick={() => onToggleModule(rows, !allChecked)}
                        className="ml-3 text-xs font-medium normal-case text-brand hover:underline dark:text-night-primary"
                    >
                        {allChecked ? 'Clear module' : 'Grant module to all roles'}
                    </button>
                </td>
            </tr>
            {rows.map((row) => (
                <tr key={row.key} className="hover:bg-gray-50/60 dark:hover:bg-night-700/40">
                    <td className="px-4 py-2.5 text-gray-800 dark:text-night-ink">{row.label}</td>
                    {roleKeys.map((role) => {
                        const isSuper = superRoles.includes(role);
                        const checked = isSuper || (matrix[row.key] ?? []).includes(role);
                        return (
                            <td key={role} className="px-3 py-2.5 text-center">
                                <input
                                    type="checkbox"
                                    checked={checked}
                                    disabled={isSuper}
                                    onChange={() => onToggle(row.key, role)}
                                    className="h-4 w-4 rounded border-gray-300 text-brand focus:ring-brand disabled:opacity-40 dark:border-night-line"
                                    title={isSuper ? 'Administrator/Owner always have full access' : undefined}
                                />
                            </td>
                        );
                    })}
                    <td className="px-3 py-2.5">
                        <code className="rounded bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-500 dark:bg-night-700 dark:text-night-variant">
                            {row.key}
                        </code>
                    </td>
                </tr>
            ))}
        </>
    );
}
