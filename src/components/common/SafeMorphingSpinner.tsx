import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { ComponentProps } from 'react';
import { Button, type LoadingButton } from 'bubblgum';
import { MorphLoader } from 'bubblgum/motion';
import { shapes } from 'bubblgum/shapes';

const reduced = () => typeof window !== 'undefined' && (window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduce');
const subscribe = (notify: () => void) => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    media.addEventListener('change', notify);
    const observer = new MutationObserver(notify);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
    return () => { media.removeEventListener('change', notify); observer.disconnect(); };
};

/** Use Bubblgum's own morph engine while keeping observer and frame callbacks
 * scoped to a mounted element. The 0.1.0 Spinner could restart its animation
 * after unmount, causing a null-SVG-ref exception during rapid navigation. */
export default function SafeMorphingSpinner({ label = 'Loading', size = 'small' }: { label?: string; size?: 'small' | 'standard' | 'large' }) {
    const reduce = useSyncExternalStore(subscribe, reduced, () => true);
    const element = useRef<HTMLSpanElement>(null);
    const path = useRef<SVGPathElement>(null);
    const group = useRef<SVGGElement>(null);
    useEffect(() => {
        const host = element.current, shape = path.current, rotation = group.current;
        if (!host || !shape || !rotation) return;
        if (reduce || typeof shape.getTotalLength !== 'function' || typeof shape.getPointAtLength !== 'function' || typeof IntersectionObserver === 'undefined') { shape.setAttribute('d', shapes.flower.path); rotation.removeAttribute('transform'); return; }
        const loader = new MorphLoader({ settings: { duration: 550, hold: 0, rotation: 250 } });
        let disposed = false, visible = true, frame = 0, previous = 0;
        const cancel = () => { cancelAnimationFrame(frame); frame = 0; previous = 0; };
        const tick = (now: number) => {
            frame = 0;
            if (disposed || !host.isConnected || !visible || document.hidden) return;
            const next = loader.step(previous ? Math.min(0.04, (now - previous) / 1000) : 0);
            previous = now;
            shape.setAttribute('d', next.path);
            rotation.setAttribute('transform', `rotate(${next.rotation} 50 50)`);
            frame = requestAnimationFrame(tick);
        };
        const sync = () => {
            cancel();
            if (!disposed && host.isConnected && visible && !document.hidden) frame = requestAnimationFrame(tick);
        };
        const observer = new IntersectionObserver(([entry]) => { if (disposed || !entry) return; visible = entry.isIntersecting; sync(); });
        observer.observe(host);
        document.addEventListener('visibilitychange', sync);
        sync();
        return () => { disposed = true; observer.disconnect(); cancel(); document.removeEventListener('visibilitychange', sync); };
    }, [reduce]);
    return <span ref={element} className="bg-spinner" data-size={size} role="status" aria-label={label}>
        <svg viewBox="0 0 100 100" aria-hidden="true"><g ref={group}><path ref={path} fill="currentColor" d={shapes.flower.path} /></g></svg>
    </span>;
}

/** Keep the original Bubblgum button's styling without the unsafe bundled spinner. */
export function SafeLoadingButton({ loading = false, loadingLabel = 'Loading', disabled, children, icon, label, ...props }: ComponentProps<typeof LoadingButton>) {
    const state = { busy: loading, leading: loading ? <SafeMorphingSpinner size="small" label={loadingLabel} /> : null };
    return <Button {...props} {...state} disabled={disabled || loading} icon={loading ? undefined : icon} label={loading ? loadingLabel : label}>
        {loading ? loadingLabel : children}
    </Button>;
}
