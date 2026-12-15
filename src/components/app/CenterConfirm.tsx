import { AlertDialog, Button } from 'bubblgum';
import { ConfirmRequest } from '../../types';

interface CenterConfirmProps {
    request: ConfirmRequest;
    onResolve: (result: boolean) => void;
}

const CenterConfirm: React.FC<CenterConfirmProps> = ({ request, onResolve }) => {
    return <AlertDialog open title={request.title ?? 'Confirm'} onClose={() => onResolve(false)}
        actions={<>
            <Button variant="secondary" onClick={() => onResolve(false)}>{request.cancelLabel ?? 'Cancel'}</Button>
            <Button onClick={() => onResolve(true)}>{request.confirmLabel ?? 'Confirm'}</Button>
        </>}>
        <p>{request.message}</p>
    </AlertDialog>;
};

export default CenterConfirm;
