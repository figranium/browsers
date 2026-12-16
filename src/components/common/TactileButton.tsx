import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, type ButtonHTMLAttributes } from 'react';
import { SoftBody, type BodyFrame, type Context } from 'bubblgum/motion';

interface TactileButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    motionContext?: Context;
}

/** A native, fully semantic button for workspace controls whose existing
 * focus/ARIA/layout contracts need to be preserved. Uses Bubblgum's actual
 * SoftBody contour and content motion, independently of the hit target. */
const TactileButton = forwardRef<HTMLButtonElement, TactileButtonProps>(function TactileButton(
    { children, className = '', motionContext = 'standard', ...props }, forwardedRef,
) {
    const button = useRef<HTMLButtonElement>(null);
    const visual = useRef<SVGSVGElement>(null);
    const path = useRef<SVGPathElement>(null);
    const content = useRef<HTMLSpanElement>(null);
    useImperativeHandle(forwardedRef, () => button.current!, []);

    useLayoutEffect(() => {
        const el = button.current!, svg = visual.current!, contour = path.current!, label = content.current!;
        const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
        let body: SoftBody | undefined, frame = 0, last = 0, until = 0;
        let pointer: number | null = null, keyboard = false;
        const reduced = () => preference.matches || document.documentElement.dataset.motion === 'reduce' || el.disabled;
        const draw = (value: BodyFrame) => {
            const selected = el.getAttribute('aria-current') === 'page' || el.getAttribute('aria-pressed') === 'true';
            const scale = selected && !reduced() ? 1.06 : 1;
            contour.setAttribute('d', value.path);
            svg.style.transform = `translate(${value.x}px, ${value.y}px) scale(${scale})`;
            label.style.transform = `translate(${value.contentX}px, ${value.contentY}px) scale(${value.contentScale})`;
            label.style.fontVariationSettings = `"wght" ${Math.max(400, value.weight)}, "ROND" ${Math.max(25, value.roundness)}`;
        };
        const cancelFrame = () => { if (frame) cancelAnimationFrame(frame); frame = 0; };
        const tick = (now: number) => {
            frame = 0;
            if (!body || document.hidden || !el.isConnected) return;
            body.reduced = reduced();
            draw(body.step(Math.min(.1, Math.max(0, (now - last) / 1000))));
            last = now;
            if (!body.reduced && now < until) frame = requestAnimationFrame(tick);
        };
        const wake = () => {
            if (!body || document.hidden) return;
            body.reduced = reduced();
            if (body.reduced) { cancelFrame(); draw(body.step(1 / 60)); return; }
            until = performance.now() + 1300;
            if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
        };
        const measure = () => {
            const width = el.offsetWidth, height = el.offsetHeight;
            if (!width || !height) return;
            const w = Math.max(width, height);
            if (!body || body.width !== w || body.height !== height) {
                body = new SoftBody({ width: w, height, context: motionContext, reduced: reduced() });
                svg.setAttribute('viewBox', `${-w / 2} ${-height / 2} ${w} ${height}`);
                el.dataset.tactileReady = 'true';
                draw(body.snapshot());
            }
        };
        const position = (event: PointerEvent) => {
            const rect = el.getBoundingClientRect();
            body?.setPointer((event.clientX - rect.left - rect.width / 2) * (el.offsetWidth / (rect.width || 1)), (event.clientY - rect.top - rect.height / 2) * (el.offsetHeight / (rect.height || 1)));
        };
        const reset = () => {
            body?.cancel(); body?.leave(); pointer = null; keyboard = false; wake();
        };
        const enter = (event: PointerEvent) => {
            if (reduced() || event.pointerType === 'touch' || pointer !== null) return;
            body?.setInput('mouse'); position(event); wake();
        };
        const move = (event: PointerEvent) => {
            if (reduced() || (pointer !== null && pointer !== event.pointerId) || (event.pointerType === 'touch' && pointer === null)) return;
            position(event);
            if (body?.yielded) reset(); else wake();
        };
        const down = (event: PointerEvent) => {
            if (reduced() || event.button !== 0 || pointer !== null) return;
            pointer = event.pointerId; body?.setInput(event.pointerType === 'touch' ? 'touch' : 'mouse');
            position(event); body?.pressDown(); wake();
        };
        const up = (event: PointerEvent) => {
            if (pointer !== event.pointerId) return;
            pointer = null; body?.release();
            if (event.pointerType === 'touch' || !el.matches(':hover')) body?.leave();
            wake();
        };
        const leave = () => {
            if (pointer !== null) reset(); else { body?.leave(); wake(); }
        };
        const keyDown = (event: KeyboardEvent) => {
            if (reduced() || event.repeat || !['Enter', ' '].includes(event.key)) return;
            keyboard = true; body?.leave(); body?.pressDown(); wake();
        };
        const keyUp = (event: KeyboardEvent) => {
            if (keyboard && ['Enter', ' '].includes(event.key)) { keyboard = false; body?.release(); wake(); }
        };
        const visibility = () => { if (document.hidden) { cancelFrame(); body?.cancel(); body?.leave(); pointer = null; keyboard = false; } else wake(); };
        const resize = new ResizeObserver(measure);
        const observer = new MutationObserver(() => { if (el.disabled || reduced()) reset(); else wake(); });
        const events = [
            ['pointerenter', enter], ['pointermove', move], ['pointerdown', down], ['pointerup', up],
            ['pointerleave', leave], ['pointercancel', reset], ['keydown', keyDown], ['keyup', keyUp], ['blur', reset],
        ] as const;
        for (const [event, listener] of events) el.addEventListener(event, listener as EventListener);
        resize.observe(el); measure();
        observer.observe(el, { attributes: true, attributeFilter: ['disabled', 'aria-current', 'aria-pressed'] });
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
        preference.addEventListener('change', reset);
        document.addEventListener('visibilitychange', visibility);
        return () => {
            cancelFrame(); resize.disconnect(); observer.disconnect();
            preference.removeEventListener('change', reset);
            document.removeEventListener('visibilitychange', visibility);
            for (const [event, listener] of events) el.removeEventListener(event, listener as EventListener);
            delete el.dataset.tactileReady;
        };
    }, [motionContext]);

    return (
        <button ref={button} {...props} className={`tactile-button ${className}`}>
            <svg ref={visual} className="tactile-skin" aria-hidden="true" focusable="false"><path ref={path} /></svg>
            <span ref={content} className="tactile-content">{children}</span>
        </button>
    );
});

export default TactileButton;
