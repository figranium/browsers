import { Link } from 'react-router-dom';
import { IconArrowUpRight, IconCircleCheck, IconAlertCircle, IconClock, IconActivity, IconApi, IconCoins, IconStack2 } from '@tabler/icons-react';
import type { Execution } from '../types';
import { normalizeTaskOutcome } from '../utils/taskOutcome';
import OutcomeIcon from './OutcomeIcon';

const symbols = {
    Tasks: IconStack2, Executions: IconActivity, 'Total runs': IconActivity,
    'Failed executions': IconAlertCircle, Failed: IconAlertCircle,
    Successful: IconCircleCheck, 'Success rate': IconCircleCheck, 'CU remaining': IconCoins,
    'API runs': IconApi, 'Average runtime': IconClock,
};

export function RunSummary({ metrics }: { metrics: {label: string; value: string | number}[] }) {
    return <dl className="run-summary" aria-label="Workspace statistics">
        {metrics.map(({label, value}) => {
            const Icon = symbols[label as keyof typeof symbols] ?? IconActivity;
            return <div key={label} data-metric={label}>
                <dt><Icon size={19} aria-hidden />{label}</dt>
                <dd>{value}</dd>
            </div>;
        })}
    </dl>;
}

export function RecentRuns({ executions }: { executions: Execution[] }) {
    const recent = [...executions].sort((a, b) => b.timestamp - a.timestamp).slice(0, 6);
    return <aside className="recent-runs">
        <h2>Recent runs</h2>
        {recent.map(run => <Link key={run.id} to={'/executions/' + run.id}>
            {run.phase && run.phase !== 'finished' ? <IconClock size={20} /> :
                <OutcomeIcon outcome={normalizeTaskOutcome(run.outcome, run.status)} />}
            <span className="min-w-0">
                <strong className="block truncate">{run.taskName || run.path}</strong>
                <small>{new Date(run.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</small>
            </span>
        </Link>)}
        {!recent.length && <p>Run a task to see its result here.</p>}
        <Link className="all-runs" to="/executions">All executions <IconArrowUpRight size={17} /></Link>
    </aside>;
}
