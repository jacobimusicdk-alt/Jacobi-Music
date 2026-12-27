import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { onIdTokenChanged, type User as FirebaseUser } from 'firebase/auth';
import type { AuthProviderType, PublicUser } from '../types/studio';
import { ADMIN_EMAIL, auth, signInWithGoogle as firebaseSignInWithGoogle, signOutUser } from '../lib/firebase';
import { studioApi } from '../lib/studioApi';

interface AuthContextValue {
  ready: boolean;
  user: PublicUser | null;
  firebaseUser: FirebaseUser | null;
  token: string | null;
  authProvider: AuthProviderType | null;
  isAdmin: boolean;
  adminEmail: string;
  authError: string | null;
  clearError: () => void;
  signUpWithEmail: (input: {
    email: string;
    password: string;
    display_name: string;
    favorite_genre?: string;
  }) => Promise<PublicUser>;
  loginWithEmail: (email: string, password: string) => Promise<PublicUser>;
  signInWithGoogle: () => Promise<void>;
  updateProfile: (input: {
    display_name?: string;
    bio?: string;
    favorite_genre?: string;
  }) => Promise<PublicUser>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firebaseToken, setFirebaseToken] = useState<string | null>(null);
  const [firebaseProfile, setFirebaseProfile] = useState<PublicUser | null>(null);
  const [firebaseIsAdmin, setFirebaseIsAdmin] = useState(false);

  // Email/password backend Bearer token lives strictly in React memory (never localStorage)
  const [emailToken, setEmailToken] = useState<string | null>(null);
  const [emailProfile, setEmailProfile] = useState<PublicUser | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const unsub = onIdTokenChanged(auth, async (nextUser) => {
      if (!active) return;
      setFirebaseUser(nextUser);

      if (!nextUser) {
        setFirebaseToken(null);
        setFirebaseProfile(null);
        setFirebaseIsAdmin(false);
        setReady(true);
        return;
      }

      try {
        const freshToken = await nextUser.getIdToken();
        if (!active) return;
        setFirebaseToken(freshToken);

        const me = await studioApi.getMe(freshToken);
        if (!active) return;
        setFirebaseProfile(me.user);
        setFirebaseIsAdmin(me.isAdmin);
        setAuthError(null);
      } catch (err) {
        if (!active) return;
        setFirebaseToken(null);
        setFirebaseProfile(null);
        setFirebaseIsAdmin(false);
        setAuthError(
          err instanceof Error ? err.message : 'Could not verify your Google sign-in.'
        );
      } finally {
        if (active) setReady(true);
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Active session: prefer explicit email session if set, otherwise Firebase Google session
  const activeProvider: AuthProviderType | null = emailToken
    ? 'email'
    : firebaseToken
      ? 'google'
      : null;

  const activeToken = emailToken || firebaseToken || null;
  const activeUser = emailToken ? emailProfile : firebaseProfile;
  const isAdmin = emailToken
    ? Boolean(emailProfile && (emailProfile.role === 'admin' || emailProfile.email.toLowerCase() === ADMIN_EMAIL))
    : firebaseIsAdmin;

  const signUpWithEmail = useCallback(
    async (input: {
      email: string;
      password: string;
      display_name: string;
      favorite_genre?: string;
    }): Promise<PublicUser> => {
      setAuthError(null);
      // Clear any existing Google session cleanly when creating an email account
      if (firebaseUser) {
        await signOutUser().catch(() => undefined);
      }
      const res = await studioApi.signup(input);
      setEmailToken(res.token);
      setEmailProfile(res.user);
      return res.user;
    },
    [firebaseUser]
  );

  const loginWithEmail = useCallback(
    async (email: string, password: string): Promise<PublicUser> => {
      setAuthError(null);
      if (firebaseUser) {
        await signOutUser().catch(() => undefined);
      }
      const res = await studioApi.login({ email, password });
      setEmailToken(res.token);
      setEmailProfile(res.user);
      return res.user;
    },
    [firebaseUser]
  );

  const signInWithGoogle = useCallback(async (): Promise<void> => {
    setAuthError(null);
    // Clear email session when switching to Google sign-in
    setEmailToken(null);
    setEmailProfile(null);
    await firebaseSignInWithGoogle();
  }, []);

  const refreshProfile = useCallback(async (): Promise<void> => {
    if (!activeToken) return;
    const me = await studioApi.getMe(activeToken);
    if (emailToken) {
      setEmailProfile(me.user);
    } else {
      setFirebaseProfile(me.user);
      setFirebaseIsAdmin(me.isAdmin);
    }
  }, [activeToken, emailToken]);

  const updateProfile = useCallback(
    async (input: {
      display_name?: string;
      bio?: string;
      favorite_genre?: string;
    }): Promise<PublicUser> => {
      if (!activeToken) throw new Error('You must be signed in to update your profile.');
      const res = await studioApi.updateMe(input, activeToken);
      if (emailToken) {
        setEmailProfile(res.user);
      } else {
        setFirebaseProfile(res.user);
      }
      return res.user;
    },
    [activeToken, emailToken]
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<void> => {
      if (!emailToken) {
        throw new Error('Password changes are only available for email accounts.');
      }
      await studioApi.changePassword(
        { current_password: currentPassword, new_password: newPassword },
        emailToken
      );
    },
    [emailToken]
  );

  const logout = useCallback(async (): Promise<void> => {
    const prevToken = activeToken;
    setEmailToken(null);
    setEmailProfile(null);
    setFirebaseProfile(null);
    setFirebaseToken(null);
    setFirebaseIsAdmin(false);
    setAuthError(null);
    await studioApi.logoutAuth(prevToken).catch(() => undefined);
    await signOutUser().catch(() => undefined);
  }, [activeToken]);

  const clearError = useCallback(() => setAuthError(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      user: activeUser,
      firebaseUser,
      token: activeToken,
      authProvider: activeProvider,
      isAdmin,
      adminEmail: ADMIN_EMAIL,
      authError,
      clearError,
      signUpWithEmail,
      loginWithEmail,
      signInWithGoogle,
      updateProfile,
      changePassword,
      refreshProfile,
      logout,
    }),
    [
      ready,
      activeUser,
      firebaseUser,
      activeToken,
      activeProvider,
      isAdmin,
      authError,
      clearError,
      signUpWithEmail,
      loginWithEmail,
      signInWithGoogle,
      updateProfile,
      changePassword,
      refreshProfile,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>.');
  }
  return ctx;
}
