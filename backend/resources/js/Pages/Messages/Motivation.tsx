import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import StatusBadge from '@/Components/StatusBadge';
import TextInput from '@/Components/TextInput';
import { PageProps } from '@/types';
import { Head, router, useForm } from '@inertiajs/react';
import { FormEvent, useState } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
type MotivationProps = PageProps<{
    contents: any[];
}>;

function MotivationForm({ content, onDone }: { content?: any; onDone?: () => void }) {
    const form = useForm({
        title: content?.title ?? '',
        body: content?.body ?? '',
        category: content?.category ?? 'general',
        is_active: content?.is_active ?? true,
        image: null as File | null,
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        const options = {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: onDone,
        };
        if (content) {
            form.post(route('messages.motivation.update', content.id), options);
        } else {
            form.post(route('messages.motivation.store'), {
                ...options,
                onSuccess: () => {
                    form.reset();
                    onDone?.();
                },
            });
        }
    };

    return (
        <form onSubmit={submit} className="grid grid-cols-1 gap-3 rounded-lg border border-gray-200 p-4 dark:border-gray-700 md:grid-cols-2">
            <div>
                <InputLabel value="Title" />
                <TextInput
                    value={form.data.title}
                    onChange={(e) => form.setData('title', e.target.value)}
                    className="mt-1 w-full"
                    required
                />
                {form.errors.title && <p className="mt-1 text-xs text-red-500">{form.errors.title}</p>}
            </div>
            <div>
                <InputLabel value="Category" />
                <TextInput
                    value={form.data.category}
                    onChange={(e) => form.setData('category', e.target.value)}
                    className="mt-1 w-full"
                    placeholder="general"
                />
            </div>
            <div className="md:col-span-2">
                <InputLabel value="Message" />
                <textarea
                    value={form.data.body}
                    onChange={(e) => form.setData('body', e.target.value)}
                    className="mt-1 w-full rounded-md border-gray-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-800"
                    rows={3}
                    required
                />
                {form.errors.body && <p className="mt-1 text-xs text-red-500">{form.errors.body}</p>}
            </div>
            <div>
                <InputLabel value="Image (optional)" />
                <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => form.setData('image', e.target.files?.[0] ?? null)}
                    className="mt-1 w-full text-sm text-gray-600 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:text-indigo-700 hover:file:bg-indigo-100 dark:text-gray-300 dark:file:bg-gray-700 dark:file:text-gray-100"
                />
                {form.errors.image && <p className="mt-1 text-xs text-red-500">{form.errors.image}</p>}
            </div>
            <div className="flex items-end justify-between gap-4">
                <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
                    <input
                        type="checkbox"
                        checked={form.data.is_active}
                        onChange={(e) => form.setData('is_active', e.target.checked)}
                        className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    Active
                </label>
                <PrimaryButton type="submit" disabled={form.processing}>
                    {content ? 'Save changes' : 'Add item'}
                </PrimaryButton>
            </div>
        </form>
    );
}

export default function Motivation({ contents }: MotivationProps) {
    const [showForm, setShowForm] = useState(false);
    const [editing, setEditing] = useState<any>(null);

    const toggleActive = (item: any) => {
        router.patch(
            route('messages.motivation.update', item.id),
            { title: item.title, body: item.body, category: item.category, is_active: !item.is_active },
            { preserveScroll: true },
        );
    };

    const remove = (item: any) => {
        if (confirm(`Remove "${item.title}"? Members will no longer see it.`)) {
            router.delete(route('messages.motivation.destroy', item.id), { preserveScroll: true });
        }
    };

    return (
        <AuthenticatedLayout
            header={
                <div className="flex items-center justify-between">
                    <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-100">Motivational content</h2>
                    <button
                        type="button"
                        onClick={() => {
                            setEditing(null);
                            setShowForm((s) => !s);
                        }}
                        className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500"
                    >
                        {showForm ? 'Close form' : 'Add item'}
                    </button>
                </div>
            }
        >
            <Head title="Motivational content" />

            <div className="space-y-4">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                    These messages and images are shown randomly to members when they open the app.
                </p>

                {showForm && (
                    <MotivationForm
                        content={editing}
                        onDone={() => {
                            setShowForm(false);
                            setEditing(null);
                        }}
                    />
                )}

                {contents.length === 0 && (
                    <p className="rounded-lg border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">
                        No motivational items yet — add one above.
                    </p>
                )}

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {contents.map((item) => (
                        <div
                            key={item.id}
                            className="flex gap-3 rounded-lg border border-gray-200 p-4 dark:border-gray-700"
                        >
                            {item.image_url ? (
                                <img
                                    src={item.image_url}
                                    alt={item.title}
                                    className="h-16 w-16 rounded-md object-cover"
                                />
                            ) : (
                                <div className="flex h-16 w-16 items-center justify-center rounded-md bg-indigo-50 text-2xl text-indigo-500 dark:bg-gray-800">
                                    ♥
                                </div>
                            )}
                            <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                    <p className="truncate text-sm font-semibold text-gray-800 dark:text-gray-100">
                                        {item.title}
                                    </p>
                                    <StatusBadge status={item.is_active ? 'active' : 'inactive'} />
                                </div>
                                <p className="mt-1 line-clamp-2 text-xs text-gray-500 dark:text-gray-400">{item.body}</p>
                                <p className="mt-1 text-xs text-gray-400">{item.category}</p>
                                <div className="mt-2 flex gap-3 text-xs">
                                    <button
                                        type="button"
                                        onClick={() => toggleActive(item)}
                                        className="font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
                                    >
                                        {item.is_active ? 'Deactivate' : 'Activate'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditing(item);
                                            setShowForm(true);
                                        }}
                                        className="font-medium text-gray-600 hover:text-gray-500 dark:text-gray-300"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => remove(item)}
                                        className="font-medium text-red-600 hover:text-red-500"
                                    >
                                        Delete
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
