import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Lock, Mail, AlertCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import ThemeToggle from '../../components/ThemeToggle/ThemeToggle';

export default function LoginPage() {
  const {
    user,
    authLoading,
    authError,
    isFirebaseConfigured,
    login,
    register,
    sendPasswordReset,
    clearAuthError,
  } = useAuth();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/';

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState('');
  const [resetNotice, setResetNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!authLoading && user) {
    return <Navigate to={redirectTo} replace />;
  }

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setLocalError('');
    setResetNotice('');
    clearAuthError();
  };

  const handlePasswordReset = async () => {
    setLocalError('');
    setResetNotice('');
    clearAuthError();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setLocalError('Enter your email address above first to receive a password reset link.');
      return;
    }
    setSubmitting(true);
    try {
      await sendPasswordReset(trimmedEmail);
      setResetNotice('If an account exists for this email, a password reset link has been sent.');
    } catch (err) {
      setLocalError(err?.message || 'Unable to send password reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    clearAuthError();

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setLocalError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    if (mode === 'register' && password !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(trimmedEmail, password);
      } else {
        await register(trimmedEmail, password);
      }
    } catch {
      // Error is captured in authError via AuthContext
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = localError || authError;

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '20px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 'var(--radius-sm)',
              background: 'var(--glass-secondary-bg)',
              border: '1px solid var(--crystal-border-strong)',
              boxShadow: 'var(--crystal-highlight-strong)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 17L9.5 10.5L14 14L20 6.5"
                stroke="var(--accent-primary)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="20" cy="6.5" r="2.2" fill="var(--color-positive)" />
            </svg>
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, letterSpacing: '-0.02em' }}>
              Quantfolio
            </div>
            <div className="text-muted" style={{ fontSize: 11 }}>
              Portfolio Analytics & Risk Management
            </div>
          </div>
        </div>
        <ThemeToggle />
      </div>

      <div style={{ width: '100%', maxWidth: 416, margin: '32px auto' }}>
        <div className="glass-panel card-pad" style={{ padding: '26px 28px' }}>
          <div style={{ marginBottom: 18 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 8,
              }}
            >
              <h1 style={{ fontSize: 19, fontWeight: 600 }}>
                {mode === 'login' ? 'Sign in to Workspace' : 'Create Research Account'}
              </h1>
              <span className="badge badge-sample">2005–2017 Dataset</span>
            </div>
            <p className="text-secondary" style={{ fontSize: 12.5 }}>
              {mode === 'login'
                ? 'Access your saved hypothetical portfolios and historical analytics.'
                : 'Register with email and password to persist portfolios in Cloud Firestore.'}
            </p>
          </div>

          <div
            className="segmented-control"
            style={{ width: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr', marginBottom: 18 }}
          >
            <button
              type="button"
              className={`segmented-btn ${mode === 'login' ? 'active' : ''}`}
              onClick={() => switchMode('login')}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`segmented-btn ${mode === 'register' ? 'active' : ''}`}
              onClick={() => switchMode('register')}
            >
              Register
            </button>
          </div>

          {displayError && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                marginBottom: 14,
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--color-negative)',
                backgroundColor: 'var(--color-negative-muted)',
                color: 'var(--color-negative)',
                fontSize: 12.5,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
              }}
            >
              <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{displayError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <label
                htmlFor="auth-email"
                style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)' }}
              >
                Email Address
              </label>
              <div style={{ position: 'relative' }}>
                <Mail
                  size={14}
                  style={{
                    position: 'absolute',
                    left: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                  }}
                />
                <input
                  id="auth-email"
                  type="email"
                  className="input"
                  style={{ width: '100%', paddingLeft: 32 }}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="analyst@example.com"
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <label
                htmlFor="auth-password"
                style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)' }}
              >
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={14}
                  style={{
                    position: 'absolute',
                    left: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                  }}
                />
                <input
                  id="auth-password"
                  type="password"
                  className="input"
                  style={{ width: '100%', paddingLeft: 32 }}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                />
              </div>
            </div>

            {mode === 'register' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <label
                  htmlFor="auth-confirm"
                  style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)' }}
                >
                  Confirm Password
                </label>
                <div style={{ position: 'relative' }}>
                  <Lock
                    size={14}
                    style={{
                      position: 'absolute',
                      left: 10,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-muted)',
                    }}
                  />
                  <input
                    id="auth-confirm"
                    type="password"
                    className="input"
                    style={{ width: '100%', paddingLeft: 32 }}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    autoComplete="new-password"
                    required
                  />
                </div>
              </div>
            )}

            {resetNotice && (
              <div
                role="status"
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-positive)',
                  backgroundColor: 'var(--color-positive-muted)',
                  color: 'var(--color-positive)',
                  fontSize: 12.5,
                }}
              >
                {resetNotice}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || !isFirebaseConfigured}
              style={{ width: '100%', marginTop: 4 }}
            >
              {submitting
                ? mode === 'login'
                  ? 'Signing in...'
                  : 'Creating account...'
                : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
              {!submitting && <ArrowRight size={15} />}
            </button>

            {mode === 'login' && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={submitting || !isFirebaseConfigured}
                onClick={handlePasswordReset}
                style={{ alignSelf: 'center', fontSize: 12 }}
              >
                Forgot password?
              </button>
            )}
          </form>
        </div>
      </div>

      <div className="text-muted" style={{ textAlign: 'center', fontSize: 11.5 }}>
        Educational historical portfolio simulator (2005–2017 CSV data). Not live market prices or investment advice.
      </div>
    </div>
  );
}
