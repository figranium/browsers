import React, { useEffect, useState } from 'react';
import { SegmentedControl } from 'bubblgum';
import { IconClick, IconWorld } from '@tabler/icons-react';
import { Task } from '../../types';
import TablerIcon from '../TablerIcon';
import RichInput from '../RichInput';
import BubblgumSelect from '../common/BubblgumSelect';
import ConfigModalShell from './ConfigModalShell';
import ConfigVariableList from './ConfigVariableList';
import useVariableInsertion from './useVariableInsertion';
import { isCloud } from '../../platform/runtime';
import { authorizedCloudFetch, taskEditorResourcePath, taskEditorResourceItems } from '../../platform/api';

interface ExecutionConfigModalProps {
    task: Task;
    onUpdate: (updates: Partial<Task>, saveImmediately?: boolean) => void;
    onClose: () => void;
}

const modeOptions = [
    { value: 'agent' as const, icon: IconClick, label: 'Agent mode', description: 'Custom action sequence with logic' },
    { value: 'scrape' as const, icon: IconWorld, label: 'Scrape mode', description: 'Fixed data extraction flow' },
];

const ExecutionConfigModal: React.FC<ExecutionConfigModalProps> = ({ task, onUpdate, onClose }) => {
    const { canInsertVariable, captureInsertionSelection, insertVariable } = useVariableInsertion();
    const [cookieStates, setCookieStates] = useState<{ id: string; name: string; cookies: number }[]>([]);

    useEffect(() => {
        let active = true;
        const fetchCookieStates = async () => {
            try {
                const path = taskEditorResourcePath('cookie-states');
                const response = await (isCloud ? authorizedCloudFetch(path) : fetch(path));
                if (!response.ok) return;
                const items = taskEditorResourceItems<{ id: string; name: string; cookies: number }>('cookie-states', await response.json());
                if (active) setCookieStates(items);
            } catch {
                if (active) setCookieStates([]);
            }
        };
        fetchCookieStates();
        return () => { active = false; };
    }, []);

    return (
        <ConfigModalShell icon="bolt" title="On Execution" onClose={onClose}>
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(300px,2fr)] lg:gap-8">
                <div
                    className="min-w-0 space-y-8"
                    onFocusCapture={(event) => captureInsertionSelection(event.target)}
                    onSelectCapture={(event) => captureInsertionSelection(event.target)}
                    onKeyUpCapture={(event) => captureInsertionSelection(event.target)}
                    onPointerUpCapture={(event) => captureInsertionSelection(event.target)}
                >
                    <div className="space-y-2">
                        <label className="block text-xs font-bold tracking-[0.16em] text-[var(--app-text-muted)]">URL</label>
                        <div className="min-h-[40px] flex items-center rounded-full border-0 bg-[var(--app-input)] px-3 py-2 text-xs leading-5 transition-colors focus-within:border-[var(--app-border-strong)]">
                            <div className="w-full min-w-0">
                                <RichInput
                                    value={task.url}
                                    onChange={(url) => onUpdate({ url })}
                                    onBlur={() => onUpdate({}, true)}
                                    variables={task.variables}
                                    placeholder="https://..."
                                />
                            </div>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <label className="block text-xs font-bold tracking-[0.16em] text-[var(--app-text-muted)]">Cookie state</label>
                            <a href="/vault" className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-[var(--app-accent)] hover:opacity-80">
                                <TablerIcon name="open_in_new" className="text-xs" /> Manage Vault
                            </a>
                        </div>
                        <BubblgumSelect
                            value={task.cookieStateId === undefined ? 'cookies_default' : task.cookieStateId || ''}
                            onChange={(cookieStateId) => onUpdate({ cookieStateId: cookieStateId || null }, true)}
                            options={[
                                ...cookieStates.map(state => ({
                                    value: state.id,
                                    label: `${state.name} (${state.cookies} cookies)`,
                                    icon: 'cookie'
                                })),
                                { value: '', label: 'No State (Clean / Detached session)', icon: 'block' }
                            ]}
                            ariaLabel="Attached cookie state"
                        />
                        <p className="text-xs text-[var(--app-text-faint)]">Attached runs use and update this isolated state. Detached runs start with no cookies.</p>
                    </div>

                    <div className="space-y-2">
                        <label className="block text-xs font-bold tracking-[0.16em] text-[var(--app-text-muted)]">Wait (seconds)</label>
                        <input
                            type="number"
                            aria-label="Wait (seconds)"
                            min="0"
                            value={task.wait}
                            onChange={(event) => onUpdate({ wait: Number(event.target.value) || 0 })}
                            onBlur={() => onUpdate({}, true)}
                            className="min-h-[40px] w-full rounded-full border-0 bg-[var(--app-input)] px-3 py-2 text-xs leading-5 text-[var(--app-text)] transition-colors focus:border-[var(--app-border-strong)] focus:outline-none"
                        />
                    </div>

                    <div className="space-y-3">
                        <label className="block text-xs font-bold tracking-[0.16em] text-[var(--app-text-muted)]">Execution mode</label>
                        <div className="execution-mode-control">
                            <SegmentedControl label="Execution mode" value={task.mode || 'agent'}
                                options={modeOptions} onChange={mode => {
                                    if (mode === 'agent' || mode === 'scrape') onUpdate({ mode }, true);
                                }} />
                        </div>
                        <p className="text-xs theme-text-muted">{modeOptions.find(option => option.value === (task.mode || 'agent'))?.description}</p>
                    </div>
                </div>

                <aside className="min-w-0" aria-label="Execution context">
                    <ConfigVariableList variables={task.variables} taskUrl={task.url} canInsertVariable={canInsertVariable} onInsertVariable={insertVariable} />
                </aside>
            </div>
        </ConfigModalShell>
    );
};

export default ExecutionConfigModal;
