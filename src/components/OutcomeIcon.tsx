import { TaskOutcome } from '../types';
import { taskOutcomeLabel } from '../utils/taskOutcome';

interface OutcomeIconProps {
    outcome: TaskOutcome;
}

/** Outcome text is visible, rather than relying on a colored pictogram. */
export default function OutcomeIcon({ outcome }: OutcomeIconProps) {
    return <span className="text-xs theme-text-muted">{taskOutcomeLabel(outcome)}</span>;
}
