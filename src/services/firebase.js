// ==========================================================================
// Firebase Initialization (App, Auth, Firestore)
// Reads configuration exclusively from Vite environment variables.
// ==========================================================================

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const REQUIRED_ENV_VARS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
];

const missingVars = REQUIRED_ENV_VARS.filter((key) => {
  const val = import.meta.env[key];
  return !val || String(val).trim() === '';
});

let app = null;
let auth = null;
let db = null;
let firebaseConfigError = null;

if (missingVars.length > 0) {
  firebaseConfigError = `Missing required Firebase environment variable(s): ${missingVars.join(', ')}.`;
} else {
  const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  };

  try {
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  } catch (err) {
    firebaseConfigError = err?.message || 'Failed to initialize Firebase SDK.';
  }
}

export const isFirebaseConfigured = Boolean(app && auth && db && !firebaseConfigError);
export { app, auth, db, firebaseConfigError };
