import { useMemo, useRef, useEffect, useState } from 'react';
import { useModalFocus } from '../../hooks/useModalFocus';
import TablerIcon from '../TablerIcon';
import { Action } from '../../types';
import { EDITOR_ACTION_CATALOG, getActionIconColor } from './actionCatalog';

interface ActionPaletteProps {
    open: boolean;
    query: string;
    onQueryChange: (value: string) => void;
    onClose: () => void;
    onSelect: (type: Action['type']) => void;
}

const ActionPalette: React.FC<ActionPaletteProps> = ({ open, query, onQueryChange, onClose, onSelect }) => {
    const inputRef = useRef<HTMLInputElement | null>(null);
    const modalRef = useRef<HTMLDivElement>(null);
    useModalFocus(open, modalRef);
    const scrollContainerRef = useRef<HTMLDivElement | null>(null);
    const [activeIndex, setActiveIndex] = useState(-1);

    useEffect(() => {
        if (open) {
            setActiveIndex(-1);
            const timer = setTimeout(() => inputRef.current?.focus(), 50);
            return () => clearTimeout(timer);
        }
    }, [open]);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        return !q ? EDITOR_ACTION_CATALOG : EDITOR_ACTION_CATALOG.filter((item) =>
            item.label.toLowerCase().includes(q) || item.description.toLowerCase().includes(q)
        );
    }, [query]);

    useEffect(() => {
        setActiveIndex(-1);
    }, [query]);

    useEffect(() => {
        if (open && scrollContainerRef.current) {
            const activeEl = scrollContainerRef.current.querySelector(`[data-index="${activeIndex}"]`) as HTMLElement;
            if (activeEl) {
                activeEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            }
        }
    }, [activeIndex, open]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Escape') {
            if (query) {
                e.stopPropagation();
                onQueryChange('');
            } else {
                e.stopPropagation();
                onClose();
            }
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex(prev => prev === -1 ? 0 : (prev + 2 < filtered.length ? prev + 2 : prev));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex(prev => prev <= 0 ? -1 : prev - 2);
        } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            setActiveIndex(prev => prev === -1 ? 0 : (prev + 1 < filtered.length ? prev + 1 : prev));
        } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            setActiveIndex(prev => prev <= 0 ? -1 : prev - 1);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (filtered[activeIndex]) {
                onSelect(filtered[activeIndex].type);
            }
        }
    };

    if (!open) return null;

    return (
        <div
            className="theme-modal-backdrop fixed inset-0 z-[190] flex items-center justify-center backdrop-blur-sm px-6"
            onClick={onClose}
        >
            <div
                ref={modalRef}
                role="dialog" aria-modal="true" aria-label="Add block" tabIndex={-1}
                onKeyDown={event => { if (event.key === 'Escape' && !event.defaultPrevented) { event.stopPropagation(); onClose(); } }}
                className="theme-modal-elevation action-palette-modal w-full max-w-xl rounded-2xl border p-6 animate-in fade-in zoom-in-95 duration-200"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between mb-4">
                    <div>
                        <p className="text-base font-semibold normal-case tracking-normal theme-text">Add block</p>
                        <p className="text-xs theme-text-muted mt-1">Search actions and control flow blocks.</p>
                    </div>
                    <button
                        onClick={onClose}
                        className="action-palette-icon-button p-2 rounded-xl transition-all focus:outline-none focus-visible:ring-2"
                        aria-label="Close"
                        title="Close palette"
                    >
                        <TablerIcon name="close" className="text-base" />
                    </button>
                </div>
                <div className="relative group/search">
                    <input
                        ref={inputRef}
                        data-initial-focus
                        role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="action-palette-listbox"
                        value={query}
                        onChange={(e) => onQueryChange(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Search actions, e.g. click or while"
                        aria-label="Search actions"
                        aria-activedescendant={filtered[activeIndex] ? `action-item-${filtered[activeIndex].type}` : undefined}
                        className="action-palette-input w-full rounded-xl border px-4 py-3 pr-10 text-sm focus:outline-none transition-all focus-visible:ring-2"
                    />
                    {query && (
                        <button
                            onClick={() => { onQueryChange(''); inputRef.current?.focus(); }}
                            className="min-w-6 min-h-6 action-palette-clear absolute right-3 top-1/2 -translate-y-1/2 transition-colors"
                            aria-label="Clear search"
                            title="Clear search"
                        >
                            <TablerIcon name="cancel" className="text-lg" />
                        </button>
                    )}
                </div>
                <div ref={scrollContainerRef} className="mt-4 max-h-[400px] overflow-y-auto custom-scrollbar pr-1">
                    <div className="grid grid-cols-2 gap-1 pb-2" id="action-palette-listbox" role="listbox" aria-label="Available actions">
                        {filtered.map((item, idx) => (
                            <button
                                key={item.type}
                                id={`action-item-${item.type}`}
                                data-index={idx}
                                role="option" tabIndex={-1}
                                aria-selected={idx === activeIndex}
                                onClick={() => onSelect(item.type)}
                                className={`action-palette-item flex items-start gap-3 text-left p-3 border transition-[background-color,border-color,box-shadow] group focus:outline-none focus-visible:ring-2 ${idx === activeIndex ? 'action-palette-item-active ring-1' : ''}`}
                            >
                                <TablerIcon
                                    name={item.icon || 'extension'}
                                    className="action-palette-item-icon text-xl transition-colors shrink-0 mt-0.5"
                                    style={{ color: getActionIconColor(item.type) }}
                                />
                                <div>
                                    <div className="action-palette-item-title text-sm font-semibold mb-0.5">{item.label}</div>
                                    <div className="action-palette-item-description text-xs line-clamp-2 leading-snug">{item.description}</div>
                                </div>
                            </button>
                        ))}
                    </div>
                    {filtered.length === 0 && (
                        <div className="flex flex-col items-center justify-center py-12 text-center space-y-3">
                            <TablerIcon name="search_off" className="text-4xl text-white/10" />
                            <div className="space-y-1">
                                <p className="text-xs font-bold tracking-wide text-white/40">No matches found</p>
                                <p className="text-xs text-gray-600">Try a different search term or browse the catalog.</p>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ActionPalette;
