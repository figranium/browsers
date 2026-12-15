import { Button, Dialog, SegmentedControl } from 'bubblgum';
import { IconUpload, IconDownload } from '@tabler/icons-react';
import { RecentRuns, RunSummary } from './RunSummary';
import { authorizedCloudFetch } from '../platform/api';
import { isCloud } from '../platform/runtime';
import React, { memo, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Execution, Task } from '../types';
import TablerIcon from './TablerIcon';
import TaskCard from './TaskCard';
import { normalizeTaskOutcome } from '../utils/taskOutcome';
import CustomSelect from './common/CustomSelect';
import CreateTaskSplitButton from './CreateTaskSplitButton';
import type { MarketplaceTemplate } from './TemplateGallery';
import UrlVariableDisplay from './UrlVariableDisplay';
import LoadingScreen from './LoadingScreen';
import { lazyWithRetry } from '../utils/lazyWithRetry';

interface DashboardScreenProps {
    tasks: Task[];
    tasksLoaded: boolean;
    tasksError?: string | null;
    onRetryTasks?: () => void;
    onNewTask: () => void;
    onEditTask: (task: Task) => void;
    onDeleteTask: (id: string) => void;
    onExportTasks: (taskIds?: string[]) => void;
    onImportTasks: (file: File) => void;
    onCreateFromTemplate: () => void;
    onImportTemplate: (template: MarketplaceTemplate) => Promise<void>;
}

type TaskSort = 'recent' | 'name' | 'mode' | 'actions';

const FeaturedTemplates = lazyWithRetry(() => import('./FeaturedTemplates'));

