import { SegmentedControl } from 'bubblgum';
import TactileButton from '../common/TactileButton';
import { IconMoon, IconSun, IconDeviceDesktop } from '@tabler/icons-react';
import { accentPresets, isThemePreference, type AccentName, type ThemePreference } from '../../utils/theme';

interface ThemePanelProps {
    currentThemeId: ThemePreference;
    onSelect: (preference: ThemePreference) => void;
    accent: AccentName;
    onSelectAccent: (accent: AccentName) => void;
}

const modes = [
    { value: 'auto', label: 'Auto', icon: IconDeviceDesktop },
    { value: 'light', label: 'Light', icon: IconSun },
    { value: 'dark', label: 'Dark', icon: IconMoon },
];

export default function ThemePanel({ currentThemeId, onSelect, accent, onSelectAccent }: ThemePanelProps) {
    return (
        <div className="app-panel p-7 space-y-7">
            <div>
                <h3 className="text-sm font-bold theme-text mb-3">Theme</h3>
                <SegmentedControl label="Appearance mode" options={modes} value={currentThemeId}
                    onChange={value => { if (isThemePreference(value)) onSelect(value); }} />
            </div>
            <div>
                <h3 className="text-sm font-bold theme-text mb-3">Color</h3>
                <div className="appearance-colors" role="group" aria-label="Accent color">
                    {(Object.keys(accentPresets) as AccentName[]).map(id => (
                        <TactileButton key={id} type="button" aria-pressed={accent === id} onClick={() => onSelectAccent(id)}
                            className="appearance-color" title={accentPresets[id].label}>
                            <span className="appearance-swatch" style={{ backgroundColor: accentPresets[id].color }} aria-hidden="true" />
                            {accentPresets[id].label}
                        </TactileButton>
                    ))}
                </div>
            </div>
        </div>
    );
}
