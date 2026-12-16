import { AlertDialog, Button, ButtonGroup } from 'bubblgum';
import { useEffect, useRef, useState } from 'react';
import { ConfirmRequest } from '../../types';

interface CenterConfirmProps {
    request: ConfirmRequest;
    onResolve: (result: boolean) => void;
}

export default function CenterConfirm({ request, onResolve }: CenterConfirmProps) {
    const [open, setOpen] = useState(true);
    const result = useRef<boolean | undefined>(undefined);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);
    const resolve = (value: boolean) => {
        if (result.current !== undefined) return;
        result.current = value;
        setOpen(false);
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduce';
        timer.current = setTimeout(() => onResolve(value), reduced ? 0 : 400);
    };
    return (
        <AlertDialog open={open} title={request.title ?? 'Confirm'} onClose={() => resolve(false)}
            actions={<ButtonGroup label="Confirmation actions">
                <Button variant="secondary" onClick={() => resolve(false)}>{request.cancelLabel ?? 'Cancel'}</Button>
                <Button variant="primary" onClick={() => resolve(true)}>{request.confirmLabel ?? 'Confirm'}</Button>
            </ButtonGroup>}>
            <p className="text-sm theme-text">{request.message}</p>
        </AlertDialog>
    );
}
