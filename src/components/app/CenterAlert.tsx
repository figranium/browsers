import { Banner, Toast } from 'bubblgum';

interface CenterAlertProps {
    message: string;
    tone?: 'success' | 'error';
    onClose: () => void;
}

export default function CenterAlert({ message, tone, onClose }: CenterAlertProps) {
    return (
        <div className="workspace-notice fixed bottom-6 right-6 z-[220] max-w-sm">
            {tone === 'error'
                ? <Banner kind="error" onDismiss={onClose}><span>{message}</span></Banner>
                : <Toast onDismiss={onClose}>{message}</Toast>}
        </div>
    );
}
