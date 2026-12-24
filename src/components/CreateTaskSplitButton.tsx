import { SplitButton } from 'bubblgum';
import { IconPlus, IconTemplate } from '@tabler/icons-react';

interface CreateTaskSplitButtonProps {
    onStartFromScratch: () => void;
    onCreateFromTemplate: () => void;
    compact?: boolean;
}

export default function CreateTaskSplitButton({ onStartFromScratch, onCreateFromTemplate, compact = false }: CreateTaskSplitButtonProps) {
    return (
        <div className="create-task-split" onKeyDownCapture={event => {
            if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
            const trigger = (event.target as HTMLElement).closest<HTMLButtonElement>('button[aria-expanded="false"]');
            if (!trigger) return;
            event.preventDefault();
            event.stopPropagation();
            const last = event.key === 'ArrowUp';
            trigger.click();
            // The Bubblgum menu renders after its trigger's state update.
            // Once mounted, move focus to the requested first/last action.
            const focusMenu = (attempts = 6) => {
                const id = trigger.getAttribute('aria-controls');
                const menu = id ? document.getElementById(id) : trigger.closest('.bg-dropdown')?.querySelector('.bg-menu');
                const options = menu?.querySelectorAll<HTMLButtonElement>('button:enabled');
                if (options?.length) options[last ? options.length - 1 : 0].focus();
                else if (attempts > 0 && trigger.isConnected) requestAnimationFrame(() => focusMenu(attempts - 1));
            };
            requestAnimationFrame(() => focusMenu());
        }}>
            <SplitButton label={compact ? 'Create' : 'Create Task'} icon={IconPlus} onClick={onStartFromScratch}
                items={[
                    { label: 'Start from scratch', icon: IconPlus, onClick: onStartFromScratch },
                    { label: 'Create from a template', icon: IconTemplate, onClick: onCreateFromTemplate },
                ]} />
        </div>
    );
}
