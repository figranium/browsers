import { SplitButton } from 'bubblgum';
import { IconPlus, IconTemplate } from '@tabler/icons-react';

interface CreateTaskSplitButtonProps {
    onStartFromScratch: () => void;
    onCreateFromTemplate: () => void;
    compact?: boolean;
}

export default function CreateTaskSplitButton({ onStartFromScratch, onCreateFromTemplate, compact = false }: CreateTaskSplitButtonProps) {
    return (
        <div className="create-task-split">
            <SplitButton label={compact ? 'Create' : 'Create Task'} icon={IconPlus} onClick={onStartFromScratch}
                items={[
                    { label: 'Start from scratch', icon: IconPlus, onClick: onStartFromScratch },
                    { label: 'Create from a template', icon: IconTemplate, onClick: onCreateFromTemplate },
                ]} />
        </div>
    );
}
