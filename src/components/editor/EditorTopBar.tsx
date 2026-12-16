import React from 'react';
import { ButtonGroup, IconButton } from 'bubblgum';
import { IconApi, IconCalendarRepeat, IconVariable, IconDeviceGamepad3, IconPolygon, IconHistory } from '@tabler/icons-react';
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
    return (
        <div className="fixed top-0 left-0 right-0 z-40 w-full pointer-events-none">
            <div className="editor-top-bar relative flex items-center justify-between p-1 px-6 border-b border-white/10 pointer-events-auto">
                <div className="absolute inset-x-0 mx-auto w-full max-w-[400px] px-6 pointer-events-none">
                    <input
                        type="text"
                        value={currentTask.name || ''}
                        onChange={(e) => onUpdateTaskName(e.target.value)}
                        onBlur={() => onAutoSave()}
                        placeholder="Task name"
                        className="bg-transparent border-none text-xs font-bold text-white tracking-[0.08em] focus:outline-none w-full pointer-events-auto text-center placeholder:text-white/20 py-1"
                    />
                </div>
                <div className="editor-top-bar-actions relative z-10 ml-auto">
                    <ButtonGroup label="Task tools">
                        <IconButton size="small" label="API" title="API" icon={IconApi} onClick={onOpenApi} />
                        <IconButton size="small" label="Schedule" title="Schedule" icon={IconCalendarRepeat} onClick={onOpenSchedule} />
                        <IconButton size="small" label="Variables" title="Variables" icon={IconVariable} onClick={onOpenVariables} />
                        <IconButton size="small" label="Behavior" title="Behavior" icon={IconDeviceGamepad3} onClick={onOpenBehavior} />
                        <IconButton size="small" label="States" title="States" icon={IconPolygon} onClick={onOpenStates} />
                        <IconButton size="small" label="Version History" title="Version History" icon={IconHistory} onClick={onOpenHistory} />
                    </ButtonGroup>
                </div>
            </div>
        </div>
    );
};

export default EditorTopBar;
