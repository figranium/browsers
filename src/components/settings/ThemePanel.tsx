import React from 'react';
import { ThemePreference, THEMES, AUTO_THEME_ID } from '../../utils/theme';
import TablerIcon from '../TablerIcon';

interface ThemePanelProps {
    currentThemeId: ThemePreference;
    onSelect: (preference: ThemePreference) => void;
}

const ThemePanel: React.FC<ThemePanelProps> = ({ currentThemeId, onSelect }) => {
    const choices = [{ id: AUTO_THEME_ID, name: 'Use device appearance', vars: null }, ...THEMES] as const;
    return <section className="app-panel grid gap-3 p-6" aria-label="Color theme">
        {choices.map(({ id, name, vars }) => (
            <button key={id} aria-pressed={currentThemeId === id} onClick={() => onSelect(id)} className="theme-choice">
                {vars ? <span aria-hidden>{['bg', 'surface-2', 'accent', 'text'].map(key =>
                    <i key={key} style={{ background: vars['--app-' + key] }} />
                )}</span> : <TablerIcon name="computer" />}
                <strong>{name}</strong>
                {currentThemeId === id && <TablerIcon name="check" />}
            </button>
        ))}
    </section>;
};

export default ThemePanel;
