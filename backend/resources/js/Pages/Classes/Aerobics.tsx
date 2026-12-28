import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import ClassSchedule, { ClassScheduleProps } from '@/Components/Classes/ClassSchedule';
import { PageProps } from '@/types';
import { Head } from '@inertiajs/react';
import { motion } from 'framer-motion';
import { Flame, Heart, Zap } from 'lucide-react';

const INFO = [
    { icon: Flame, title: 'Cardio conditioning', text: 'High-energy routines that burn calories and build endurance — perfect for weight management.' },
    { icon: Heart, title: 'All levels welcome', text: 'Every aerobics class offers modifications, so beginners and seasoned athletes can train together.' },
    { icon: Zap, title: 'Music-driven', text: 'Choreographed to curated playlists with professional instructors keeping the floor moving.' },
];

export default function AerobicsSchedule(props: PageProps<ClassScheduleProps>) {
    return (
        <AuthenticatedLayout
            header={
                <div>
                    <h2 className="font-headline text-headline-sm font-semibold uppercase tracking-wide text-ink dark:text-night-ink">
                        Aerobics
                    </h2>
                    <p className="mt-0.5 text-body-sm text-ink-variant dark:text-night-variant">
                        Dedicated aerobics timetable & booking
                    </p>
                </div>
            }
        >
            <Head title="Aerobics" />
            <div className="space-y-5 px-4 pb-10 sm:px-8">
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="grid gap-3 sm:grid-cols-3"
                >
                    {INFO.map((item) => (
                        <div
                            key={item.title}
                            className="flex items-start gap-3 rounded-xl border border-line bg-white p-4 shadow-sm dark:border-night-line dark:bg-night-800"
                        >
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-fuchsia-500/10 text-fuchsia-600 dark:bg-fuchsia-400/10 dark:text-fuchsia-300">
                                <item.icon className="h-5 w-5" />
                            </span>
                            <div>
                                <p className="text-body-sm font-semibold text-ink dark:text-night-ink">{item.title}</p>
                                <p className="mt-0.5 text-xs text-ink-variant dark:text-night-variant">{item.text}</p>
                            </div>
                        </div>
                    ))}
                </motion.div>
                <ClassSchedule {...props} />
            </div>
        </AuthenticatedLayout>
    );
}
