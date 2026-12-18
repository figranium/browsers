import { ReactNode } from 'react';
import { Dialog } from 'bubblgum';

interface ConfigModalShellProps {
    icon: string;
    title: string;
    children: ReactNode;
    onClose: () => void;
}

const ConfigModalShell: React.FC<ConfigModalShellProps> = ({ title, children, onClose }) => (
    <Dialog open title={title} onClose={onClose}>
        <div className="config-modal-content custom-scrollbar">{children}</div>
    </Dialog>
);

export default ConfigModalShell;
