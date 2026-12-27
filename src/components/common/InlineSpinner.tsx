import MorphingSpinner from './SafeMorphingSpinner';

export default function InlineSpinner({ label = 'Loading' }: { label?: string }) {
    return <span className="inline-spinner"><MorphingSpinner size="small" label={label} /></span>;
}
