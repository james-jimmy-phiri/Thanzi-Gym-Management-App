import { AnimatePresence, motion } from 'framer-motion';
import { CalendarCheck, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { useMemo, useState } from 'react';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const toKey = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export interface CalendarDayInfo {
    status: string;
    session: string;
    source?: string | null;
    time?: string | null;
}

export default function AttendanceCalendar({
    attendedDates,
    lateDates = [],
    attendanceByDate = {},
}: {
    attendedDates: string[];
    lateDates?: string[];
    attendanceByDate?: Record<string, CalendarDayInfo>;
}) {
    const presentSet = useMemo(() => new Set(attendedDates), [attendedDates]);
    const lateSet = useMemo(() => new Set(lateDates), [lateDates]);
    const now = new Date();
    const todayKey = toKey(now);

    const [cursor, setCursor] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
    const [selectedKey, setSelectedKey] = useState<string | null>(null);

    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const isCurrentMonth = year === now.getFullYear() && month === now.getMonth();

    const monthLabel = cursor.toLocaleDateString('en-GB', {
        month: 'long',
        year: 'numeric',
    });

    const cells = useMemo(() => {
        const first = new Date(year, month, 1);
        const startOffset = (first.getDay() + 6) % 7;
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const list: (Date | null)[] = [];
        for (let i = 0; i < startOffset; i++) list.push(null);
        for (let d = 1; d <= daysInMonth; d++) list.push(new Date(year, month, d));
        while (list.length % 7 !== 0) list.push(null);
        return list;
    }, [year, month]);

    const monthCount = cells.filter((d) => {
        if (!d) return false;
        const key = toKey(d);
        return presentSet.has(key) || lateSet.has(key);
    }).length;

    const shift = (dir: number) => {
        setCursor(new Date(year, month + dir, 1));
        setSelectedKey(null);
    };

    const goToday = () => {
        setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
        setSelectedKey(todayKey);
    };

    const selectedInfo = selectedKey ? attendanceByDate[selectedKey] : null;
    const selectedLabel = selectedKey
        ? new Date(selectedKey + 'T12:00:00').toLocaleDateString('en-GB', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
          })
        : null;

    return (
        <div className="rounded-xl border border-line bg-white p-5 shadow-sm dark:border-night-line dark:bg-night-800">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                        Attendance calendar
                    </h3>
                    <p className="text-body-sm text-ink-variant dark:text-night-variant">
                        {monthLabel} ·{' '}
                        <strong className="tabular-nums text-emerald-600 dark:text-emerald-400">
                            {monthCount}
                        </strong>{' '}
                        visit{monthCount === 1 ? '' : 's'}
                    </p>
                </div>
                <div className="flex items-center gap-1">
                    {!isCurrentMonth && (
                        <button
                            type="button"
                            onClick={goToday}
                            className="mr-1 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-brand transition-colors hover:bg-brand/5 dark:border-night-line dark:text-night-primary"
                        >
                            Today
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => shift(-1)}
                        aria-label="Previous month"
                        className="rounded-lg p-2 text-ink-variant transition-colors hover:bg-surface-low hover:text-ink dark:text-night-variant dark:hover:bg-night-700 dark:hover:text-night-ink"
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                        type="button"
                        onClick={() => shift(1)}
                        aria-label="Next month"
                        className="rounded-lg p-2 text-ink-variant transition-colors hover:bg-surface-low hover:text-ink dark:text-night-variant dark:hover:bg-night-700 dark:hover:text-night-ink"
                    >
                        <ChevronRight className="h-4 w-4" />
                    </button>
                </div>
            </div>

            <div className="mb-2 grid grid-cols-7 gap-1.5">
                {WEEKDAYS.map((d) => (
                    <div
                        key={d}
                        className="py-1 text-center font-label text-[10px] font-semibold uppercase tracking-wider text-ink-variant dark:text-night-variant"
                    >
                        {d}
                    </div>
                ))}
            </div>

            <AnimatePresence mode="wait">
                <motion.div
                    key={`${year}-${month}`}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.16 }}
                    className="grid grid-cols-7 gap-1.5"
                >
                    {cells.map((day, i) => {
                        if (!day) {
                            return <div key={`empty-${i}`} className="aspect-square" />;
                        }
                        const key = toKey(day);
                        const isPresent = presentSet.has(key);
                        const isLate = lateSet.has(key);
                        const isToday = key === todayKey;
                        const isFuture = key > todayKey;
                        const isSelected = selectedKey === key;

                        return (
                            <motion.button
                                key={key}
                                type="button"
                                onClick={() => setSelectedKey(isSelected ? null : key)}
                                initial={isPresent || isLate ? { scale: 0.65, opacity: 0 } : false}
                                animate={{ scale: 1, opacity: 1 }}
                                whileHover={{ scale: 1.06 }}
                                whileTap={{ scale: 0.94 }}
                                transition={{
                                    type: 'spring',
                                    stiffness: 420,
                                    damping: 22,
                                    delay: Math.min(i * 0.006, 0.2),
                                }}
                                title={
                                    isPresent
                                        ? 'Present — click for details'
                                        : isLate
                                          ? 'Late — click for details'
                                          : isToday
                                            ? 'Today'
                                            : undefined
                                }
                                className={`relative flex aspect-square items-center justify-center rounded-xl text-body-sm tabular-nums transition-all ${
                                    isPresent
                                        ? 'bg-emerald-500 font-bold text-white shadow-sm shadow-emerald-500/30'
                                        : isLate
                                          ? 'bg-amber-500 font-bold text-white shadow-sm shadow-amber-500/30'
                                          : isToday
                                            ? 'border-2 border-brand font-bold text-brand dark:border-night-primary dark:text-night-primary'
                                            : isFuture
                                              ? 'text-ink-variant/45 dark:text-night-variant/35'
                                              : 'text-ink hover:bg-surface-low dark:text-night-ink dark:hover:bg-night-700'
                                } ${isSelected ? 'ring-2 ring-brand ring-offset-2 dark:ring-night-primary dark:ring-offset-night-800' : ''}`}
                            >
                                {day.getDate()}
                            </motion.button>
                        );
                    })}
                </motion.div>
            </AnimatePresence>

            {/* Selected day detail panel */}
            <AnimatePresence>
                {selectedKey && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                    >
                        <div className="mt-4 flex items-center gap-3 rounded-xl border border-line bg-canvas p-3.5 text-body-sm dark:border-night-line dark:bg-night-900/60">
                            <span
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                                    selectedInfo?.status === 'present'
                                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                        : selectedInfo?.status === 'late'
                                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                          : 'bg-surface-low text-ink-variant dark:bg-night-700 dark:text-night-variant'
                                }`}
                            >
                                {selectedInfo ? (
                                    <CalendarCheck className="h-4 w-4" />
                                ) : (
                                    <Clock className="h-4 w-4" />
                                )}
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="font-semibold text-ink dark:text-night-ink">
                                    {selectedLabel}
                                </p>
                                {selectedInfo ? (
                                    <p className="capitalize text-ink-variant dark:text-night-variant">
                                        {selectedInfo.status} · {selectedInfo.session}
                                        {selectedInfo.time ? ` at ${selectedInfo.time}` : ''}
                                        {selectedInfo.source ? ` (${selectedInfo.source})` : ''}
                                    </p>
                                ) : (
                                    <p className="text-ink-variant dark:text-night-variant">
                                        No attendance recorded on this day.
                                    </p>
                                )}
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-line pt-3 text-body-sm text-ink-variant dark:border-night-line dark:text-night-variant">
                <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded bg-emerald-500" /> Present
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded bg-amber-500" /> Late
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded border-2 border-brand dark:border-night-primary" /> Today
                </span>
                <span className="ml-auto text-[11px]">Click any day for details</span>
            </div>
        </div>
    );
}