const DashboardScreen: React.FC<DashboardScreenProps> = ({ tasks, tasksLoaded, tasksError, onRetryTasks, onNewTask, onEditTask, onDeleteTask, onExportTasks, onImportTasks, onCreateFromTemplate, onImportTemplate }) => {
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const searchInputRef = useRef<HTMLInputElement | null>(null);
    const [isExportModalOpen, setIsExportModalOpen] = useState(false);
    const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [scope, setScope] = useState('all');
    const [sortBy, setSortBy] = useState<TaskSort>('recent');
    const [executions, setExecutions] = useState<Execution[]>([]);
    const [cuBalance, setCuBalance] = useState<{ remaining: number; allowance: number } | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        (isCloud ? authorizedCloudFetch : fetch)(isCloud ? '/api/v1/executions' : '/api/executions', { signal: controller.signal })
            .then((response) => response.ok ? response.json() : { executions: [] })
            .then((data) => setExecutions(Array.isArray(data.executions) ? data.executions : []))
            .catch((error) => {
                if (error?.name !== 'AbortError') setExecutions([]);
            });
        return () => controller.abort();
    }, []);

    useEffect(() => {
        if (!isCloud) return;
        const controller = new AbortController();
        const loadBalance = async () => {
            try {
                const response = await authorizedCloudFetch('/api/v1/billing', { signal: controller.signal });
                if (!response.ok) throw new Error('Unable to load CU balance');
                const data = await response.json();
                const remaining = Number(data.remainingCu);
                const allowance = Number(data.allowanceCu);
                if (!controller.signal.aborted) setCuBalance(
                    Number.isFinite(remaining) && Number.isFinite(allowance)
                        ? { remaining: Math.max(0, remaining), allowance: Math.max(0, allowance) }
                        : null
                );
            } catch {
                if (!controller.signal.aborted) setCuBalance(null);
            }
        };
        void loadBalance();
        const refresh = () => { void loadBalance(); };
        window.addEventListener('focus', refresh);
        return () => { controller.abort(); window.removeEventListener('focus', refresh); };
    }, []);

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            const target = event.target instanceof HTMLElement ? event.target : null;
            if (event.key === '/' && !event.defaultPrevented && !event.isComposing &&
                !event.ctrlKey && !event.altKey && !event.metaKey &&
                !target?.isContentEditable && !target?.closest('input, textarea, select, [role="dialog"]') &&
                searchInputRef.current) {
                event.preventDefault();
                searchInputRef.current?.focus();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    const visibleTasks = useMemo(() => {
        const query = searchQuery.toLowerCase().trim();
        const filtered = query
            ? tasks.filter((task) => (task.name || '').toLowerCase().includes(query) || (task.url || '').toLowerCase().includes(query))
            : [...tasks];

        return filtered.filter(task => scope === 'all' || (scope === 'scheduled' ? task.schedule?.enabled : task.mode === scope)).sort((a, b) => {
            if (sortBy === 'name') return (a.name || '').localeCompare(b.name || '');
            if (sortBy === 'mode') return a.mode.localeCompare(b.mode);
            if (sortBy === 'actions') return (b.actions?.length || 0) - (a.actions?.length || 0);
            return (b.last_opened || 0) - (a.last_opened || 0);
        });
    }, [tasks, searchQuery, sortBy, scope]);

    const metrics = useMemo(() => {
        let succeeded = 0;
        let failed = 0;
        let totalDuration = 0;
        let finishedCount = 0;
        for (const execution of executions) {
            if ((execution.phase || 'finished') !== 'finished') continue;
            finishedCount += 1;
            const outcome = normalizeTaskOutcome(execution.outcome, execution.status);
            if (outcome === 'success') succeeded += 1;
            if (outcome === 'error' || outcome === 'crashed' || outcome === 'anti_bot') failed += 1;
            totalDuration += Number(execution.durationMs) || 0;
        }
        return [
            { label: 'Tasks', value: String(tasks.length) },
            { label: 'Executions', value: String(executions.length) },
            { label: 'Failed', value: String(failed) },
            { label: 'Success rate', value: finishedCount ? `${Math.round((succeeded / finishedCount) * 100)}%` : '0%' },
            isCloud
                ? { label: 'CU remaining', value: cuBalance === null ? '—' : `${cuBalance.remaining.toLocaleString(undefined, { maximumFractionDigits: 1 })} / ${cuBalance.allowance.toLocaleString(undefined, { maximumFractionDigits: 1 })}` }
                : { label: 'Average runtime', value: finishedCount ? `${Math.round(totalDuration / finishedCount)}ms` : '0ms' },
        ];
    }, [executions, tasks.length, cuBalance]);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        Array.from(event.target.files || []).forEach(onImportTasks);
        event.target.value = '';
    };

    const toggleExportSelection = (taskId: string) => {
        setSelectedTaskIds((previous) => previous.includes(taskId) ? previous.filter((id) => id !== taskId) : [...previous, taskId]);
    };

    if (!tasksLoaded) return <LoadingScreen variant="dashboard" title="Loading dashboard" />;
    if (tasksError) return (
        <main className="app-page flex items-center justify-center p-6">
            <div className="app-panel w-full max-w-lg p-8 text-center">
                <h1 className="text-xl font-semibold theme-text">Unable to load Tasks</h1>
                <p className="mt-3 text-sm theme-text-muted">{isCloud ? 'Couldn’t reach your Cloud workspace.' : 'Couldn’t reach the Figranium server.'}</p>
                <code className="mt-4 block break-words rounded-lg border theme-border p-3 text-xs theme-text-muted">{tasksError}</code>
                <button className="app-button-primary mt-6 mx-auto" type="button" onClick={onRetryTasks}>Try again</button>
            </div>
        </main>
    );

    return (
        <>
            <main className="app-page custom-scrollbar">
                <div className="app-page-inner">
                    <header className="app-page-header">
                        <div>
                            <h1 className="app-page-title">Tasks</h1>
                        </div>
                        <div className="app-toolbar">
                            <Button variant="secondary" icon={IconDownload} disabled={!tasks.length} onClick={() => { setSelectedTaskIds([]); setIsExportModalOpen(true); }}>Export</Button>
                            <Button variant="secondary" icon={IconUpload} onClick={() => fileInputRef.current?.click()}>Import</Button>
                            <CreateTaskSplitButton onStartFromScratch={onNewTask} onCreateFromTemplate={onCreateFromTemplate} />
                            <input ref={fileInputRef} type="file" accept="application/json" multiple className="hidden" onChange={handleFileChange} />
                        </div>
                    </header>

                    <RunSummary metrics={metrics} />
                    <div className={tasks.length ? 'task-layout' : ''}>
                        <section className="task-library" aria-label="Tasks">
                            {!!tasks.length && <div className="task-tools">
                                <div className="filter-track">
                                    <SegmentedControl label="Show tasks" value={scope} onChange={setScope} options={[
                                        { value: 'all', label: 'All' }, { value: 'agent', label: 'Agent' },
                                        { value: 'scrape', label: 'Scrape' }, { value: 'scheduled', label: 'Scheduled' },
                                        ...(tasks.some(task => task.mode === 'headful') ? [{ value: 'headful', label: 'Headful' }] : []),
                                    ]} />
                                </div>
                                <div className="app-toolbar">
                                    <label className="relative block w-[240px] max-sm:w-full">
                                        <TablerIcon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-base theme-text-faint" />
                                        <input ref={searchInputRef} value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search Tasks…  /" className="app-input-control w-full pl-9 pr-8" aria-label="Search Tasks" />
                                        {searchQuery ? <button onClick={() => setSearchQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 theme-text-faint" aria-label="Clear search"><TablerIcon name="close" className="text-sm" /></button> : null}
                                    </label>
                                    <CustomSelect
                                        value={sortBy}
                                        onChange={setSortBy}
                                        options={[
                                            { value: 'recent', label: 'Recently opened', icon: 'history' },
                                            { value: 'name', label: 'Name', icon: 'sort_by_alpha' },
                                            { value: 'mode', label: 'Mode', icon: 'category' },
                                            { value: 'actions', label: 'Action count', icon: 'format_list_numbered' },
                                        ]}
                                        className="min-w-[170px]"
                                        ariaLabel="Sort Tasks"
                                    />
                                </div>
                            </div>}

                            {visibleTasks.length ? (
                                <div className="task-stack">
                                    {visibleTasks.map((task) => <TaskCard key={task.id} task={task} onEditTask={onEditTask} onDeleteTask={onDeleteTask} />)}
                                </div>
                            ) : !tasks.length ? (
                                <Suspense fallback={<div className="featured-templates" role="status"><p className="featured-templates-message">Loading popular templates…</p></div>}>
                                    <FeaturedTemplates onImport={onImportTemplate} onStartFromScratch={onNewTask} />
                                </Suspense>
                            ) : (
                                <div className="app-empty-state">
                                    <div className="app-empty-icon"><TablerIcon name="search_off" className="text-2xl" /></div>
                                    <div>
                                        <h3 className="text-sm font-bold theme-text">No matching Tasks</h3>
                                        <p className="mt-2 text-xs theme-text-faint">Try another search or task filter.</p>
                                    </div>
                                    <button onClick={() => { setSearchQuery(''); setScope('all'); }} className="app-button-primary"><TablerIcon name="close" className="text-base" /> Clear filters</button>
                                </div>
                            )}
                        </section>
                        {!!tasks.length && <RecentRuns executions={executions} />}
                    </div>
                </div>
            </main>

            <Dialog open={isExportModalOpen} title="Export tasks" onClose={() => setIsExportModalOpen(false)}
                actions={<>
                    <Button variant="secondary" onClick={() => setIsExportModalOpen(false)}>Cancel</Button>
                    <Button disabled={!selectedTaskIds.length} onClick={() => {
                        onExportTasks(selectedTaskIds);
                        setIsExportModalOpen(false);
                    }}>Export ({selectedTaskIds.length})</Button>
                </>}>
                <div className="flex items-center gap-2 mb-3">
                    <Button size="small" variant="secondary" onClick={() => setSelectedTaskIds(tasks.flatMap(task => task.id ? [task.id] : []))}>Select all</Button>
                    <Button size="small" variant="tertiary" onClick={() => setSelectedTaskIds([])}>Clear</Button>
                </div>
                <div className="export-options">
                    {isExportModalOpen && tasks.map(task => task.id && (
                        <button key={task.id} aria-pressed={selectedTaskIds.includes(task.id)} onClick={() => toggleExportSelection(task.id!)}>
                            <TablerIcon name={selectedTaskIds.includes(task.id) ? 'check_circle' : 'circle'} />
                            <span className="min-w-0">
                                <strong className="block truncate">{task.name || 'Untitled'}</strong>
                                <small className="block truncate"><UrlVariableDisplay value={task.url} emptyLabel="No URL" /></small>
                            </span>
                        </button>
                    ))}
                </div>
            </Dialog>
        </>
    );
};

export default memo(DashboardScreen);
