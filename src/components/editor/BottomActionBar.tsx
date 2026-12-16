import React from 'react';
import { LoadingButton, IconButton } from 'bubblgum';
import { IconPlayerPlay, IconPlayerStop, IconLoader2, IconBrowserMaximize } from '@tabler/icons-react';

interface BottomActionBarProps {
    isExecuting: boolean;
    isStopping: boolean;
    isHeadfulOpen: boolean;
    isHeadfulStarting: boolean;
    onRun: () => void;
    onStop?: () => void;
    onOpenHeadful: () => void;
    onStopHeadful?: () => void;
}

const BottomActionBar: React.FC<BottomActionBarProps> = ({
    isExecuting,
    isStopping,
    isHeadfulOpen,
    isHeadfulStarting,
    onRun,
    onStop,
    onOpenHeadful,
    onStopHeadful,
}) => {
    return (
        <div className="editor-action-bar fixed bottom-8 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 p-2 rounded-full">
            <span className="bg-run-control">
                <LoadingButton variant="primary" icon={IconPlayerPlay} loading={isExecuting} loadingLabel={isStopping ? 'Stopping...' : 'Running...'}
                    disabled={isExecuting || isHeadfulOpen || isHeadfulStarting}
                    title="Run Task (Ctrl + Enter)" label="Run Task (Ctrl + Enter)" onClick={onRun}>
                    Run Task
                </LoadingButton>
            </span>
            {isExecuting && (
                <IconButton icon={isStopping ? IconLoader2 : IconPlayerStop} variant="secondary"
                    label={isStopping ? 'Stopping task' : 'Stop task'} disabled={isStopping}
                    onClick={() => onStop?.()} />
            )}
            <LoadingButton icon={isHeadfulOpen ? IconPlayerStop : IconBrowserMaximize}
                loading={isHeadfulStarting} loadingLabel="Opening browser…" disabled={isExecuting}
                pressed={isHeadfulOpen} title={isHeadfulOpen ? 'Stop headful browser' : 'Open browser to log in'}
                onClick={() => isHeadfulOpen ? onStopHeadful?.() : onOpenHeadful()}>
                {isHeadfulOpen ? 'Close browser' : 'Open browser'}
            </LoadingButton>
        </div>
    );
};

export default BottomActionBar;
