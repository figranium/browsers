import React from 'react';
import TablerIcon from '../TablerIcon';
import ResultsPane from './ResultsPane';
import { Results, ConfirmRequest } from '../../types';

interface ResultsDrawerProps {
    isOpen: boolean;
    onToggle: () => void;
    results: Results | null;
    pinnedResults?: Results | null;
    isExecuting: boolean;
    isHeadfulOpen: boolean;
    runId?: string | null;
    mode?: string;
    onConfirm: (request: string | ConfirmRequest) => Promise<boolean>;
    onNotify: (message: string, tone?: 'success' | 'error') => void;
    onPinResults?: (results: Results) => void;
    onUnpinResults?: () => void;
}

const ResultsDrawer: React.FC<ResultsDrawerProps> = ({
    isOpen,
    onToggle,
    results,
    pinnedResults,
    isExecuting,
    isHeadfulOpen,
    runId,
    mode,
    onConfirm,
    onNotify,
    onPinResults,
    onUnpinResults,
}) => {
    return (
        <div
            aria-label="Task results" role="region" className={`editor-results-drawer fixed right-0 w-[420px] max-w-[90vw]  transition-transform duration-500 ease-in-out z-40 transform ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}
        >
            <button
                onClick={onToggle}
                className={`editor-results-grip absolute top-1/2 -left-12 -translate-y-1/2 w-10 h-24 bg-[var(--app-surface-2)] border border-r-0 border-white/10 rounded-l-xl flex items-center justify-center cursor-pointer shadow-[-8px_0_15px_rgba(0,0,0,0.5)] transition-all hover:bg-[var(--app-surface-3)] hover:w-11 hover:-left-14 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50`}
                aria-expanded={isOpen}
                aria-controls="task-results-content"
                aria-label={isOpen ? "Close Results Drawer" : "Open Results Drawer"}
                title={isOpen ? "Close Results Drawer" : "Open Results Drawer"}
            >
                <TablerIcon name="data_object" className={`text-white/30 text-xl transition-transform duration-500 ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            <div id="task-results-content" inert={!isOpen} className="h-full w-full overflow-y-auto custom-scrollbar p-4">
                <ResultsPane
                    results={results}
                    pinnedResults={pinnedResults}
                    isExecuting={isExecuting}
                    isHeadful={isHeadfulOpen}
                    runId={runId}
                    mode={mode}
                    onConfirm={onConfirm}
                    onNotify={onNotify}
                    onPin={onPinResults}
                    onUnpin={onUnpinResults}
                    fullWidth={true}
                    stackCaptureAndLog
                />
            </div>
        </div>
    );
};

export default ResultsDrawer;
