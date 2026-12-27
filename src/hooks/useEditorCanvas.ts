import { useState, useEffect, useRef, useCallback } from 'react';

// The 384px entry card is centered inside the 500px graph column.
export function getInitialCanvasCamera(viewportWidth: number) {
    const width = viewportWidth > 0 ? viewportWidth : 1000;
    const scale = Math.min(1, Math.max(0.25, (width - 24) / 384));
    return { scale, offset: { x: (width - 500 * scale) / 2, y: width <= 560 ? Math.max(20, 96 - 60 * scale) : 20 } };
}

export const useEditorCanvas = () => {
    const [canvasOffset, setCanvasOffset] = useState({ x: 0, y: 0 });
    const [canvasScale, setCanvasScale] = useState(1);
    const isPanningRef = useRef(false);
    const panStartRef = useRef({ x: 0, y: 0, offsetX: 0, offsetY: 0 });
    const spaceHeldRef = useRef(false);
    const canvasViewportRef = useRef<HTMLDivElement | null>(null);
    const autoFitRef = useRef(true);
    const canvasScaleRef = useRef(canvasScale);

    useEffect(() => {
        canvasScaleRef.current = canvasScale;
    }, [canvasScale]);

    const resetCamera = useCallback(() => {
        autoFitRef.current = true;
        const camera = getInitialCanvasCamera(canvasViewportRef.current?.clientWidth || 0);
        canvasScaleRef.current = camera.scale;
        setCanvasScale(camera.scale);
        setCanvasOffset(camera.offset);
    }, []);

    // Fit initial content on narrow devices, and preserve a manually adjusted
    // camera's central world point when the viewport changes size.
    useEffect(() => {
        const vp = canvasViewportRef.current;
        if (!vp) return;
        resetCamera();
        let lastWidth = vp.clientWidth;
        let lastHeight = vp.clientHeight;
        const observer = new ResizeObserver(() => {
            const width = vp.clientWidth, height = vp.clientHeight;
            if (!width || !height || (width === lastWidth && height === lastHeight)) return;
            const dx = (width - lastWidth) / 2, dy = (height - lastHeight) / 2;
            lastWidth = width; lastHeight = height;
            if (autoFitRef.current) resetCamera();
            else setCanvasOffset(prev => ({ x: prev.x + dx, y: prev.y + dy }));
        });
        observer.observe(vp);
        return () => observer.disconnect();
    }, [resetCamera]);

    const zoomBy = useCallback((factor: number) => {
        autoFitRef.current = false;
        const vp = canvasViewportRef.current;
        const x = (vp?.clientWidth || 1000) / 2;
        const y = (vp?.clientHeight || 720) / 2;
        const current = canvasScaleRef.current;
        const scale = Math.min(2, Math.max(0.25, current * factor));
        const ratio = scale / current;
        setCanvasOffset(prev => ({ x: x - ratio * (x - prev.x), y: y - ratio * (y - prev.y) }));
        canvasScaleRef.current = scale;
        setCanvasScale(scale);
    }, []);

    // Native wheel listener for ctrl+scroll zoom (React onWheel is passive and can't preventDefault)
    useEffect(() => {
        const vp = canvasViewportRef.current;
        if (!vp) return;
        const handleWheel = (e: WheelEvent) => {
            e.preventDefault();
            autoFitRef.current = false;
            if (e.ctrlKey || e.metaKey) {
                const rect = vp.getBoundingClientRect();
                const mouseX = e.clientX - rect.left;
                const mouseY = e.clientY - rect.top;
                const curScale = canvasScaleRef.current;
                const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
                const newScale = Math.min(2, Math.max(0.25, curScale * zoomFactor));
                const scaleRatio = newScale / curScale;
                setCanvasOffset(prev => ({
                    x: mouseX - scaleRatio * (mouseX - prev.x),
                    y: mouseY - scaleRatio * (mouseY - prev.y),
                }));
                canvasScaleRef.current = newScale;
                setCanvasScale(newScale);
            } else {
                // Normal scroll → pan
                setCanvasOffset(prev => ({ x: prev.x - e.deltaX, y: prev.y - e.deltaY }));
            }
        };
        vp.addEventListener('wheel', handleWheel, { passive: false });
        return () => vp.removeEventListener('wheel', handleWheel);
    }, []);

    const startPanning = useCallback((e: React.PointerEvent) => {
        autoFitRef.current = false;
        isPanningRef.current = true;
        panStartRef.current = { x: e.clientX, y: e.clientY, offsetX: canvasOffset.x, offsetY: canvasOffset.y };
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    }, [canvasOffset]);

    const handlePanning = useCallback((e: PointerEvent) => {
        if (!isPanningRef.current) return;
        const dx = e.clientX - panStartRef.current.x;
        const dy = e.clientY - panStartRef.current.y;
        setCanvasOffset({ x: panStartRef.current.offsetX + dx, y: panStartRef.current.offsetY + dy });
    }, []);

    const stopPanning = useCallback(() => {
        isPanningRef.current = false;
    }, []);

    return {
        canvasOffset,
        setCanvasOffset,
        canvasScale,
        setCanvasScale,
        resetCamera,
        zoomBy,
        canvasViewportRef,
        spaceHeldRef,
        isPanning: isPanningRef,
        startPanning,
        handlePanning,
        stopPanning,
    };
};
