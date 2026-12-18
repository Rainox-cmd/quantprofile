// ==========================================================================
// Firebase Authentication Service
// ==========================================================================

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  sendPasswordResetEmail,
  EmailAuthProvider,
  reauthenticateWithCredential,
  deleteUser,
} from 'firebase/auth';
import { auth, firebaseConfigError } from './firebase';

function formatAuthError(err) {
  const code = err?.code || '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
      return 'Invalid email or password.';
    case 'auth/missing-email':
      return 'Please enter your email address.';
    case 'auth/missing-password':
      return 'Please enter your password.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support.';
    case 'auth/web-storage-unsupported':
      return 'Browser storage is blocked or unsupported. Enable cookies/storage and retry.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase Authentication. Check your connection and retry.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled in Firebase Console.';
    case 'auth/requires-recent-login':
      return 'For security, please confirm your current password before deleting your account.';
    default:
      return err?.message || 'Authentication failed. Please try again.';
  }
}

function ensureAuth() {
  if (!auth) {
    throw new Error(firebaseConfigError || 'Firebase Authentication is not initialized.');
  }
  return auth;
}

export async function registerWithEmail(email, password) {
  const authInstance = ensureAuth();
  const cleanEmail = String(email || '').trim();
  try {
    await setPersistence(authInstance, browserLocalPersistence).catch(() => {});
    const cred = await createUserWithEmailAndPassword(authInstance, cleanEmail, password);
    return cred.user;
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
}

export async function loginWithEmail(email, password) {
  const authInstance = ensureAuth();
  const cleanEmail = String(email || '').trim();
  try {
    await setPersistence(authInstance, browserLocalPersistence).catch(() => {});
    const cred = await signInWithEmailAndPassword(authInstance, cleanEmail, password);
    return cred.user;
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
}

export async function logoutUser() {
  const authInstance = ensureAuth();
  try {
    await signOut(authInstance);
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
}

export function subscribeToAuthChanges(callback) {
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

/**
 * Sends a password reset email without revealing whether an account exists.
 */
export async function requestPasswordReset(email) {
  const authInstance = ensureAuth();
  const trimmed = String(email || '').trim();
  if (!trimmed) {
    throw new Error('Please enter your email address.');
  }
  try {
    await sendPasswordResetEmail(authInstance, trimmed);
  } catch (err) {
    if (err?.code === 'auth/user-not-found') {
      // Do not enumerate whether an email is registered
      return;
    }
    throw new Error(formatAuthError(err));
  }
}

export async function reauthenticateCurrentUser(password) {
  const authInstance = ensureAuth();
  const currentUser = authInstance.currentUser;
  if (!currentUser || !currentUser.email) {
    throw new Error('No authenticated email session found.');
  }
  try {
    const credential = EmailAuthProvider.credential(currentUser.email, password);
    await reauthenticateWithCredential(currentUser, credential);
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
}

export async function deleteCurrentAuthUser() {
  const authInstance = ensureAuth();
  const currentUser = authInstance.currentUser;
  if (!currentUser) {
    throw new Error('No authenticated user session found.');
  }
  try {
    await deleteUser(currentUser);
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
}
