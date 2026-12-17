import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { fetchAdminStatus } from '../lib/aiClient';
import { auth, googleProvider } from '../lib/firebase';
import {
  DEFAULT_USER_SETTINGS,
  syncUserProfileAndSettings,
  updateUserSettingsDoc,
  type UserProfileRecord,
  type UserSettingsRecord,
} from '../lib/firestoreService';
import type { UiLanguage } from '../shared/validation';

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfileRecord | null;
  settings: UserSettingsRecord;
  isAdmin: boolean;
  previewMode: boolean;
  loadingAuth: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateSettings: (
    patch: Partial<Omit<UserSettingsRecord, 'userId' | 'updatedAtMs'>>
  ) => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const PREVIEW_SETTINGS: UserSettingsRecord = {
  userId: 'preview_guest',
  ...DEFAULT_USER_SETTINGS,
  updatedAtMs: Date.now(),
};

function applyThemeClass(theme: 'dark' | 'light') {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
    document.body.className =
      'ags-mesh-dark text-slate-100 antialiased selection:bg-blue-500/30 selection:text-blue-100';
  } else {
    root.classList.remove('dark');
    document.body.className =
      'ags-mesh-light text-slate-900 antialiased selection:bg-blue-500/20 selection:text-blue-900';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [settings, setSettings] = useState<UserSettingsRecord>(() => {
    const savedTheme =
      typeof localStorage !== 'undefined' ? localStorage.getItem('ags_theme') : null;
    const savedLang =
      typeof localStorage !== 'undefined' ? localStorage.getItem('ags_lang') : null;
    const uiLanguage: UiLanguage =
      savedLang === 'hi' || savedLang === 'mr' ? savedLang : 'en';
    return {
      ...PREVIEW_SETTINGS,
      theme: savedTheme === 'light' ? 'light' : 'dark',
      uiLanguage,
    };
  });
  const [loadingAuth, setLoadingAuth] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const previewMode = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  useEffect(() => {
    applyThemeClass(settings.theme);
    try {
      localStorage.setItem('ags_theme', settings.theme);
      localStorage.setItem('ags_lang', settings.uiLanguage);
    } catch {
      // Ignore storage quota errors
    }
  }, [settings.theme, settings.uiLanguage]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const [synced, adminCheck] = await Promise.all([
            syncUserProfileAndSettings(firebaseUser),
            fetchAdminStatus(firebaseUser).catch(() => false),
          ]);
          setProfile(synced.profile);
          setSettings(synced.settings);
          setIsAdmin(adminCheck);
          setAuthError(null);
        } catch (err) {
          setIsAdmin(false);
          setAuthError(
            err instanceof Error ? err.message : 'Failed to load your account profile.'
          );
        }
      } else {
        setProfile(null);
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setLoadingAuth(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Google sign-in popup was closed before completion.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Popup was blocked by your browser. Please allow popups for this site.');
      } else {
        setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
      }
    } finally {
      setLoadingAuth(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    setIsAdmin(false);
    await signOut(auth);
  }, []);

  const updateSettings = useCallback(
    async (patch: Partial<Omit<UserSettingsRecord, 'userId' | 'updatedAtMs'>>) => {
      setSettings((prev) => ({
        ...prev,
        ...patch,
        updatedAtMs: Date.now(),
      }));
      if (user) {
        await updateUserSettingsDoc(user.uid, patch);
      }
    },
    [user]
  );

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
        settings,
        isAdmin,
        previewMode,
        loadingAuth,
        authError,
        signInWithGoogle,
        signOutUser,
        updateSettings,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider.');
  return ctx;
}
