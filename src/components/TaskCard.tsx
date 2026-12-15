import React, { memo, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Task } from '../types';
import TablerIcon from './TablerIcon';
import { copyToClipboard } from '../utils/clipboard';
import { formatLabel } from '../utils/taskUtils';
import UrlVariableDisplay from './UrlVariableDisplay';

interface TaskCardProps {
    task: Task;
    onEditTask: (task: Task) => void;
    onDeleteTask: (id: string) => void;
}

const TaskCard: React.FC<TaskCardProps> = ({ task, onEditTask, onDeleteTask }) => {

    const [menuPosition, setMenuPosition] = useState<{ top: number; right: number } | null>(null);
    const [copiedItem, setCopiedItem] = useState<'share' | 'api' | null>(null);
    const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const scheduleEnabled = !!task.schedule?.enabled;
    const lastOpened = task.last_opened
        ? new Date(task.last_opened).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
        : 'Never opened';

    useEffect(() => {
        if (!menuPosition) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setMenuPosition(null);
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [menuPosition]);

    useEffect(() => () => {
        if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    }, []);

    const copyMenuValue = async (kind: 'share' | 'api') => {
        if (!task.id) return;
        const path = kind === 'share' ? `/tasks/${task.id}` : `/api/tasks/${task.id}/api`;
        if (!await copyToClipboard(`${window.location.origin}${path}`)) return;
        setCopiedItem(kind);
        if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = setTimeout(() => setCopiedItem(null), 1600);
    };

    const menu = menuPosition ? createPortal(
        <>
            <div className="fixed inset-0 z-40" onClick={() => setMenuPosition(null)} />
            <div
                className="task-menu fixed z-50 w-[210px] border border-white/10 rounded-xl shadow-2xl p-2 text-xs font-bold tracking-wide text-white/80"
                style={{ top: menuPosition.top, right: menuPosition.right }}
                role="menu"
                aria-label={`Actions for ${task.name || 'Untitled Task'}`}
                onClick={(event) => event.stopPropagation()}
            >
                <button onClick={() => { setMenuPosition(null); onEditTask(task); }} className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 transition-colors flex items-center gap-2.5" role="menuitem">
                    <TablerIcon name="open_in_new" className="text-sm text-white/40" />
                    Open
                </button>
                <button onClick={() => copyMenuValue('share')} className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 transition-colors flex items-center gap-2.5" role="menuitem">
                    <TablerIcon name={copiedItem === 'share' ? 'check' : 'link'} className={copiedItem === 'share' ? 'text-sm text-green-400' : 'text-sm text-white/40'} />
                    {copiedItem === 'share' ? 'Link copied' : 'Copy Link'}
                </button>
                <button onClick={() => copyMenuValue('api')} className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 transition-colors flex items-center gap-2.5" role="menuitem">
                    <TablerIcon name={copiedItem === 'api' ? 'check' : 'data_object'} className={copiedItem === 'api' ? 'text-sm text-green-400' : 'text-sm text-white/40'} />
                    {copiedItem === 'api' ? 'API URL copied' : 'Copy API URL'}
                </button>
                <div className="my-1 border-t border-white/10" />
                <button onClick={() => { setMenuPosition(null); if (task.id) onDeleteTask(task.id); }} className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 transition-colors text-red-400 flex items-center gap-2.5" role="menuitem">
                    <TablerIcon name="delete" className="text-sm text-red-400/70" />
                    Delete
                </button>
            </div>
        </>,
        document.body
    ) : null;

    return (
        <>
        <div
            className="task-row"
            data-mode={task.mode}
            onClick={() => onEditTask(task)}
            onKeyDown={(event) => {
                if (event.target !== event.currentTarget) return;
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onEditTask(task);
                }
            }}
            role="button"
            tabIndex={0}
            aria-label={`Open ${task.name || 'Untitled Task'}`}
        >
            <span className="task-symbol">
                <TablerIcon name={task.mode === 'scrape' ? 'data_object' : task.mode === 'headful' ? 'open_in_browser' : 'account_tree'} />
            </span>
            <div className="min-w-0">
                <h3 className="truncate" title={task.name}>{task.name || 'Untitled'}</h3>
                <p className="truncate"><UrlVariableDisplay value={task.url} emptyLabel="Target undefined" /></p>
            </div>
            <span className="task-mode">{formatLabel(task.mode)}</span>
            <div className="task-details">
                <strong>{task.actions?.length || 0} {task.actions?.length === 1 ? 'action' : 'actions'}</strong>
                <small>{scheduleEnabled ? 'Scheduled' : 'Manual'}</small>
            </div>
            <small className="task-date">{lastOpened}</small>
            <div className="flex items-center justify-end gap-2">
                <button
                    onClick={(event) => {
                        event.stopPropagation();
                        const rect = event.currentTarget.getBoundingClientRect();
                        setMenuPosition({
                            top: Math.min(rect.bottom + 6, window.innerHeight - 190),
                            right: Math.max(12, window.innerWidth - rect.right),
                        });
                    }}
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg theme-text-faint hover:theme-text transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
                    aria-label={`Open actions for ${task.name || 'Untitled Task'}`}
                    aria-haspopup="menu"
                    aria-expanded={!!menuPosition}
                    title="Task actions"
                >
                    <TablerIcon name="more_vert" className="text-lg" />
                </button>
            </div>
        </div>
        {menu}
        </>
    );
};

export default memo(TaskCard);
