import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  LogOut,
  ShieldCheck,
  Trophy,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { updateClientSeo } from '../../lib/seoClient';
import { SiteFooter } from '../SiteFooter';
import { SiteHeader } from '../SiteHeader';

interface AuthPageProps {
  mode: 'signup' | 'login' | 'account';
  onNavigate: (path: string) => void;
  onOpenAdmin: () => void;
}

const GENRE_OPTIONS = [
  'Pop',
  'Electronic',
  'Indie',
  'Hip-Hop',
  'R&B',
  'Nordic Pop',
  'Rock',
  'Acoustic',
];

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

function getGoogleErrorMessage(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google sign-in was cancelled.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Your browser blocked the sign-in popup. Allow popups and try again.';
  }
  return err instanceof Error ? err.message : 'Could not sign in with Google right now.';
}

export function AuthPage({ mode, onNavigate, onOpenAdmin }: AuthPageProps) {
  const {
    ready,
    user,
    authProvider,
    isAdmin,
    signUpWithEmail,
    loginWithEmail,
    signInWithGoogle,
    updateProfile,
    changePassword,
    logout,
  } = useAuth();

  const [tab, setTab] = useState<'signup' | 'login'>(mode === 'login' ? 'login' : 'signup');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [favoriteGenre, setFavoriteGenre] = useState('Pop');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Profile editor state
  const [profileName, setProfileName] = useState('');
  const [profileGenre, setProfileGenre] = useState('');
  const [profileBio, setProfileBio] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMessage, setPwMessage] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  useEffect(() => {
    if (mode === 'login' || mode === 'signup') {
      setTab(mode);
    }
  }, [mode]);

  useEffect(() => {
    if (user) {
      setProfileName(user.display_name);
      setProfileGenre(user.favorite_genre || '');
      setProfileBio(user.bio || '');
    }
  }, [user]);

  useEffect(() => {
    const title = user
      ? 'My Account — Jacobi Music TV'
      : tab === 'signup'
        ? 'Create Account — Jacobi Music TV'
        : 'Sign In — Jacobi Music TV';
    updateClientSeo({
      title,
      description:
        'Create a free Jacobi Music TV account or sign in to vote on the Top 100 chart and manage your member profile.',
    });
  }, [tab, user]);

  const handleSignup = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await signUpWithEmail({
        email: email.trim(),
        password,
        display_name: displayName.trim(),
        favorite_genre: favoriteGenre,
      });
      setPassword('');
      setConfirmPassword('');
      onNavigate('/account');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create your account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await loginWithEmail(email.trim(), password);
      setPassword('');
      onNavigate('/account');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid email or password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
      onNavigate('/account');
    } catch (err) {
      setError(getGoogleErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileMessage(null);
    setProfileError(null);
    setProfileSaving(true);
    try {
      await updateProfile({
        display_name: profileName.trim(),
        favorite_genre: profileGenre.trim(),
        bio: profileBio.trim(),
      });
      setProfileMessage('Profile saved.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwMessage(null);
    setPwError(null);
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters long.');
      return;
    }
    setPwSaving(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setPwMessage('Password updated successfully.');
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Could not change password.');
    } finally {
      setPwSaving(false);
    }
  };

  const initials = (user?.display_name || user?.email || 'M')
    .split(/\s+/)
    .map((p) => p[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#05070C] text-[#F5F5F7] flex flex-col">
      <SiteHeader active="account" onNavigate={onNavigate} />

      <main className="flex-1 w-full max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {!ready ? (
          <div className="py-20 text-center text-sm text-[#98989D]">Checking your session...</div>
        ) : user ? (
          <div className="space-y-8">
            <section className="rounded-3xl bg-[#141416] border border-white/[0.08] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-16 h-16 rounded-2xl bg-[#0EA5E9]/20 border border-[#0EA5E9]/40 flex items-center justify-center font-display text-xl font-bold text-[#7DD3FC] shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-display text-2xl font-bold text-white truncate">
                      {user.display_name}
                    </h1>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide bg-white/[0.08] text-[#E5E5EA]">
                      {user.role}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-300">
                      {authProvider === 'google' ? 'Google Account' : 'Email Account'}
                    </span>
                  </div>
                  <p className="text-sm text-[#98989D] truncate mt-0.5">{user.email}</p>
                  <p className="text-xs text-[#6E6E73] mt-1">
                    Member since {new Date(user.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('/chart')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] cursor-pointer transition-colors"
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span>Vote on Top 100</span>
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-white/[0.08] hover:bg-white/[0.14] text-white cursor-pointer transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#F2A634]" />
                    <span>Control Room</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void logout().then(() => onNavigate('/'))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#1C1C1E] hover:bg-[#2C2C30] border border-white/[0.1] text-[#D1D1D6] cursor-pointer transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign out</span>
                </button>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={(e) => void handleSaveProfile(e)}
                className="lg:col-span-7 rounded-3xl bg-[#141416] border border-white/[0.08] p-6 sm:p-7 space-y-5"
              >
                <div className="flex items-center gap-2.5">
                  <UserCheck className="w-5 h-5 text-[#0EA5E9]" />
                  <h2 className="font-display text-lg font-bold text-white">Profile Settings</h2>
                </div>

                {profileError && (
                  <div className="rounded-xl bg-[#0EA5E9]/15 border border-[#0EA5E9]/40 px-3.5 py-2.5 text-xs text-[#7DD3FC] flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{profileError}</span>
                  </div>
                )}
                {profileMessage && (
                  <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-3.5 py-2.5 text-xs text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{profileMessage}</span>
                  </div>
                )}

                <div className="space-y-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#D1D1D6]">Display Name</span>
                    <input
                      type="text"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      minLength={2}
                      maxLength={80}
                      required
                      className="w-full rounded-xl bg-[#0A0A0C] border border-white/[0.12] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#0EA5E9]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#D1D1D6]">Favorite Genre</span>
                    <select
                      value={profileGenre}
                      onChange={(e) => setProfileGenre(e.target.value)}
                      className="w-full rounded-xl bg-[#0A0A0C] border border-white/[0.12] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#0EA5E9]"
                    >
                      <option value="">Select a genre</option>
                      {GENRE_OPTIONS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#D1D1D6]">Short Bio</span>
                    <textarea
                      value={profileBio}
                      onChange={(e) => setProfileBio(e.target.value)}
                      rows={3}
                      maxLength={400}
                      placeholder="Tell the community what music you love..."
                      className="w-full rounded-xl bg-[#0A0A0C] border border-white/[0.12] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#0EA5E9] resize-none"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={profileSaving}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] cursor-pointer disabled:opacity-50 transition-colors"
                >
                  {profileSaving ? 'Saving...' : 'Save profile'}
                </button>
              </form>

              <div className="lg:col-span-5 rounded-3xl bg-[#141416] border border-white/[0.08] p-6 sm:p-7 space-y-5">
                <div className="flex items-center gap-2.5">
                  <KeyRound className="w-5 h-5 text-[#F2A634]" />
                  <h2 className="font-display text-lg font-bold text-white">Security &amp; Password</h2>
                </div>

                {authProvider === 'google' ? (
                  <p className="text-sm text-[#98989D] leading-relaxed">
                    Your account is secured with Google Sign-In. Manage your password and 2-step
                    verification directly in your Google Account settings.
                  </p>
                ) : (
                  <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-4">
                    {pwError && (
                      <div className="rounded-xl bg-[#0EA5E9]/15 border border-[#0EA5E9]/40 px-3.5 py-2.5 text-xs text-[#7DD3FC]">
                        {pwError}
                      </div>
                    )}
                    {pwMessage && (
                      <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-3.5 py-2.5 text-xs text-emerald-300">
                        {pwMessage}
                      </div>
                    )}
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#D1D1D6]">Current Password</span>
                      <input
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        required
                        className="w-full rounded-xl bg-[#0A0A0C] border border-white/[0.12] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#0EA5E9]"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#D1D1D6]">New Password</span>
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        minLength={8}
                        required
                        placeholder="At least 8 characters"
                        className="w-full rounded-xl bg-[#0A0A0C] border border-white/[0.12] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#0EA5E9]"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={pwSaving}
                      className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#1C1C1E] hover:bg-[#2C2C30] border border-white/[0.12] text-white cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      {pwSaving ? 'Updating...' : 'Update password'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-lg mx-auto">
            <div className="rounded-3xl bg-[#141416] border border-white/[0.08] p-7 sm:p-9 space-y-6">
              <div className="space-y-2 text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#0EA5E9]/15 border border-[#0EA5E9]/30 mx-auto flex items-center justify-center text-[#0EA5E9]">
                  <UserPlus className="w-5 h-5" />
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                  {tab === 'signup' ? 'Join Jacobi Music TV' : 'Welcome back'}
                </h1>
                <p className="text-sm text-[#98989D]">
                  {tab === 'signup'
                    ? 'Create your free listener account to vote on the Top 100 chart and save your profile.'
                    : 'Sign in with your email account or Google to continue.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0A0A0C] border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setTab('signup');
                    onNavigate('/signup');
                  }}
                  className={`py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    tab === 'signup' ? 'bg-[#0EA5E9] text-[#03131F]' : 'text-[#98989D] hover:text-white'
                  }`}
                >
                  Sign Up
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setTab('login');
                    onNavigate('/login');
                  }}
                  className={`py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    tab === 'login' ? 'bg-[#0EA5E9] text-[#03131F]' : 'text-[#98989D] hover:text-white'
                  }`}
                >
                  Sign In
                </button>
              </div>

              {error && (
                <div className="rounded-xl bg-[#0EA5E9]/15 border border-[#0EA5E9]/40 px-3.5 py-2.5 text-xs font-medium text-[#7DD3FC] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => void handleGoogle()}
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-[#F2F2F7] text-[#1C1C1E] text-sm font-bold inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50 transition-colors"
              >
                <GoogleMark />
                <span>{submitting ? 'Opening Google...' : 'Continue with Google'}</span>
              </button>

              <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-[#6E6E73]">
                <div className="flex-1 h-px bg-white/[0.08]" />
                <span>or with email</span>
                <div className="flex-1 h-px bg-white/[0.08]" />
              </div>

              {tab === 'signup' ? (
                <form onSubmit={(e) => void handleSignup(e)} className="space-y-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#D1D1D6]">Display Name</span>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your name or DJ handle"
                      minLength={2}
                      maxLength={80}
                      required
                      className="w-full rounded-xl bg-[#0A0A0C] border border-white/[0.12] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#0EA5E9]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#D1D1D6]">Email</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      required
                      className="w-full rounded-xl bg-[#0A0A0C] border border-white/[0.12] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#0EA5E9]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#D1D1D6]">Favorite Genre</span>
                    <select
                      value={favoriteGenre}
                      onChange={(e) => setFavoriteGenre(e.target.value)}
                      className="w-full rounded-xl bg-[#0A0A0C] border border-white/[0.12] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#0EA5E9]"
                    >
                      {GENRE_OPTIONS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#D1D1D6]">Password</span>
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min 8 chars"
                        autoComplete="new-password"
                        minLength={8}
                        required
                        className="w-full rounded-xl bg-[#0A0A0C] border border-white/[0.12] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#0EA5E9]"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#D1D1D6]">Confirm Password</span>
                      <input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repeat password"
                        autoComplete="new-password"
                        minLength={8}
                        required
                        className="w-full rounded-xl bg-[#0A0A0C] border border-white/[0.12] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#0EA5E9]"
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 rounded-xl text-sm font-bold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    {submitting ? 'Creating account...' : 'Create free account'}
                  </button>
                </form>
              ) : (
                <form onSubmit={(e) => void handleLogin(e)} className="space-y-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#D1D1D6]">Email</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      required
                      className="w-full rounded-xl bg-[#0A0A0C] border border-white/[0.12] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#0EA5E9]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#D1D1D6]">Password</span>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Your password"
                      autoComplete="current-password"
                      required
                      className="w-full rounded-xl bg-[#0A0A0C] border border-white/[0.12] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#0EA5E9]"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 rounded-xl text-sm font-bold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    {submitting ? 'Signing in...' : 'Sign in'}
                  </button>
                </form>
              )}

              <p className="text-[11px] text-[#6E6E73] text-center leading-relaxed">
                Passwords are salted and hashed server-side. Sessions are kept securely in memory.
              </p>
            </div>
          </div>
        )}
      </main>

      <SiteFooter
        onGoHome={() => onNavigate('/')}
        onOpenChart={() => onNavigate('/chart')}
        onOpenBackstage={() => onNavigate('/backstage')}
        onOpenSitemap={() => onNavigate('/sitemap')}
        onSelectNewsCategory={(cat) =>
          onNavigate(cat === 'All' ? '/news' : `/news?category=${encodeURIComponent(cat)}`)
        }
        onScrollToSection={(sectionId) => {
          if (sectionId === 'crew-section') onNavigate('/crew');
          else if (sectionId === 'viewer-panel') onNavigate('/chat');
          else onNavigate('/');
        }}
        onOpenAdmin={onOpenAdmin}
      />
    </div>
  );
}
