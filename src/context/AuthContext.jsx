import { createContext, useContext, useEffect, useState } from 'react';
import {
  loginWithEmail,
  logoutUser,
  registerWithEmail,
  subscribeToAuthChanges,
} from '../services/authService';
import { firebaseConfigError, isFirebaseConfigured } from '../services/firebase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState(firebaseConfigError);

  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges((firebaseUser) => {
      setUser(firebaseUser || null);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const login = async (email, password) => {
    setAuthError(null);
    try {
      const loggedInUser = await loginWithEmail(email, password);
      return loggedInUser;
    } catch (err) {
      setAuthError(err?.message || 'Unable to sign in.');
      throw err;
    }
  };

  const register = async (email, password) => {
    setAuthError(null);
    try {
      const createdUser = await registerWithEmail(email, password);
      return createdUser;
    } catch (err) {
      setAuthError(err?.message || 'Unable to create account.');
      throw err;
    }
  };

  const logout = async () => {
    setAuthError(null);
    try {
      await logoutUser();
    } catch (err) {
      setAuthError(err?.message || 'Unable to sign out.');
      throw err;
    }
  };

  const clearAuthError = () => setAuthError(null);

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        authError,
        isFirebaseConfigured,
        login,
        register,
        logout,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
