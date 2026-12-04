import {
  GoogleAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { type AppLanguageCode, type JanSetuUser, UserRole } from '../types/complaint';
import { getFirebaseAuth, getFirebaseDb } from './firebaseClient';
import { handleFirestoreError, OperationType } from './firestoreErrorHandler';

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function getCurrentFirebaseUser(): FirebaseUser | null {
  return getFirebaseAuth()?.currentUser ?? null;
}

export async function consumePendingRedirectAuth(): Promise<FirebaseUser | null> {
  const auth = getFirebaseAuth();
  if (!auth) return null;
  try {
    const res = await getRedirectResult(auth);
    return res?.user ?? null;
  } catch (err) {
    console.warn('[Auth] Redirect auth consumption failed:', err);
    return null;
  }
}

export function subscribeToFirebaseAuth(
  callback: (fbUser: FirebaseUser | null) => void,
): () => void {
  const auth = getFirebaseAuth();
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<FirebaseUser | null> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase web configuration is missing in .env.');
  }

  try {
    const credential = await signInWithPopup(auth, googleProvider);
    return credential.user;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code ?? '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    if (code === 'auth/unauthorized-domain') {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      throw new Error(
        `Domain "${host}" is not authorized for Google Sign-In. Add it in Firebase Console → Authentication → Settings → Authorized domains.`,
      );
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('Sign-in popup was closed before completing.');
    }
    throw err;
  }
}

export async function resolveUserProfile(
  fbUser: FirebaseUser,
  defaultLanguage: AppLanguageCode = 'en',
): Promise<JanSetuUser> {
  const db = getFirebaseDb();
  let isAdmin = false;
  let preferredLang: AppLanguageCode = defaultLanguage;
  let resolvedName = fbUser.displayName?.trim() || 'JanSetu Citizen';

  try {
    const tokenResult = await fbUser.getIdTokenResult();
    if (tokenResult.claims.admin === true) {
      isAdmin = true;
    }
  } catch {
    // Fallback cleanly to /admins/{uid} lookup
  }

  if (db) {
    if (!isAdmin) {
      try {
        const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
        if (adminSnap.exists()) {
          isAdmin = true;
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `admins/${fbUser.uid}`);
      }
    }

    const userRef = doc(db, 'users', fbUser.uid);
    try {
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const data = userSnap.data();
        const storedLang = data.preferredLanguage as string | undefined;
        if (storedLang === 'en' || storedLang === 'hi' || storedLang === 'mr') {
          preferredLang = storedLang;
        }
        const storedName = (data.displayName as string | undefined)?.trim();
        if (storedName) {
          resolvedName = storedName;
        }
        if (data.role === 'admin') {
          isAdmin = true;
        }
        await updateDoc(userRef, {
          displayName: resolvedName.slice(0, 100),
          preferredLanguage: preferredLang,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(userRef, {
          userId: fbUser.uid,
          displayName: resolvedName.slice(0, 100),
          role: 'citizen',
          preferredLanguage: preferredLang,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${fbUser.uid}`);
    }

    if (fbUser.email) {
      const contactRef = doc(db, 'users', fbUser.uid, 'private', 'contact');
      try {
        const contactSnap = await getDoc(contactRef);
        if (contactSnap.exists()) {
          await updateDoc(contactRef, {
            email: fbUser.email.slice(0, 200),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(contactRef, {
            userId: fbUser.uid,
            email: fbUser.email.slice(0, 200),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${fbUser.uid}/private/contact`);
      }
    }
  }

  return {
    uid: fbUser.uid,
    email: fbUser.email ?? null,
    displayName: resolvedName,
    photoURL: fbUser.photoURL ?? null,
    role: UserRole.CITIZEN,
    isAdmin,
    preferredLanguage: preferredLang,
    department: isAdmin ? 'Civic Command' : null,
  };
}

export async function persistPreferredLanguage(
  uid: string,
  lang: AppLanguageCode,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db || !uid) return;
  try {
    await updateDoc(doc(db, 'users', uid), {
      preferredLanguage: lang,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function signOutGoogle(): Promise<void> {
  const auth = getFirebaseAuth();
  if (auth) {
    await signOut(auth);
  }
}
