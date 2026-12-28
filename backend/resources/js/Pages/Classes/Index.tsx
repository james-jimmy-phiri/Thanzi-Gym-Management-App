import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import ClassSchedule, { ClassScheduleProps } from '@/Components/Classes/ClassSchedule';
import { PageProps } from '@/types';
import { Head } from '@inertiajs/react';

export default function ClassesIndex(props: PageProps<ClassScheduleProps>) {
    return (
        <AuthenticatedLayout
            header={
                <div>
                    <h2 className="font-headline text-headline-sm font-semibold uppercase tracking-wide text-ink dark:text-night-ink">
                        Classes Schedule
                    </h2>
                    <p className="mt-0.5 text-body-sm text-ink-variant dark:text-night-variant">
                        Weekly timetable — book members into sessions
                    </p>
                </div>
            }
        >
            <Head title="Classes Schedule" />
            <div className="px-4 pb-10 sm:px-8">
                <ClassSchedule {...props} />
            </div>
        </AuthenticatedLayout>
    );
}
