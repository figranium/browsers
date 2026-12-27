import { accentPresets, type AccentName } from 'bubblgum/tokens';

export { accentPresets, type AccentName };
export const DEFAULT_ACCENT: AccentName = 'pink';
export type ThemeId = 'dark' | 'light';
export type ThemePreference = ThemeId | 'auto';
export const AUTO_THEME_ID = 'auto';

export interface ThemeDefinition {
    id: ThemeId;
    name: string;
    description: string;
    preview: string;
    /** CSS custom properties applied under `[data-theme="<id>"]` */
    vars: Record<string, string>;
}

export const THEMES: ThemeDefinition[] = [
    {
        id: 'dark',
        name: 'Dark',
        description: 'The classic Figranium Browsers dark theme.',
        preview: '/themes/Dark.png',
        vars: {
            '--app-bg': '#101114',
            '--app-surface': '#17191d',
            '--app-surface-2': '#202329',
            '--app-surface-3': '#14161a',
            '--app-border': 'rgba(255, 255, 255, 0.08)',
            '--app-border-strong': 'rgba(255, 255, 255, 0.15)',
            '--app-text': '#ffffff',
            '--app-text-muted': 'rgba(255, 255, 255, 0.6)',
            '--app-text-faint': 'rgba(255, 255, 255, 0.46)',
            '--app-glass': '#17191d',
            '--app-glass-card': 'rgba(255, 255, 255, 0.015)',
            '--app-glass-card-hover': 'rgba(255, 255, 255, 0.04)',
            '--app-glass-modal': '#17191d',
            '--app-input': 'rgba(0, 0, 0, 0.25)',
            '--app-scrollbar': 'rgba(255, 255, 255, 0.1)',
            '--app-scrollbar-hover': 'rgba(255, 255, 255, 0.2)',
            '--app-accent': 'var(--bubblgum-role-primary)',
            '--app-accent-text': 'var(--bubblgum-role-on-primary)',
            '--app-modal-backdrop': 'rgba(0, 0, 0, 0.65)',
            '--app-modal-shadow': '0 32px 100px rgba(0, 0, 0, 0.55)',
            '--app-logo': '#ffffff',
            '--app-code-bg': '#050505',
            '--app-code-text': '#93c5fd',
            '--app-code-keyword': '#93c5fd',
            '--app-code-string': '#86efac',
            '--app-code-number': '#fbbf24',
            '--app-code-comment': '#707786',
            '--app-code-boolean': '#fca5a5',
            '--app-code-identifier': '#e5e7eb',
            '--app-code-key': '#67e8f9',
            '--app-code-tag': '#60a5fa',
            '--app-code-attr': '#fcd34d',
            '--app-code-punct': 'rgba(255, 255, 255, 0.6)',
            '--app-caret': '#ffffff',
            '--app-selection-bg': 'rgba(96, 165, 250, 0.42)',
            '--app-selection-text': '#ffffff',
            '--app-dot': 'rgba(255, 255, 255, 0.12)',
            '--app-shadow-raised': 'none',
            '--app-shadow-overlay': '0 24px 64px rgba(0, 0, 0, 0.5)',
            '--app-shadow-sticky': 'none',
            '--app-sticky-default-bg': 'color-mix(in srgb, var(--bubblgum-role-brand, #f68bcc) 18%, var(--app-surface))',
            '--app-sticky-default-border': 'color-mix(in srgb, var(--bubblgum-role-brand, #f68bcc) 60%, var(--app-surface))',
            '--app-sticky-default-header': 'color-mix(in srgb, var(--bubblgum-role-brand, #f68bcc) 26%, var(--app-surface))',
            '--app-sticky-default-dot': 'var(--bubblgum-role-brand, #f68bcc)',
            '--app-sticky-text': 'var(--app-text)',
            '--app-sticky-text-muted': 'color-mix(in srgb, var(--app-text) 86%, transparent)',
            '--app-sticky-text-faint': 'color-mix(in srgb, var(--app-text) 78%, transparent)',
            '--app-sticky-control': 'var(--app-text)',
            '--app-sticky-control-hover': 'rgba(255, 255, 255, 0.10)',
            '--app-sticky-code-bg': 'rgba(0, 0, 0, 0.18)',
        },
    },
    {
        id: 'light',
        name: 'Light',
        description: 'A clean, bright light theme.',
        preview: '/themes/Light.png',
        vars: {
            '--app-bg': '#f5f5f5',
            '--app-surface': '#ffffff',
            '--app-surface-2': '#eaeaea',
            '--app-surface-3': '#fafafa',
            '--app-border': 'rgba(0, 0, 0, 0.1)',
            '--app-border-strong': 'rgba(0, 0, 0, 0.2)',
            '--app-text': 'var(--bubblgum-color-ink, #371b32)',
            '--app-text-muted': 'color-mix(in srgb, var(--bubblgum-color-ink, #371b32) 72%, transparent)',
            '--app-text-faint': 'color-mix(in srgb, var(--bubblgum-color-ink, #371b32) 66%, transparent)',
            '--app-glass': '#ffffff',
            '--app-glass-card': 'rgba(0, 0, 0, 0.02)',
            '--app-glass-card-hover': 'rgba(0, 0, 0, 0.05)',
            '--app-glass-modal': '#ffffff',
            '--app-input': 'rgba(0, 0, 0, 0.05)',
            '--app-scrollbar': 'rgba(0, 0, 0, 0.12)',
            '--app-scrollbar-hover': 'rgba(0, 0, 0, 0.2)',
            '--app-accent': 'var(--bubblgum-role-primary)',
            '--app-accent-text': 'var(--bubblgum-role-on-primary)',
            '--app-modal-backdrop': 'rgba(15, 23, 42, 0.14)',
            '--app-modal-shadow': '0 14px 36px rgba(15, 23, 42, 0.14)',
            '--app-logo': '#371b32',
            '--app-code-bg': '#fafafa',
            '--app-code-text': '#1d4ed8',
            '--app-code-keyword': '#1d4ed8',
            '--app-code-string': '#15803d',
            '--app-code-number': '#b45309',
            '--app-code-comment': '#6b7280',
            '--app-code-boolean': '#b91c1c',
            '--app-code-identifier': '#111111',
            '--app-code-key': '#0e7490',
            '--app-code-tag': '#1d4ed8',
            '--app-code-attr': '#92400e',
            '--app-code-punct': 'rgba(0, 0, 0, 0.6)',
            '--app-caret': '#111111',
            '--app-selection-bg': 'rgba(37, 99, 235, 0.24)',
            '--app-selection-text': '#111111',
            '--app-dot': 'rgba(0, 0, 0, 0.18)',
            '--app-shadow-raised': 'none',
            '--app-shadow-overlay': '0 14px 36px rgba(17, 24, 39, 0.16)',
            '--app-shadow-sticky': '0 4px 14px rgba(17, 24, 39, 0.12)',
            '--app-sticky-default-bg': 'color-mix(in srgb, var(--bubblgum-role-brand, #f68bcc) 30%, var(--app-surface))',
            '--app-sticky-default-border': 'color-mix(in srgb, var(--bubblgum-role-brand, #f68bcc) 72%, var(--app-surface))',
            '--app-sticky-default-header': 'color-mix(in srgb, var(--bubblgum-role-brand, #f68bcc) 42%, var(--app-surface))',
            '--app-sticky-default-dot': 'var(--bubblgum-role-brand, #f68bcc)',
            '--app-sticky-text': 'var(--app-text)',
            '--app-sticky-text-muted': 'color-mix(in srgb, var(--app-text) 86%, transparent)',
            '--app-sticky-text-faint': 'color-mix(in srgb, var(--app-text) 78%, transparent)',
            '--app-sticky-control': 'var(--app-text)',
            '--app-sticky-control-hover': 'rgba(17, 24, 39, 0.10)',
            '--app-sticky-code-bg': 'rgba(255, 255, 255, 0.34)',
        },
    },
];

