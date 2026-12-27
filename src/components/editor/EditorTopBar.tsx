import React from 'react';
import { IconApi, IconCalendarRepeat, IconVariable, IconDeviceGamepad3, IconPolygon, IconHistory } from '@tabler/icons-react';
import { Task } from '../../types';

interface EditorTopBarProps {
    currentTask: Task;
    onUpdateTaskName: (name: string) => void;
    onAutoSave: (task: Task) => void;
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
        <div className="absolute top-0 left-0 right-0 z-40 w-full pointer-events-none">
            <div className="editor-top-bar relative flex h-14 items-center justify-between px-6 border-b border-white/10 pointer-events-auto">
                <div className="absolute inset-x-0 mx-auto w-full max-w-[400px] px-6 pointer-events-none">
                    <input
                        type="text"
                        value={currentTask.name || ''}
                        onChange={(e) => onUpdateTaskName(e.target.value)}
                        onBlur={(event) => onAutoSave({ ...currentTask, name: event.currentTarget.value })}
                        placeholder="Task name"
                        aria-label="Task name"
                        title={currentTask.name || 'Task name'}
                        className="bg-transparent border-none text-xs font-bold text-white tracking-[0.08em] focus:outline-none w-full pointer-events-auto text-center placeholder:text-white/20 py-1"
                    />
                </div>
                <div className="editor-top-bar-actions relative z-10 ml-auto">
                    <div className="editor-tool-list" role="group" aria-label="Task tools">
                        {[
                            { label: 'API', icon: IconApi, action: onOpenApi },
                            { label: 'Schedule', icon: IconCalendarRepeat, action: onOpenSchedule },
                            { label: 'Variables', icon: IconVariable, action: onOpenVariables },
                            { label: 'Behavior', icon: IconDeviceGamepad3, action: onOpenBehavior },
                            { label: 'States', icon: IconPolygon, action: onOpenStates },
                            { label: 'Version History', icon: IconHistory, action: onOpenHistory },
                        ].map(({ label, icon: Icon, action }) => (
                            <button key={label} type="button" className="editor-tool-button" aria-label={label} title={label} onClick={action}>
                                <Icon size={19} stroke={1.8} />
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default EditorTopBar;
