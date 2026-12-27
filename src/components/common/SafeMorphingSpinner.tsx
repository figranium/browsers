import { useSyncExternalStore } from 'react';
import { MorphingSpinner } from 'bubblgum';
import { shapes } from 'bubblgum/shapes';

const reduced = () => typeof window !== 'undefined' && (window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduce');
const subscribe = (notify: () => void) => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    media.addEventListener('change', notify);
    const observer = new MutationObserver(notify);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
    return () => { media.removeEventListener('change', notify); observer.disconnect(); };
};

/** Avoid scheduling the morphing animation in reduced-motion mode. The same
 * Bubblgum shape and status semantics remain available without animation. */
export default function SafeMorphingSpinner({ label = 'Loading', size = 'small' }: { label?: string; size?: 'small' | 'standard' }) {
    const reduce = useSyncExternalStore(subscribe, reduced, () => true);
    if (!reduce) return <MorphingSpinner size={size} label={label} />;
    return <span className="bg-spinner" data-size={size} role="status" aria-label={label}>
        <svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d={shapes.flower.path} /></svg>
    </span>;
}
