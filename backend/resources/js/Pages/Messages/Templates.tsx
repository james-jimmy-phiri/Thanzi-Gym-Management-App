import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import StatusBadge from '@/Components/StatusBadge';
import TextInput from '@/Components/TextInput';
import { PageProps } from '@/types';
import { Head, useForm } from '@inertiajs/react';
import { FormEvent, useState } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
type TemplatesProps = PageProps<{
    templates: any[];
}>;

const types = ['invoice', 'receipt', 'progress_report', 'welcome', 'reminder', 'motivational'];
const channels = ['whatsapp', 'sms', 'email'];

function TemplateForm({ template, onDone }: { template?: any; onDone?: () => void }) {
    const form = useForm({
        type: template?.type ?? 'invoice',
        channel: template?.channel ?? 'whatsapp',
        language: template?.language ?? 'en',
        name: template?.name ?? '',
        content: template?.content ?? '',
        is_active: template?.is_active ?? true,
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (template) {
            form.put(route('messages.templates.update', template.id), {
                preserveScroll: true,
                onSuccess: onDone,
            });
        } else {
            form.post(route('messages.templates.store'), {
                preserveScroll: true,
                onSuccess: () => form.reset(),
            });
        }
    };

    return (
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
                <InputLabel value="Type" />
                <select
                    className="mt-1 w-full rounded-md border-gray-300 text-sm"
                    value={form.data.type}
                    onChange={(e) => form.setData('type', e.target.value)}
                >
                    {types.map((type) => (
                        <option key={type} value={type}>
                            {type.replaceAll('_', ' ')}
                        </option>
                    ))}
                </select>
            </div>
            <div>
                <InputLabel value="Channel" />
                <select
                    className="mt-1 w-full rounded-md border-gray-300 text-sm"
                    value={form.data.channel}
                    onChange={(e) => form.setData('channel', e.target.value)}
                >
                    {channels.map((channel) => (
                        <option key={channel} value={channel}>
                            {channel}
                        </option>
                    ))}
                </select>
            </div>
            <div>
                <InputLabel value="Language" />
                <TextInput
                    className="mt-1 w-full"
                    value={form.data.language}
                    onChange={(e) => form.setData('language', e.target.value)}
                />
            </div>
            <div>
                <InputLabel value="Name" />
                <TextInput
                    className="mt-1 w-full"
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                />
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
                <InputLabel value="Content" />
                <textarea
                    className="mt-1 w-full rounded-md border-gray-300 font-mono text-sm"
                    rows={4}
                    value={form.data.content}
                    onChange={(e) => form.setData('content', e.target.value)}
                />
                <p className="mt-1 text-xs text-gray-500">
                    Placeholders: {'{name}'}, {'{invoice_number}'}, {'{amount}'}, {'{due_date}'}, {'{receipt_number}'}, {'{gym_name}'}
                </p>
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700">
                <input
                    type="checkbox"
                    checked={form.data.is_active}
                    onChange={(e) => form.setData('is_active', e.target.checked)}
                />
                Active
            </label>
            <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
                <PrimaryButton disabled={form.processing}>
                    {template ? 'Save template' : 'Create template'}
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

function TemplateCard({ template }: { template: any }) {
    const [editing, setEditing] = useState(false);

    return (
        <div className="rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200">
            {editing ? (
                <TemplateForm template={template} onDone={() => setEditing(false)} />
            ) : (
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold text-gray-900">{template.name}</h3>
                            <StatusBadge status={template.is_active ? 'active' : 'inactive'} />
                            <span className="rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-600">
                                {template.type} · {template.channel}
                            </span>
                        </div>
                        <p className="mt-2 whitespace-pre-wrap text-sm text-gray-700">
                            {template.content}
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

export default function MessageTemplates({ templates }: TemplatesProps) {
    return (
        <AuthenticatedLayout
            header={
                <div className="flex items-center justify-between">
                    <h2 className="font-headline text-headline-sm uppercase tracking-wide text-ink dark:text-night-ink">
                        Message templates
                    </h2>
                    <a
                        href={route('messages.index')}
                        className="text-sm text-gray-600 hover:underline"
                    >
                        ← Message log
                    </a>
                </div>
            }
        >
            <Head title="Message templates" />

            <div className="py-8">
                <div className="mx-auto max-w-7xl space-y-5 px-4 sm:px-6 lg:px-8">
                    <div className="rounded-lg bg-white p-5 shadow-sm ring-1 ring-gray-200">
                        <h3 className="mb-4 font-semibold text-gray-900">New template</h3>
                        <TemplateForm />
                    </div>
                    <div className="space-y-3">
                        {templates.length === 0 && (
                            <div className="rounded-lg bg-white p-8 text-center text-gray-500 shadow-sm ring-1 ring-gray-200">
                                No templates configured.
                            </div>
                        )}
                        {templates.map((template) => (
                            <TemplateCard key={template.id} template={template} />
                        ))}
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
