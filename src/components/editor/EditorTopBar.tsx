import React from 'react';
import { useNavigate } from 'react-router-dom';
import { IconButton } from 'bubblgum';
import { IconArrowLeft, IconApi, IconCalendarRepeat, IconVariable, IconAdjustments, IconCookie, IconHistory } from '@tabler/icons-react';
import { Task } from '../../types';

interface EditorTopBarProps {
    currentTask: Task;
    onUpdateTaskName: (name: string) => void;
    onAutoSave: () => void;
    onOpenApi: () => void;
    onOpenSchedule: () => void;
    onOpenVariables: () => void;
    onOpenBehavior: () => void;
    onOpenHistory: () => void;
    onOpenStates: () => void;
}

const EditorTopBar: React.FC<EditorTopBarProps> = ({
    currentTask,
    onUpdateTaskName,
    onAutoSave,
    onOpenApi,
    onOpenSchedule,
    onOpenVariables,
    onOpenBehavior,
    onOpenHistory,
    onOpenStates,
}) => {
    const navigate = useNavigate();
    const tools = [
        ['API', IconApi, onOpenApi],
        ['Schedule', IconCalendarRepeat, onOpenSchedule],
        ['Variables', IconVariable, onOpenVariables],
        ['Behavior', IconAdjustments, onOpenBehavior],
        ['States', IconCookie, onOpenStates],
        ['Version History', IconHistory, onOpenHistory],
    ] as const;

    return <header className="studio-head">
        <div className="studio-name">
            <IconButton icon={IconArrowLeft} label="Back to tasks" onClick={() => navigate('/dashboard')} variant="secondary" />
            <input aria-label="Task name" value={currentTask.name || ''} onChange={e => onUpdateTaskName(e.target.value)}
                onBlur={() => onAutoSave()} placeholder="Task name" />
            <span className="task-mode">{currentTask.mode}</span>
        </div>
        <div className="studio-tools" role="group" aria-label="Task settings">
            {tools.map(([label, Icon, open]) => <button key={label} title={label} aria-label={label} onClick={open}>
                <Icon size={19} /><span>{label}</span>
            </button>)}
        </div>
    </header>;
};

export default EditorTopBar;
