import { Button } from 'bubblgum';
import { ConfirmRequest } from '../../types';

interface CenterConfirmProps {
    request: ConfirmRequest;
    onResolve: (result: boolean) => void;
}

const CenterConfirm: React.FC<CenterConfirmProps> = ({ request, onResolve }) => {
    return (
        <div className="theme-modal-backdrop fixed inset-0 z-[201] flex items-center justify-center backdrop-blur-sm px-6">
            <div
                className="w-full max-w-md rounded-[32px] p-8 text-center"
                style={{ background: 'var(--app-surface)' }}
            >
                <p className="text-sm font-semibold tracking-normal" style={{ color: 'var(--app-text-faint)' }}>{request.title ?? 'Confirm'}</p>
                <p className="mt-4 text-sm" style={{ color: 'var(--app-text)', fontFamily: "'Bubblgum Sans', sans-serif" }}>{request.message}</p>
                <div className="mt-6 flex gap-4 bg-confirm-actions">
                    <Button variant="secondary" onClick={() => onResolve(false)}>{request.cancelLabel ?? 'Cancel'}</Button>
                    <Button variant="primary" onClick={() => onResolve(true)}>{request.confirmLabel ?? 'Confirm'}</Button>
                </div>
            </div>
        </div>
    );
};

export default CenterConfirm;
