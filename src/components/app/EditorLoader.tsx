import { useEffect, useState, useRef, Dispatch, SetStateAction } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Task } from '../../types';
import LoadingScreen from '../LoadingScreen';
import NotFoundScreen from '../NotFoundScreen';
import EditorScreen from '../EditorScreen';
import { buildNewTask } from '../../utils/taskUtils';

interface EditorLoaderProps {
    tasks: Task[];
    loadTasks: () => Promise<Task[]>;
    touchTask: (id: string) => void;
    currentTask: Task | null;
    setCurrentTask: Dispatch<SetStateAction<Task | null>>;
    editorView: any;
    setEditorView: any;
    triggerExpanded: boolean;
    setTriggerExpanded: Dispatch<SetStateAction<boolean>>;
    isExecuting: boolean;
    isStopping: boolean;
    onSave: (task?: Task, createVersion?: boolean) => Promise<void>;
    onRun: () => void;
    results: any;
    pinnedResults?: any;
    onPinResults?: any;
    onUnpinResults?: any;
    onConfirm: any;
    onNotify: any;
    runId?: string | null;
    onStop?: () => void;
    onTaskLoaded?: (task: Task) => void;
    isHeadfulOpen?: boolean;
    isHeadfulStarting?: boolean;
    onOpenHeadful?: (url: string, targetActionId?: string, taskSnapshot?: Task, variables?: any) => void;
    onStopHeadful?: () => void;
    useNovnc?: boolean | null;
}

const EditorLoader: React.FC<EditorLoaderProps> = ({
    tasks,
    loadTasks,
    touchTask,
    currentTask,
    setCurrentTask,
    onTaskLoaded,
    ...props
}) => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [notFound, setNotFound] = useState(false);
    const isNew = id === 'new';
    // Keep an unsaved workspace alive through its first successful save, while
    // resetting editor-local selections and open panels on intentional Task changes.
    const editorSession = useRef({ id, key: 0 });
    if (editorSession.current.id !== id) {
        const firstSave = editorSession.current.id === 'new' && currentTask?.id === id;
        editorSession.current = { id, key: editorSession.current.key + (firstSave ? 0 : 1) };
    }

    useEffect(() => {
        let cancelled = false;
        const init = async () => {
            if (isNew) {
                setLoading(false);
                setNotFound(false);
                if (!currentTask || currentTask.id) setCurrentTask(buildNewTask());
                return;
            }
            if (currentTask?.id === id) { setLoading(false); setNotFound(false); return; }

            setLoading(true);
            setNotFound(false);
            let targetTasks = tasks;
            if (tasks.length === 0) {
                targetTasks = await loadTasks();
            }
            if (cancelled) return;

            const task = targetTasks.find((t: any) => String(t.id) === String(id));
            if (task) {
                const migrated = { ...task };
                if (!migrated.variables || Array.isArray(migrated.variables)) migrated.variables = {};
                if (!migrated.stealth) {
                    migrated.stealth = { allowTypos: false, idleMovements: false, overscroll: false, deadClicks: false, fatigue: false, naturalTyping: false, cursorGlide: false, randomizeClicks: false };
                }
                if (migrated.stealth.cursorGlide === undefined) migrated.stealth.cursorGlide = (migrated.stealth as any).humanCursor ?? false;
                delete (migrated.stealth as any).humanCursor;
                if (migrated.stealth.randomizeClicks === undefined) migrated.stealth.randomizeClicks = false;
                if (Array.isArray(migrated.actions)) {
                    migrated.actions = migrated.actions.map((action, index) => {
                        if (action && action.id) return action;
                        return { ...action, id: `act_${Date.now()}_${index}_${Math.floor(Math.random() * 1000)}` };
                    });
                }
                if (migrated.includeShadowDom === undefined) migrated.includeShadowDom = true;
                setCurrentTask(migrated);
                onTaskLoaded?.(migrated);
                if (id) touchTask(id);
            } else {
                setNotFound(true);
            }
            setLoading(false);
        };
        void init();
        return () => { cancelled = true; };
    }, [id, tasks, isNew]);

    if (!isNew && notFound && String(currentTask?.id) !== String(id)) {
        return (
            <NotFoundScreen
                title="Task Not Found"
                subtitle="This task does not exist or was deleted."
                onBack={() => navigate('/dashboard')}
            />
        );
    }

    if (!currentTask || (!isNew && (loading || String(currentTask.id) !== String(id)))) {
        return <LoadingScreen variant="editor" title="Loading task" subtitle="Getting task ready" />;
    }

    return <EditorScreen key={editorSession.current.key} currentTask={currentTask} setCurrentTask={setCurrentTask} tasks={tasks} {...props} />;
};

export default EditorLoader;
