import React from 'react';
import { LoadingButton, IconButton } from 'bubblgum';
import { IconPlayerPlay, IconPlayerStop, IconBrowser } from '@tabler/icons-react';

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
    return <div className="studio-dock" role="group" aria-label="Task execution">
        <LoadingButton icon={IconBrowser} variant="secondary" loading={isHeadfulStarting} loadingLabel="Opening browser"
            onClick={isHeadfulOpen ? onStopHeadful : onOpenHeadful} disabled={isExecuting || isHeadfulStarting}>
            {isHeadfulOpen ? 'Close browser' : 'Open browser'}
        </LoadingButton>
        <LoadingButton icon={IconPlayerPlay} title="Run Task (Ctrl + Enter)" loading={isExecuting}
            loadingLabel={isStopping ? 'Stopping' : 'Running'} disabled={isExecuting || isHeadfulOpen || isHeadfulStarting} onClick={onRun}>
            Run Task
        </LoadingButton>
        {isExecuting && <IconButton label="Stop task" variant="destructive" icon={IconPlayerStop} disabled={isStopping} onClick={onStop} />}
    </div>;
};

export default BottomActionBar;