export const DEFAULT_THEME_ID: ThemeId = 'dark';
export const DEFAULT_THEME_PREFERENCE: ThemePreference = AUTO_THEME_ID;

export function getThemeById(id: string | null | undefined): ThemeDefinition {
    if (!id) return THEMES[0];
    return THEMES.find(t => t.id === id) || THEMES[0];
}

export function isThemePreference(id: string | null | undefined): id is ThemePreference {
    return id === AUTO_THEME_ID || THEMES.some((theme) => theme.id === id);
}

export function normalizeThemePreference(id: unknown): ThemePreference | null {
    if (id === 'solarized-light') return 'light';
    if (id === 'solarized-dark') return 'dark';
    return typeof id === 'string' && isThemePreference(id) ? id : null;
}

export function isAccentName(value: unknown): value is AccentName {
    return typeof value === 'string' && Object.prototype.hasOwnProperty.call(accentPresets, value);
}

export function getDeviceThemeId(): ThemeId {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
        return 'dark';
    }
    return 'light';
}

export function resolveThemePreference(preference: ThemePreference): ThemeDefinition {
    return getThemeById(preference === AUTO_THEME_ID ? getDeviceThemeId() : preference);
}

export function applyThemeVars(theme: ThemeDefinition) {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme.id);
    const style = root.style;
    for (const [key, value] of Object.entries(theme.vars)) {
        style.setProperty(key, value);
    }
}
