import { useState, type FormEvent } from 'react';
import { AlertCircle, ArrowLeft, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface AdminGateProps {
  signedInEmail: string | null;
  adminEmail: string;
  isWrongAccount: boolean;
  initialError?: string | null;
  onBackToStudio: () => void;
}

function getGoogleErrorMessage(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google sign-in was cancelled. Try again whenever you are ready.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Your browser blocked the sign-in popup. Allow popups for this site and try again.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not yet authorized for Google sign-in in Firebase.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while signing in with Google. Check your connection and try again.';
  }
  return err instanceof Error && err.message
    ? err.message
    : 'Could not sign in with Google right now.';
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function AdminGate({
  signedInEmail,
  adminEmail,
  isWrongAccount,
  initialError = null,
  onBackToStudio,
}: AdminGateProps) {
  const { signInWithGoogle, loginWithEmail, logout } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleGoogleSignIn = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(getGoogleErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await loginWithEmail(email.trim(), password);
      setPassword('');
      if (user.role !== 'admin' && user.email.toLowerCase() !== adminEmail.toLowerCase()) {
        setError(`Signed in as ${user.email}, which does not have administrator access.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid email or password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSwitchAccount = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await logout();
      await signInWithGoogle();
    } catch (err) {
      setError(getGoogleErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await logout();
    } catch (err) {
      setError(getGoogleErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-theme min-h-screen bg-[#F6F2EA] flex items-center justify-center p-4">
      <div className="w-full max-w-md studio-card rounded-3xl p-7 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <div className="w-11 h-11 rounded-2xl bg-[#1D2C47] text-[#F2A634] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <button
            type="button"
            onClick={onBackToStudio}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A586E] hover:text-[#1D2C47] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to studio</span>
          </button>
        </div>

        <div>
          <p className="text-xs font-semibold text-[#C84B31]">Jacobi Music TV · /admin</p>
          <h1 className="font-display text-2xl font-bold text-[#1D2C47] mt-1">
            {isWrongAccount ? 'Access denied for this account' : 'Sign in to Control Room'}
          </h1>
          <p className="text-sm text-[#4A586E] mt-1.5 leading-relaxed">
            {isWrongAccount
              ? `You are signed in as ${signedInEmail || 'unknown account'}, which does not have administrator permissions.`
              : 'Sign in with your authorized Google owner account or an admin-role email account.'}
          </p>
        </div>

        {isWrongAccount && (
          <div className="rounded-xl bg-[#FCECE8] border border-[#F2C6BA] px-3.5 py-2.5 text-xs font-medium text-[#B33922] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Switch to an administrator account to continue.</span>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-[#FCECE8] border border-[#F2C6BA] px-3.5 py-2.5 text-xs font-medium text-[#B33922]">
            {error}
          </div>
        )}

        <div className="space-y-3">
          {isWrongAccount ? (
            <>
              <button
                type="button"
                onClick={() => void handleSwitchAccount()}
                disabled={submitting}
                className="w-full py-3 px-4 rounded-xl text-sm font-bold bg-white border border-[#D8CEBC] hover:bg-[#FAF7F0] text-[#1D2C47] shadow-sm inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50 transition-colors"
              >
                <GoogleMark />
                <span>{submitting ? 'Opening Google...' : 'Switch Google account'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-[#4A586E] hover:text-[#1D2C47] hover:bg-[#ECE5D8] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void handleGoogleSignIn()}
                disabled={submitting}
                className="w-full py-3 px-4 rounded-xl text-sm font-bold bg-white border border-[#D8CEBC] hover:bg-[#FAF7F0] text-[#1D2C47] shadow-sm inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50 transition-colors"
              >
                <GoogleMark />
                <span>{submitting ? 'Opening Google...' : 'Sign in with Google'}</span>
              </button>

              <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-[#8C8375]">
                <div className="flex-1 h-px bg-[#E4DAC9]" />
                <span>or admin email</span>
                <div className="flex-1 h-px bg-[#E4DAC9]" />
              </div>

              <form onSubmit={(e) => void handleEmailSignIn(e)} className="space-y-2.5">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Admin email"
                  required
                  className="w-full rounded-xl bg-white border border-[#D8CEBC] px-3.5 py-2.5 text-sm text-[#1D2C47] focus:outline-none focus:border-[#1D2C47]"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  required
                  className="w-full rounded-xl bg-white border border-[#D8CEBC] px-3.5 py-2.5 text-sm text-[#1D2C47] focus:outline-none focus:border-[#1D2C47]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-[#1D2C47] hover:bg-[#2A3D61] text-white cursor-pointer disabled:opacity-50 transition-colors"
                >
                  {submitting ? 'Signing in...' : 'Sign in with email'}
                </button>
              </form>
            </>
          )}
        </div>

        <p className="text-[11px] text-[#697586] text-center leading-relaxed">
          Primary owner access: <span className="font-semibold text-[#4A586E]">{adminEmail}</span>.
        </p>
      </div>
    </div>
  );
}
