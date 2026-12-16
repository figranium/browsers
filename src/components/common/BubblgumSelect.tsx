import { SelectField } from 'bubblgum';
import type { CustomSelectOption, SelectValue } from './CustomSelect';

interface BubblgumSelectProps<T extends SelectValue> {
    value: T;
    options: readonly CustomSelectOption<T>[];
    onChange: (value: T) => void;
    ariaLabel: string;
    disabled?: boolean;
    placeholder?: string;
    className?: string;
}

/** Compact, label-only selection for ordinary workspace filters and settings.
 * Rich icon/image and custom editor dropdowns continue to use CustomSelect. */
export default function BubblgumSelect<T extends SelectValue>({
    value, options, onChange, ariaLabel, disabled, placeholder, className = '',
}: BubblgumSelectProps<T>) {
    const encoded = options.map(option => ({
        value: String(option.value), label: option.label, disabled: option.disabled,
    }));
    // Preserve values that may be loading or no longer available rather than
    // accidentally changing a stored setting to the first available option.
    if (!encoded.some(option => option.value === String(value))) {
        encoded.unshift({ value: String(value), label: String(value) || placeholder || 'Select…', disabled: true });
    }
    return (
        <div className={`bg-compact-select ${className}`}>
            <SelectField label={ariaLabel} aria-label={ariaLabel} options={encoded}
                value={String(value)} disabled={disabled}
                onChange={event => {
                    const selected = options.find(option => String(option.value) === event.currentTarget.value);
                    if (selected && !selected.disabled) onChange(selected.value);
                }} />
        </div>
    );
}
