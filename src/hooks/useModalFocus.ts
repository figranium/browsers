import { useLayoutEffect, type RefObject } from 'react';

/** Keep custom (non-native) modal dialogs keyboard-contained and return focus
 * to their opener. Native <dialog> components already provide containment. */
export function useModalFocus(open: boolean, ref: RefObject<HTMLElement | null>) {
    useLayoutEffect(() => {
        const modal = ref.current;
        if (!open || !modal) return;
        const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const focusable = () => Array.from(modal.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [contenteditable="true"], [tabindex]'))
            .filter(element => element.tabIndex >= 0 && !element.closest('[inert], [hidden], [aria-hidden="true"]') && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden');
        const initial = modal.querySelector<HTMLElement>('[data-initial-focus]') ?? focusable()[0] ?? modal;
        initial.focus({ preventScroll: true });
        const trap = (event: KeyboardEvent) => {
            if (event.key !== 'Tab' || event.defaultPrevented || !modal.contains(document.activeElement)) return;
            // Do not interfere with a nested native or custom dialog.
            const nearest = document.activeElement?.closest('[role="dialog"], [role="alertdialog"], dialog[open]');
            if (nearest && nearest !== modal) return;
            const items = focusable();
            if (!items.length) { event.preventDefault(); modal.focus(); return; }
            const first = items[0], last = items[items.length - 1];
            if (event.shiftKey && (document.activeElement === first || document.activeElement === modal)) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        };
        modal.addEventListener('keydown', trap);
        return () => {
            modal.removeEventListener('keydown', trap);
            if (previous?.isConnected && (modal.contains(document.activeElement) || document.activeElement === document.body)) previous.focus({ preventScroll: true });
        };
    }, [open, ref]);
}
