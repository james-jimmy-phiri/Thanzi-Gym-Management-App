import { useCallback, useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
export type AccentKey = 'lime' | 'emerald' | 'sky' | 'violet' | 'amber' | 'rose';

export const ACCENTS: Record<
    AccentKey,
    { name: string; hex: string; strong: string; ink: string }
> = {
    lime: { name: 'Lime', hex: '#a3e635', strong: '#4d7c0f', ink: '#1a2e05' },
    emerald: { name: 'Emerald', hex: '#34d399', strong: '#047857', ink: '#022c22' },
    sky: { name: 'Sky', hex: '#38bdf8', strong: '#0369a1', ink: '#082f49' },
    violet: { name: 'Violet', hex: '#8b5cf6', strong: '#6d28d9', ink: '#ffffff' },
    amber: { name: 'Amber', hex: '#fbbf24', strong: '#b45309', ink: '#451a03' },
    rose: { name: 'Rose', hex: '#fb7185', strong: '#be123c', ink: '#4c0519' },
};

const MODE_KEY = 'gym-theme-mode';
const ACCENT_KEY = 'gym-accent';
const CHANGE_EVENT = 'gym-appearance-change';

const media = (): MediaQueryList | null =>
    typeof window !== 'undefined'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;

export function isDarkMode(mode: ThemeMode): boolean {
    if (mode === 'dark') return true;
    if (mode === 'light') return false;
    return media()?.matches ?? false;
}

export function applyAppearance(mode: ThemeMode, accent: AccentKey) {
    const root = document.documentElement;
    root.classList.toggle('dark', isDarkMode(mode));

    const preset = ACCENTS[accent] ?? ACCENTS.violet;
    root.style.setProperty('--accent', preset.hex);
    root.style.setProperty('--accent-strong', preset.strong);
    root.style.setProperty('--accent-ink', preset.ink);
}

function readMode(): ThemeMode {
    const stored = localStorage.getItem(MODE_KEY);
    return stored === 'dark' || stored === 'system' ? stored : 'light';
}

function readAccent(): AccentKey {
    const stored = localStorage.getItem(ACCENT_KEY) as AccentKey | null;
    return stored && stored in ACCENTS ? stored : 'violet';
}

export function setThemeMode(mode: ThemeMode) {
    localStorage.setItem(MODE_KEY, mode);
    applyAppearance(mode, readAccent());
    window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function setAccentColor(accent: AccentKey) {
    localStorage.setItem(ACCENT_KEY, accent);
    applyAppearance(readMode(), accent);
    window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useAppearance() {
    const [mode, setModeState] = useState<ThemeMode>(readMode);
    const [accent, setAccentState] = useState<AccentKey>(readAccent);
    const [dark, setDark] = useState(() => isDarkMode(readMode()));

    useEffect(() => {
        const sync = () => {
            const m = readMode();
            const a = readAccent();
            setModeState(m);
            setAccentState(a);
            setDark(isDarkMode(m));
        };
        window.addEventListener(CHANGE_EVENT, sync);
        window.addEventListener('storage', sync);

        const mq = media();
        const onMedia = () => {
            if (readMode() === 'system') setDark(mq?.matches ?? false);
        };
        mq?.addEventListener('change', onMedia);

        return () => {
            window.removeEventListener(CHANGE_EVENT, sync);
            window.removeEventListener('storage', sync);
            mq?.removeEventListener('change', onMedia);
        };
    }, []);

    const setMode = useCallback((next: ThemeMode) => setThemeMode(next), []);
    const setAccent = useCallback(
        (next: AccentKey) => setAccentColor(next),
        [],
    );

    return { mode, accent, dark, setMode, setAccent };
}
