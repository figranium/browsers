import { useState, useEffect, useRef, useCallback } from 'react';

export const useEditorCanvas = () => {
    const [canvasOffset, setCanvasOffset] = useState({ x: 0, y: 0 });
    const [canvasScale, setCanvasScale] = useState(1);
    const isPanningRef = useRef(false);
    const panStartRef = useRef({ x: 0, y: 0, offsetX: 0, offsetY: 0 });
    const spaceHeldRef = useRef(false);
    const canvasViewportRef = useRef<HTMLDivElement | null>(null);
    const hasInitializedCanvas = useRef(false);
    const canvasScaleRef = useRef(canvasScale);

    useEffect(() => {
        canvasScaleRef.current = canvasScale;
    }, [canvasScale]);

    const centerCanvas = useCallback(() => {
        const width = canvasViewportRef.current?.clientWidth || 1000;
        const scale = Math.min(1, Math.max(0.25, (width - 32) / 384));
        setCanvasScale(scale);
        // The origin is the 500px graph wrapper, with a 60px inset above the start node.
        setCanvasOffset({ x: (width - 500 * scale) / 2, y: 100 - 60 * scale });
    }, []);

    useEffect(() => {
        if (hasInitializedCanvas.current) return;
        hasInitializedCanvas.current = true;
        centerCanvas();
    }, [centerCanvas]);

    // Native wheel listener for ctrl+scroll zoom (React onWheel is passive and can't preventDefault)
    useEffect(() => {
        const vp = canvasViewportRef.current;
        if (!vp) return;
        const handleWheel = (e: WheelEvent) => {
            e.preventDefault();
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
        centerCanvas,
        canvasOffset,
        setCanvasOffset,
        canvasScale,
        setCanvasScale,
        canvasViewportRef,
        spaceHeldRef,
        isPanning: isPanningRef,
        startPanning,
        handlePanning,
        stopPanning,
    };
};
