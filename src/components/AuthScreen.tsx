import { useRef, useState } from 'react';
import CanvasDotGrid from './editor/CanvasDotGrid';
import OtpCodeInput from './OtpCodeInput';
import { TextField, PasswordField, InlineAlert } from 'bubblgum';
import { SafeLoadingButton as LoadingButton } from './common/SafeMorphingSpinner';

interface AuthScreenProps {
    status: 'login' | 'setup' | 'two_factor';
    onSubmit: (email: string, pass: string, name?: string, passConfirm?: string) => Promise<void>;
    onTwoFactorSubmit?: (code: string) => Promise<void>;
    onCancelTwoFactor?: () => void;
    error: string;
    busy?: boolean;
}

const AuthScreen: React.FC<AuthScreenProps> = ({ status, onSubmit, onTwoFactorSubmit, onCancelTwoFactor, error, busy = false }) => {
    const viewportRef = useRef<HTMLDivElement>(null!);
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [pass, setPass] = useState('');
    const [passConfirm, setPassConfirm] = useState('');
    const [otpCode, setOtpCode] = useState('');
    const [useRecoveryCode, setUseRecoveryCode] = useState(false);
    const [localError, setLocalError] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (status === 'two_factor') {
            const trimmed = otpCode.trim();
            if (!useRecoveryCode && trimmed.length !== 6) {
                setLocalError('Enter the 6-digit authentication code.');
                return;
            }
            if (useRecoveryCode && !trimmed) {
                setLocalError('Enter a recovery code.');
                return;
            }
            setLocalError('');
            void onTwoFactorSubmit?.(trimmed);
            return;
        }
        if (status === 'setup' && pass !== passConfirm) {
            setLocalError('Passwords do not match.');
            return;
        }
        setLocalError('');
        onSubmit(email, pass, name, passConfirm);
    };

    const buttonLabel = status === 'setup'
        ? (busy ? 'Creating account...' : 'Create Account')
        : status === 'two_factor'
            ? (busy ? 'Verifying...' : 'Verify')
            : (busy ? 'Authenticating...' : 'Authenticate');

    const inputClass = "w-full theme-input border theme-border rounded-2xl px-5 py-4 text-sm theme-text focus:outline-none focus:border-[var(--app-border-strong)] focus-visible:ring-2 focus-visible:ring-white/50 transition-all placeholder:text-gray-600";

    return (
        <main ref={viewportRef} aria-label="Authentication" className="auth-screen fixed inset-0 z-[100] theme-bg flex items-center justify-center">
            <CanvasDotGrid canvasOffset={{ x: 0, y: 0 }} canvasScale={1} viewportRef={viewportRef} />
            <div className="w-[400px] max-w-[calc(100%-40px)] glass-card auth-card-opaque p-10 rounded-[48px] space-y-8 relative">
                <div className="text-center space-y-3">
                    <h1 className="sr-only">{status === 'setup' ? 'Create account' : status === 'two_factor' ? 'Verify authentication code' : 'Sign in'}</h1>
                    <img src="/figranium_logo.svg" alt="Figranium Browsers" className="mx-auto w-full max-w-[255px] h-auto object-contain theme-logo" />
                </div>

                <form onSubmit={handleSubmit} className="auth-form space-y-8">
                    {status === 'two_factor' ? (
                        <div className="space-y-3">
                            <label htmlFor="auth-otp" className="block text-xs font-bold theme-text-muted tracking-wide">
                                {useRecoveryCode ? 'Recovery code' : 'Authentication code'}
                            </label>
                            {useRecoveryCode ? (
                                <input
                                    id="auth-otp"
                                    type="text"
                                    value={otpCode}
                                    onChange={(e) => setOtpCode(e.target.value)}
                                    placeholder="XXXX-XXXX"
                                    className={inputClass}
                                    required
                                    autoFocus
                                    autoComplete="one-time-code"
                                    spellCheck={false}
                                />
                            ) : (
                                <OtpCodeInput
                                    id="auth-otp"
                                    value={otpCode}
                                    onChange={setOtpCode}
                                    disabled={busy}
                                    autoFocus
                                    onRecoveryPaste={(text) => {
                                        setUseRecoveryCode(true);
                                        setOtpCode(text);
                                        setLocalError('');
                                    }}
                                />
                            )}
                            <p className="text-xs theme-text-faint">
                                {useRecoveryCode
                                    ? 'Enter one of your single-use recovery codes.'
                                    : 'Enter the 6-digit code from your authenticator app.'}
                            </p>
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                    setUseRecoveryCode((prev) => !prev);
                                    setOtpCode('');
                                    setLocalError('');
                                }}
                                className="text-xs font-bold theme-text-muted hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50 disabled:opacity-60 disabled:no-underline"
                            >
                                {useRecoveryCode ? 'Use authenticator code instead' : 'Use a recovery code instead'}
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {status === 'setup' && <TextField label="Name" name="auth-name" value={name}
                                onChange={e => setName(e.target.value)} autoComplete="name" required disabled={busy} />}
                            <TextField label="Email" name="auth-email" type="email" value={email}
                                onChange={e => setEmail(e.target.value)} autoComplete="email" required disabled={busy} />
                            <PasswordField label="Password" name="auth-pass" value={pass}
                                onChange={e => setPass(e.target.value)} autoComplete={status === 'setup' ? 'new-password' : 'current-password'}
                                required disabled={busy} />
                            {status === 'setup' && <PasswordField label="Confirm password" name="auth-pass-confirm" value={passConfirm}
                                onChange={e => setPassConfirm(e.target.value)} autoComplete="new-password" required disabled={busy} />}
                        </div>
                    )}

                    <div className="auth-submit">
                        <LoadingButton variant="primary" type="submit" loading={busy} loadingLabel={buttonLabel} disabled={busy}>{buttonLabel}</LoadingButton>
                    </div>

                    {status === 'two_factor' && onCancelTwoFactor && (
                        <button type="button" onClick={onCancelTwoFactor} disabled={busy} className="w-full text-xs font-bold theme-text-muted tracking-wide hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50 disabled:opacity-60 disabled:no-underline">
                            Back to sign in
                        </button>
                    )}

                    {(localError || error) && (
                        <div role="alert"><InlineAlert kind="error">{localError || error}</InlineAlert></div>
                    )}
                </form>
            </div>
        </main>
    );
};

export default AuthScreen;
