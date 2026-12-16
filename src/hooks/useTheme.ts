import { isCloud } from '../platform/runtime';
import { useState, useCallback, useEffect, useRef } from 'react';
import { THEMES, ThemePreference, AUTO_THEME_ID, DEFAULT_THEME_PREFERENCE, normalizeThemePreference, resolveThemePreference, applyThemeVars, DEFAULT_ACCENT, isAccentName, type AccentName } from '../utils/theme';

const THEME_STORAGE_KEY = 'figranium.theme';
const ACCENT_STORAGE_KEY = 'figranium.accent';

function getInitialThemePreference(): ThemePreference {
    if (typeof window === 'undefined') return DEFAULT_THEME_PREFERENCE;
    try {
        for (const cookie of document.cookie.split(';')) {
            const [key, value] = cookie.trim().split('=');
            if (key === 'figranium_theme' || key === 'theme') {
                const preference = normalizeThemePreference(value);
                if (preference) return preference;
            }
        }
        return normalizeThemePreference(localStorage.getItem(THEME_STORAGE_KEY)) ?? DEFAULT_THEME_PREFERENCE;
    } catch { return DEFAULT_THEME_PREFERENCE; }
}

function getInitialAccent(): AccentName {
    try {
        const accent = localStorage.getItem(ACCENT_STORAGE_KEY);
        return isAccentName(accent) ? accent : DEFAULT_ACCENT;
    } catch { return DEFAULT_ACCENT; }
}

export function useTheme(authenticated = true) {
    const [themePreference, setThemePreference] = useState<ThemePreference>(getInitialThemePreference);
    const [theme, setThemeState] = useState(() => resolveThemePreference(getInitialThemePreference()));
    const [accent, setAccentState] = useState<AccentName>(getInitialAccent);
    const revision = useRef(0);

    useEffect(() => {
        applyThemeVars(theme);
        document.documentElement.dataset.accent = accent;
        try {
            document.cookie = `figranium_theme=${themePreference}; path=/; max-age=31536000; SameSite=Lax`;
            localStorage.setItem(THEME_STORAGE_KEY, themePreference);
            localStorage.setItem(ACCENT_STORAGE_KEY, accent);
        } catch { /* Browser privacy settings can disable persistence. */ }
    }, [theme, themePreference, accent]);

    useEffect(() => {
        if (themePreference !== AUTO_THEME_ID) return;
        const query = window.matchMedia('(prefers-color-scheme: dark)');
        const syncDeviceTheme = () => setThemeState(resolveThemePreference(AUTO_THEME_ID));
        query.addEventListener('change', syncDeviceTheme);
        return () => query.removeEventListener('change', syncDeviceTheme);
    }, [themePreference]);

    useEffect(() => {
        if (isCloud || !authenticated) return;
        let mounted = true;
        const startedAt = revision.current;
        fetch('/api/settings/theme', { credentials: 'include' })
            .then(res => res.ok ? res.json() : null)
            .then(data => {
                const preference = normalizeThemePreference(data?.theme);
                if (!mounted || revision.current !== startedAt || !preference) return;
                setThemePreference(preference);
                setThemeState(resolveThemePreference(preference));
            }).catch(() => {});
        return () => { mounted = false; };
    }, [authenticated]);

    const setTheme = useCallback((preference: ThemePreference) => {
        revision.current++;
        setThemePreference(preference);
        setThemeState(resolveThemePreference(preference));
        if (isCloud) return;
        fetch('/api/settings/theme', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ theme: preference })
        }).catch(err => console.error('Failed to persist theme:', err));
    }, []);

    const setAccent = useCallback((value: AccentName) => {
        if (isAccentName(value)) setAccentState(value);
    }, []);

    return { theme, themePreference, setTheme, accent, setAccent, themes: THEMES };
}
