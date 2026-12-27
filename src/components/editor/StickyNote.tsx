import React, { useState, useRef, useCallback, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { StickyNote as StickyNoteType, StickyNoteColor } from '../../types';
import TablerIcon from '../TablerIcon';
import CopyButton from '../CopyButton';
import { useModalFocus } from '../../hooks/useModalFocus';
import { normalizeStickyNoteContent } from '../../utils/stickyNotes';

interface StickyNoteProps {
    note: StickyNoteType;
    canvasScale: number;
    isSelected?: boolean;
    onUpdate: (id: string, updates: Partial<StickyNoteType>) => void;
    onDelete: (id: string) => void;
    onDuplicate: (note: StickyNoteType) => void;
}

const COLOR_STYLES: Record<StickyNoteColor, { bg: string; border: string; header: string }> = {
    default: {
        bg: 'var(--app-sticky-default-bg)',
        border: 'var(--app-sticky-default-border)',
        header: 'var(--app-sticky-default-header)',
    },
    yellow: {
        bg: 'rgba(250,204,21,0.14)',
        border: 'rgba(250,204,21,0.40)',
        header: 'rgba(250,204,21,0.20)',
    },
    pink: {
        bg: 'rgba(236,72,153,0.14)',
        border: 'rgba(236,72,153,0.40)',
        header: 'rgba(236,72,153,0.20)',
    },
    green: {
        bg: 'rgba(34,197,94,0.14)',
        border: 'rgba(34,197,94,0.40)',
        header: 'rgba(34,197,94,0.20)',
    },
    purple: {
        bg: 'rgba(168,85,247,0.14)',
        border: 'rgba(168,85,247,0.40)',
        header: 'rgba(168,85,247,0.20)',
    },
};

const COLOR_DOT: Record<StickyNoteColor, string> = {
    default: 'var(--app-sticky-default-dot)',
    yellow: '#facc15',
    pink: '#ec4899',
    green: '#22c55e',
    purple: '#a855f7',
};

const ALL_COLORS: StickyNoteColor[] = ['default', 'yellow', 'pink', 'green', 'purple'];
const MIN_NOTE_WIDTH = 180;
const MAX_NOTE_WIDTH = 2000;

const StickyNote: React.FC<StickyNoteProps> = ({ note, canvasScale, isSelected, onUpdate, onDelete, onDuplicate }) => {
    const normalizedContent = normalizeStickyNoteContent(note.content);
    const [isEditing, setIsEditing] = useState(normalizedContent === '');
    const [draft, setDraft] = useState(normalizedContent);
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
    const [dragPosition, setDragPosition] = useState<{ x: number; y: number } | null>(null);
    const [resizeWidth, setResizeWidth] = useState<number | null>(null);
    const noteRef = useRef<HTMLDivElement>(null);
    const editButton = useRef<HTMLButtonElement>(null);
    const optionsRef = useRef<HTMLElement>(null);
    const [optionsOpen, setOptionsOpen] = useState(false);
    const [geometry, setGeometry] = useState({ x: String(note.x), y: String(note.y), width: String(note.width) });
    const [geometryError, setGeometryError] = useState('');
    useModalFocus(optionsOpen, optionsRef);
    const openOptions = () => {
        setGeometry({ x: String(note.x), y: String(note.y), width: String(note.width) });
        setGeometryError('');
        setOptionsOpen(true);
    };
    const saveGeometry = (event: React.FormEvent) => {
        event.preventDefault();
        const x = Number(geometry.x), y = Number(geometry.y), width = Number(geometry.width);
        if (Object.values(geometry).some(value => !value.trim()) || ![x, y, width].every(Number.isSafeInteger) || width < MIN_NOTE_WIDTH || width > MAX_NOTE_WIDTH) {
            setGeometryError('Enter whole-number positions and a width from 180 to 2000.');
            return;
        }
        onUpdate(note.id, { x, y, width });
        setOptionsOpen(false);
    };
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
    const resizeRef = useRef<{ startX: number; origWidth: number } | null>(null);

    const colors = COLOR_STYLES[note.color] || COLOR_STYLES.default;

    useEffect(() => {
        if (isEditing && textareaRef.current) {
            textareaRef.current.focus();
            textareaRef.current.select();
        }
    }, [isEditing]);

    useLayoutEffect(() => {
        if (!isEditing || !textareaRef.current) return;
        const textarea = textareaRef.current;
        textarea.style.height = 'auto';
        textarea.style.height = `${Math.max(120, textarea.scrollHeight)}px`;
    }, [draft, isEditing]);

    const getDragPosition = useCallback((clientX: number, clientY: number) => {
        if (!dragRef.current) return null;
        const dx = (clientX - dragRef.current.startX) / canvasScale;
        const dy = (clientY - dragRef.current.startY) / canvasScale;
        return {
            x: Math.round(dragRef.current.origX + dx),
            y: Math.round(dragRef.current.origY + dy),
        };
    }, [canvasScale]);

    // Keep drag feedback local and persist only once at the end of the gesture.
    // Persisting every pointermove creates many concurrent saves whose responses can
    // arrive out of order and snap the note back to stale coordinates.
    const handleDragPointerDown = useCallback((e: React.PointerEvent) => {
        e.stopPropagation();
        e.preventDefault();
        dragRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            origX: note.x,
            origY: note.y,
        };
        setDragPosition({ x: note.x, y: note.y });
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }, [note.x, note.y]);

    const handleDragPointerMove = useCallback((e: React.PointerEvent) => {
        e.stopPropagation();
        const next = getDragPosition(e.clientX, e.clientY);
        if (next) setDragPosition(next);
    }, [getDragPosition]);

    const handleDragPointerUp = useCallback((e: React.PointerEvent) => {
        e.stopPropagation();
        const next = getDragPosition(e.clientX, e.clientY) || dragPosition;
        dragRef.current = null;
        setDragPosition(null);
        if (next && (next.x !== note.x || next.y !== note.y)) {
            onUpdate(note.id, next);
        }
    }, [dragPosition, getDragPosition, note.id, note.x, note.y, onUpdate]);

    const getResizeWidth = useCallback((clientX: number) => {
        if (!resizeRef.current) return null;
        const dx = (clientX - resizeRef.current.startX) / canvasScale;
        return Math.min(MAX_NOTE_WIDTH, Math.max(MIN_NOTE_WIDTH, Math.round(resizeRef.current.origWidth + dx)));
    }, [canvasScale]);

    // Keep the resize preview local and persist the new width only when the
    // gesture finishes, matching the drag interaction's save behavior.
    const handleResizePointerDown = useCallback((e: React.PointerEvent) => {
        e.stopPropagation();
        e.preventDefault();
        resizeRef.current = { startX: e.clientX, origWidth: note.width };
        setResizeWidth(note.width);
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }, [note.width]);

    const handleResizePointerMove = useCallback((e: React.PointerEvent) => {
        e.stopPropagation();
        const next = getResizeWidth(e.clientX);
        if (next !== null) setResizeWidth(next);
    }, [getResizeWidth]);

    const handleResizePointerUp = useCallback((e: React.PointerEvent) => {
        e.stopPropagation();
        const next = getResizeWidth(e.clientX) ?? resizeWidth;
        resizeRef.current = null;
        setResizeWidth(null);
        if (next !== null && next !== note.width) onUpdate(note.id, { width: next });
    }, [getResizeWidth, note.id, note.width, onUpdate, resizeWidth]);

    const commitEdit = useCallback(() => {
        onUpdate(note.id, { content: normalizeStickyNoteContent(draft) });
        setIsEditing(false);
    }, [note.id, draft, onUpdate]);

    const displayX = dragPosition?.x ?? note.x;
    const displayY = dragPosition?.y ?? note.y;
    const displayWidth = resizeWidth ?? note.width;
    const displayHeight = note.height;

    return (
        <>
        <div
            ref={noteRef}
            data-sticky-note-id={note.id}
            className="absolute select-none group"
            style={{
                left: displayX,
                top: displayY,
                width: displayWidth,
                minHeight: displayHeight,
                zIndex: 5,
            }}
            onPointerDown={(e) => e.stopPropagation()}
            onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const padding = 8, menuW = 200, menuH = 164;
                const x = Math.min(Math.max(e.clientX + 12, padding), window.innerWidth - menuW - padding);
                const y = Math.min(Math.max(e.clientY + 12, padding), window.innerHeight - menuH - padding);
                setContextMenu({ x, y });
            }}
        >
            <div
                className="w-full min-h-full rounded-xl flex flex-col overflow-hidden"
                style={{
                    background: colors.bg,
                    border: `1px solid ${isSelected ? 'rgba(96,165,250,0.8)' : colors.border}`,
                    boxShadow: isSelected ? '0 0 0 2px rgba(59,130,246,0.4), var(--app-shadow-sticky)' : 'var(--app-shadow-sticky)',
                    color: 'var(--app-sticky-text)',
                }}
            >
                <div className="flex items-center justify-between gap-1 px-2 py-1" style={{ background: colors.header }}>
                    <button ref={editButton} type="button" className="sticky-note-control min-h-7 px-2 rounded focus-visible:ring-2 text-xs font-semibold"
                        onClick={() => { if (isEditing) commitEdit(); else { setDraft(normalizedContent); setIsEditing(true); } }}>
                        {isEditing ? 'Save note' : 'Edit note'}
                    </button>
                    <button type="button" className="sticky-note-control min-w-7 min-h-7 rounded focus-visible:ring-2"
                        aria-label="Sticky note options" title="Sticky note options" onClick={openOptions}>
                        <TablerIcon name="more_vert" className="text-sm" />
                    </button>
                </div>
                {/* Edit toolbar / drag handle */}
                <div
                    className={`sticky-note-toolbar flex flex-wrap gap-1 items-center justify-between px-2.5 cursor-grab active:cursor-grabbing shrink-0 touch-none ${isEditing ? 'sticky-note-toolbar--visible' : ''}`}
                    style={{ background: colors.header, pointerEvents: isEditing ? 'auto' : 'none' }}
                    aria-hidden={!isEditing}
                    inert={!isEditing}
                    onMouseDown={(e) => e.preventDefault()}
                    onPointerDown={handleDragPointerDown}
                    onPointerMove={handleDragPointerMove}
                    onPointerUp={handleDragPointerUp}
                    onPointerCancel={handleDragPointerUp}
                >
                    {/* Color swatches */}
                    <div className="flex items-center gap-1">
                        {ALL_COLORS.map((c) => (
                            <button
                                key={c}
                                className="w-6 h-6 rounded-full transition-all hover:scale-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
                                style={{
                                    background: COLOR_DOT[c],
                                    opacity: note.color === c ? 1 : 0.35,
                                    outline: note.color === c ? `1.5px solid ${COLOR_DOT[c]}` : 'none',
                                    outlineOffset: '1px',
                                }}
                                onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => { e.stopPropagation(); onUpdate(note.id, { color: c }); }}
                                title={`Set color to ${c}`}
                                aria-label={`Set color to ${c}`}
                                aria-pressed={note.color === c}
                            />
                        ))}
                    </div>

                    {/* Copy / delete buttons */}
                    <div className="flex items-center gap-1">
                        <CopyButton
                            text={normalizedContent}
                            title="Copy note"
                            className="sticky-note-control w-6 h-6 rounded flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
                            iconClassName="text-[14px]"
                        />
                        <button
                            className="sticky-note-control w-6 h-6 rounded flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => { e.stopPropagation(); onDelete(note.id); }}
                            title="Delete note"
                            aria-label="Delete note"
                        >
                            <TablerIcon name="delete" className="text-[14px]" />
                        </button>
                    </div>
                </div>

                {/* Content area */}
                <div
                    className="flex-1 min-h-0 custom-scrollbar"
                    onDoubleClick={() => { if (!isEditing) { setIsEditing(true); setDraft(normalizedContent); } }}
                >
                    {isEditing ? (
                        <textarea
                            ref={textareaRef}
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            aria-label="Sticky note content"
                            onBlur={(e) => { if (!noteRef.current?.contains(e.relatedTarget as Node)) commitEdit(); }}
                            onKeyDown={(e) => {
                                if (e.key === 'Escape' || ((e.ctrlKey || e.metaKey) && e.key === 'Enter')) {
                                    e.preventDefault();
                                    commitEdit();
                                    editButton.current?.focus();
                                }
                                e.stopPropagation();
                            }}
                            className="sticky-note-textarea w-full min-h-[120px] resize-none overflow-hidden bg-transparent px-3 py-2 font-mono text-xs focus:outline-none leading-relaxed"
                            style={{ color: 'var(--app-sticky-text)' }}
                            placeholder="Write markdown here..."
                            onClick={(e) => e.stopPropagation()}
                        />
                    ) : (
                        <div
                            className="sticky-note-markdown px-3 py-2 text-xs leading-relaxed cursor-text custom-scrollbar font-sans"
                            style={{ color: 'var(--app-sticky-text-muted)' }}
                        >
                            {normalizedContent ? (
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>{normalizedContent}</ReactMarkdown>
                            ) : (
                                <span style={{ color: 'var(--app-sticky-text-faint)' }} className="italic">Double-click to edit...</span>
                            )}
                        </div>
                    )}
                </div>

                <div
                    className="absolute right-0 top-0 h-full w-3 cursor-ew-resize touch-none opacity-0 transition-opacity group-hover:opacity-100"
                    title="Drag to resize note"
                    aria-hidden="true"
                    onPointerDown={handleResizePointerDown}
                    onPointerMove={handleResizePointerMove}
                    onPointerUp={handleResizePointerUp}
                    onPointerCancel={handleResizePointerUp}
                >
                    <div className="absolute right-1 top-1/2 h-8 w-px -translate-y-1/2 bg-white/40" />
                </div>
            </div>
        </div>

        {optionsOpen && createPortal(
            <div className="fixed inset-0 z-[205] flex items-center justify-center bg-black/70 p-4">
                <section ref={optionsRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Sticky note options"
                    className="w-full max-w-sm max-h-[90vh] overflow-auto rounded-2xl border theme-border p-5 theme-text"
                    style={{ background: 'var(--app-glass-modal)' }}
                    onKeyDown={e => { e.stopPropagation(); if (e.key === 'Escape') setOptionsOpen(false); }}>
                    <h2 className="text-lg font-bold">Sticky note options</h2>
                    <form className="mt-4 space-y-3" onSubmit={saveGeometry}>
                        {(['x', 'y', 'width'] as const).map(key => <label key={key} className="block text-sm">
                            {key === 'x' ? 'Horizontal position' : key === 'y' ? 'Vertical position' : 'Width'}
                            <input type="number" step="1" required value={geometry[key]} {...(key === 'width' ? { min: MIN_NOTE_WIDTH, max: MAX_NOTE_WIDTH } : {})}
                                onChange={e => setGeometry(old => ({ ...old, [key]: e.target.value }))}
                                className="mt-1 w-full rounded-lg border theme-border bg-[var(--app-input)] px-3 py-2 theme-text" />
                        </label>)}
                        {geometryError && <p role="alert">{geometryError}</p>}
                        <div className="flex flex-wrap gap-2">
                            <button className="app-button-secondary min-h-9 px-3" type="button" onClick={() => setOptionsOpen(false)}>Cancel</button>
                            <button className="app-button-primary min-h-9 px-3" type="submit">Apply position and width</button>
                        </div>
                    </form>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <button className="app-button-secondary min-h-9 px-3" type="button" onClick={() => { onDuplicate(note); setOptionsOpen(false); }}>Duplicate note</button>
                        <button className="app-button-danger min-h-9 px-3" type="button" onClick={() => { onDelete(note.id); setOptionsOpen(false); }}>Delete note</button>
                    </div>
                </section>
            </div>, document.body
        )}
        {contextMenu && createPortal(
            <>
                <div
                    className="fixed inset-0 z-40"
                    onClick={() => setContextMenu(null)}
                    onContextMenu={(e) => { e.preventDefault(); setContextMenu(null); }}
                />
                <div
                    className="fixed z-50 w-[200px] bg-[#0b0b0b] border border-white/10 rounded-xl shadow-2xl p-2 text-xs font-bold tracking-wide text-white/80"
                    style={{ left: contextMenu.x, top: contextMenu.y }}
                >
                    <button
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 transition-colors flex items-center gap-2.5"
                        onClick={() => { onDuplicate(note); setContextMenu(null); }}
                    >
                        <TablerIcon name="copy_all" className="text-[14px] text-white/40" />
                        Duplicate
                    </button>
                    <button
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 transition-colors flex items-center gap-2.5"
                        onClick={() => {
                            navigator.clipboard.writeText(normalizedContent).catch(() => {});
                            setContextMenu(null);
                        }}
                    >
                        <TablerIcon name="content_copy" className="text-[14px] text-white/40" />
                        Copy
                    </button>
                    <button
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 transition-colors flex items-center gap-2.5"
                        onClick={() => {
                            navigator.clipboard.writeText(normalizedContent).catch(() => {});
                            onDelete(note.id);
                            setContextMenu(null);
                        }}
                    >
                        <TablerIcon name="content_cut" className="text-[14px] text-white/40" />
                        Cut
                    </button>
                    <button
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 transition-colors text-red-400 flex items-center gap-2.5"
                        onClick={() => { onDelete(note.id); setContextMenu(null); }}
                    >
                        <TablerIcon name="delete" className="text-[14px] text-red-400/70" />
                        Delete
                    </button>
                </div>
            </>,
            document.body
        )}
        </>
    );
};

export default StickyNote;
