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
      return 'Invalid email or password.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase Authentication.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled in Firebase Console.';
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
  try {
    await setPersistence(authInstance, browserLocalPersistence);
    const cred = await createUserWithEmailAndPassword(authInstance, email.trim(), password);
    return cred.user;
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
}

export async function loginWithEmail(email, password) {
  const authInstance = ensureAuth();
  try {
    await setPersistence(authInstance, browserLocalPersistence);
    const cred = await signInWithEmailAndPassword(authInstance, email.trim(), password);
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
