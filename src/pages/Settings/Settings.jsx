import { useEffect, useState } from 'react';
import { Sun, Moon, Plus, Shield, Info, Check, LogOut, Trash2, AlertTriangle } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { usePortfolios } from '../../context/PortfolioContext';

export default function Settings() {
  const { theme, setTheme, prefs, updatePref } = useTheme();
  const { user, logout, deleteAccount } = useAuth();
  const { loadStarterPortfolios, deleteAllUserData, portfoliosLoading, portfoliosError } = usePortfolios();
  const [starterDone, setStarterDone] = useState(false);
  const [showDeleteBox, setShowDeleteBox] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    if (!starterDone) return;
    const timer = setTimeout(() => setStarterDone(false), 3000);
    return () => clearTimeout(timer);
  }, [starterDone]);

  const handleLoadStarter = async () => {
    setActionError('');
    setStarterDone(false);
    const ok = await loadStarterPortfolios();
    if (ok) {
      setStarterDone(true);
    }
  };

  const handleLogout = async () => {
    setActionError('');
    try {
      await logout();
    } catch (err) {
      setActionError(err?.message || 'Unable to sign out.');
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    setDeleteError('');
    if (deleteConfirmText.trim() !== 'DELETE') {
      setDeleteError('Please type DELETE in all caps to confirm permanent deletion.');
      return;
    }
    if (!deletePassword) {
      setDeleteError('Please enter your current password to reauthenticate.');
      return;
    }

    setDeletingAccount(true);
    try {
      await deleteAccount(deletePassword, deleteAllUserData);
    } catch (err) {
      setDeleteError(err?.message || 'Unable to complete account deletion.');
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-header-meta">
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Appearance, display preferences, local workspace data, and application details
          </p>
        </div>
      </div>

      <div className="grid-2-col">
        {/* Appearance */}
        <section className="surface-card card-pad">
          <div className="card-header">
            <div>
              <h2 className="card-title">Appearance</h2>
              <p className="card-subtitle">Select your preferred interface theme</p>
            </div>
          </div>

          <div className="grid-2-col" style={{ gap: 12 }}>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`${theme === 'dark' ? 'glass-icy' : 'surface-card-secondary'} surface-interactive`}
              style={{
                padding: 14,
                textAlign: 'left',
                borderColor: theme === 'dark' ? 'var(--crystal-border-hover)' : undefined,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Moon size={16} color="var(--accent-primary)" />
                {theme === 'dark' && <span className="badge badge-positive">Active</span>}
              </div>
              <div style={{ fontWeight: 600, fontSize: 13 }}>Navy Dark</div>
              <div className="text-secondary" style={{ fontSize: 12 }}>
                Deep navy canvas with muted teal accents
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`${theme === 'light' ? 'glass-icy' : 'surface-card-secondary'} surface-interactive`}
              style={{
                padding: 14,
                textAlign: 'left',
                borderColor: theme === 'light' ? 'var(--crystal-border-hover)' : undefined,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Sun size={16} color="var(--accent-primary)" />
                {theme === 'light' && <span className="badge badge-positive">Active</span>}
              </div>
              <div style={{ fontWeight: 600, fontSize: 13 }}>Editorial Light</div>
              <div className="text-secondary" style={{ fontSize: 12 }}>
                Crisp cool-slate surfaces with high contrast
              </div>
            </button>
          </div>
        </section>

        {/* Display Preferences */}
        <section className="surface-card card-pad">
          <div className="card-header">
            <div>
              <h2 className="card-title">Display Preferences</h2>
              <p className="card-subtitle">Stored locally in your browser</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                cursor: 'pointer',
              }}
            >
              <div>
                <div style={{ fontSize: 13, fontWeight: 500 }}>Compact Currency Formatting</div>
                <div className="text-secondary" style={{ fontSize: 12 }}>
                  Abbreviate large values (e.g. $125.0k instead of $125,000)
                </div>
              </div>
              <input
                type="checkbox"
                checked={prefs.compactCurrency}
                onChange={(e) => updatePref('compactCurrency', e.target.checked)}
              />
            </label>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                cursor: 'pointer',
              }}
            >
              <div>
                <div style={{ fontSize: 13, fontWeight: 500 }}>Show Sample Data Badges</div>
                <div className="text-secondary" style={{ fontSize: 12 }}>
                  Display educational sample-data indicators in page headers
                </div>
              </div>
              <input
                type="checkbox"
                checked={prefs.showSampleBadge}
                onChange={(e) => updatePref('showSampleBadge', e.target.checked)}
              />
            </label>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                cursor: 'pointer',
              }}
            >
              <div>
                <div style={{ fontSize: 13, fontWeight: 500 }}>Show Benchmark on Overview</div>
                <div className="text-secondary" style={{ fontSize: 12 }}>
                  Overlay S&P 500 (Sample) on the dashboard chart by default
                </div>
              </div>
              <input
                type="checkbox"
                checked={prefs.showBenchmarkByDefault}
                onChange={(e) => updatePref('showBenchmarkByDefault', e.target.checked)}
              />
            </label>
          </div>
        </section>

        {/* Account & Cloud Firestore Sync */}
        <section className="surface-card card-pad">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Shield size={16} color="var(--accent-primary)" />
              <h2 className="card-title">Account & Cloud Firestore Sync</h2>
            </div>
            <span className="badge badge-positive">Connected</span>
          </div>

          <p className="text-secondary" style={{ fontSize: 13, marginBottom: 14 }}>
            Signed in as <strong style={{ color: 'var(--text-primary)' }}>{user?.email || 'Authenticated User'}</strong>.
            Your portfolios are persisted in Cloud Firestore under your private user workspace,
            while historical market CSVs load locally from <span className="mono">public/data/</span>.
          </p>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleLoadStarter}
              disabled={portfoliosLoading}
            >
              <Plus size={14} />
              {portfoliosLoading ? 'Adding...' : 'Add Starter Portfolios'}
            </button>
            <button type="button" className="btn btn-danger-ghost" onClick={handleLogout}>
              <LogOut size={14} />
              Sign Out
            </button>
            <button
              type="button"
              className="btn btn-danger-ghost"
              onClick={() => {
                setShowDeleteBox((prev) => !prev);
                setDeleteError('');
              }}
            >
              <Trash2 size={14} />
              Delete Account
            </button>
            {starterDone && (
              <span
                className="text-positive"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5 }}
              >
                <Check size={14} />
                Added starter portfolios to Firestore
              </span>
            )}
            {(actionError || portfoliosError) && (
              <span
                className="text-negative"
                role="alert"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5 }}
              >
                <AlertTriangle size={14} />
                {actionError || portfoliosError}
              </span>
            )}
          </div>

          {showDeleteBox && (
            <form
              onSubmit={handleDeleteAccount}
              className="surface-card-secondary"
              style={{
                marginTop: 14,
                padding: 14,
                borderColor: 'rgba(228, 119, 125, 0.35)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-negative)', fontSize: 13, fontWeight: 600 }}>
                <AlertTriangle size={15} />
                Permanent Account Deletion
              </div>
              <p className="text-secondary" style={{ fontSize: 12.5, lineHeight: 1.5 }}>
                This permanently deletes all portfolios saved under your account in Cloud Firestore and
                removes your Firebase Authentication account. This action cannot be undone.
              </p>
              <div className="grid-2-col" style={{ gap: 10 }}>
                <div>
                  <label htmlFor="delete-confirm-text" className="text-secondary" style={{ fontSize: 11.5, display: 'block', marginBottom: 4 }}>
                    Type DELETE to confirm
                  </label>
                  <input
                    id="delete-confirm-text"
                    type="text"
                    className="input"
                    style={{ width: '100%' }}
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="DELETE"
                    autoComplete="off"
                  />
                </div>
                <div>
                  <label htmlFor="delete-password" className="text-secondary" style={{ fontSize: 11.5, display: 'block', marginBottom: 4 }}>
                    Current Password (reauthentication)
                  </label>
                  <input
                    id="delete-password"
                    type="password"
                    className="input"
                    style={{ width: '100%' }}
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Enter current password"
                    autoComplete="current-password"
                  />
                </div>
              </div>
              {deleteError && (
                <div role="alert" style={{ color: 'var(--color-negative)', fontSize: 12.5 }}>
                  {deleteError}
                </div>
              )}
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setShowDeleteBox(false);
                    setDeleteConfirmText('');
                    setDeletePassword('');
                    setDeleteError('');
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-danger-ghost btn-sm"
                  disabled={deletingAccount}
                  style={{ borderColor: 'var(--color-negative)' }}
                >
                  <Trash2 size={13} />
                  {deletingAccount ? 'Deleting Account...' : 'Permanently Delete Account'}
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Application Information */}
        <section className="surface-card card-pad">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Info size={16} color="var(--accent-primary)" />
              <h2 className="card-title">About Quantfolio</h2>
            </div>
            <span className="mono text-muted" style={{ fontSize: 12 }}>
              v1.0.0
            </span>
          </div>

          <p className="text-secondary" style={{ fontSize: 13, marginBottom: 10 }}>
            Quantfolio is an educational portfolio analytics and risk management platform.
          </p>
          <p className="text-muted" style={{ fontSize: 12 }}>
            All prices, historical series, correlations, and rebalancing calculations shown in this
            frontend build use a cleaned historical market dataset (2005-02-25 to
            2017-11-10) for educational purposes only. It does not provide live prices or predict
            future performance.
          </p>
        </section>
      </div>
    </div>
  );
}
