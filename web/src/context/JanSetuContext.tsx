import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  consumePendingRedirectAuth,
  persistPreferredLanguage,
  resolveUserProfile,
  signInWithGoogle,
  signOutGoogle,
  subscribeToFirebaseAuth,
} from '../services/authService';
import {
  isFirebaseConfigured,
  type RuntimeFirebaseWebConfig,
  saveRuntimeFirebaseConfig,
} from '../services/firebaseClient';
import { startAuthenticatedSync } from '../services/repository';
import {
  type AppLanguageCode,
  type CivicAnnouncement,
  type Complaint,
  type IssueCluster,
  type JanSetuUser,
  UserRole,
} from '../types/complaint';

const LANG_STORAGE_KEY = 'jansetu_lang';

interface JanSetuContextValue {
  firebaseConfigured: boolean;
  firebaseUser: FirebaseUser | null;
  user: JanSetuUser | null;
  authLoading: boolean;
  signingIn: boolean;
  authError: string | null;
  language: AppLanguageCode;
  setLanguage: (lang: AppLanguageCode) => void;
  activeRole: UserRole;
  switchRole: (role: UserRole) => void;
  complaints: Complaint[];
  clusters: IssueCluster[];
  announcements: CivicAnnouncement[];
  repoLoading: boolean;
  syncError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshSync: () => void;
  getComplaintById: (idOrDocId: string) => Complaint | undefined;
  configureFirebaseRuntime: (config: RuntimeFirebaseWebConfig) => void;
}

const JanSetuContext = createContext<JanSetuContextValue | null>(null);

function readSavedLanguage(): AppLanguageCode {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'hi' || saved === 'mr') return saved;
  } catch {
    // Ignore storage read error
  }
  return 'en';
}

export function JanSetuProvider({ children }: { children: React.ReactNode }) {
  const [firebaseConfigured, setFirebaseConfigured] = useState<boolean>(() =>
    isFirebaseConfigured(),
  );
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<JanSetuUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(firebaseConfigured);
  const [signingIn, setSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [language, setLanguageState] = useState<AppLanguageCode>(readSavedLanguage);
  const [activeRole, setActiveRole] = useState<UserRole>(UserRole.CITIZEN);

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [clusters, setClusters] = useState<IssueCluster[]>([]);
  const [announcements, setAnnouncements] = useState<CivicAnnouncement[]>([]);
  const [repoLoading, setRepoLoading] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncNonce, setSyncNonce] = useState<number>(0);

  useEffect(() => {
    if (!firebaseConfigured) {
      setAuthLoading(false);
      return;
    }

    let cancelled = false;
    consumePendingRedirectAuth().catch(() => {});

    const unsubscribe = subscribeToFirebaseAuth(async (fbUser) => {
      if (cancelled) return;
      setFirebaseUser(fbUser);

      if (!fbUser) {
        setUser(null);
        setActiveRole(UserRole.CITIZEN);
        setComplaints([]);
        setClusters([]);
        setAnnouncements([]);
        setRepoLoading(false);
        setSyncError(null);
        setAuthLoading(false);
        return;
      }

      setAuthLoading(true);
      try {
        const profile = await resolveUserProfile(fbUser, language);
        if (cancelled) return;
        setUser(profile);
        setLanguageState(profile.preferredLanguage);
        try {
          localStorage.setItem(LANG_STORAGE_KEY, profile.preferredLanguage);
        } catch {
          // Ignore storage write error
        }
        setAuthError(null);
      } catch (err) {
        if (cancelled) return;
        setAuthError(err instanceof Error ? err.message : 'Unable to load user profile.');
      } finally {
        if (!cancelled) {
          setAuthLoading(false);
        }
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [firebaseConfigured]);

  useEffect(() => {
    if (!firebaseConfigured || !user?.uid) return;

    const unsub = startAuthenticatedSync(user.uid, (update) => {
      if (update.complaints !== undefined) setComplaints(update.complaints);
      if (update.clusters !== undefined) setClusters(update.clusters);
      if (update.announcements !== undefined) setAnnouncements(update.announcements);
      if (update.loading !== undefined) setRepoLoading(update.loading);
      if (update.error !== undefined) setSyncError(update.error);
    });

    return unsub;
  }, [firebaseConfigured, user?.uid, syncNonce]);

  const setLanguage = useCallback(
    (nextLang: AppLanguageCode) => {
      setLanguageState(nextLang);
      try {
        localStorage.setItem(LANG_STORAGE_KEY, nextLang);
      } catch {
        // Ignore storage write error
      }
      if (user?.uid) {
        persistPreferredLanguage(user.uid, nextLang).catch(() => {});
      }
    },
    [user?.uid],
  );

  const switchRole = useCallback(
    (nextRole: UserRole) => {
      if (nextRole === UserRole.OFFICER && !user?.isAdmin) {
        setActiveRole(UserRole.CITIZEN);
        return;
      }
      setActiveRole(nextRole);
    },
    [user?.isAdmin],
  );

  const signIn = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setAuthError(message);
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await signOutGoogle();
    setUser(null);
    setActiveRole(UserRole.CITIZEN);
  }, []);

  const refreshSync = useCallback(() => {
    setSyncNonce((n) => n + 1);
  }, []);

  const getComplaintById = useCallback(
    (idOrDocId: string) => {
      const trimmed = idOrDocId.trim().toLowerCase();
      return complaints.find(
        (c) => c.id.toLowerCase() === trimmed || c.docId.toLowerCase() === trimmed,
      );
    },
    [complaints],
  );

  const configureFirebaseRuntime = useCallback((config: RuntimeFirebaseWebConfig) => {
    saveRuntimeFirebaseConfig(config);
    setAuthError(null);
    setFirebaseConfigured(isFirebaseConfigured());
  }, []);

  const value = useMemo<JanSetuContextValue>(
    () => ({
      firebaseConfigured,
      firebaseUser,
      user,
      authLoading,
      signingIn,
      authError,
      language,
      setLanguage,
      activeRole,
      switchRole,
      complaints,
      clusters,
      announcements,
      repoLoading,
      syncError,
      signIn,
      signOut,
      refreshSync,
      getComplaintById,
      configureFirebaseRuntime,
    }),
    [
      firebaseConfigured,
      firebaseUser,
      user,
      authLoading,
      signingIn,
      authError,
      language,
      setLanguage,
      activeRole,
      switchRole,
      complaints,
      clusters,
      announcements,
      repoLoading,
      syncError,
      signIn,
      signOut,
      refreshSync,
      getComplaintById,
      configureFirebaseRuntime,
    ],
  );

  return <JanSetuContext.Provider value={value}>{children}</JanSetuContext.Provider>;
}

export function useJanSetu(): JanSetuContextValue {
  const ctx = useContext(JanSetuContext);
  if (!ctx) {
    throw new Error('useJanSetu must be used inside JanSetuProvider.');
  }
  return ctx;
}
