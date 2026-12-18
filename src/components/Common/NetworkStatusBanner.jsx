import { useEffect, useState } from 'react';
import { WifiOff, Wifi } from 'lucide-react';

/**
 * Displays a live connectivity banner when the browser goes offline
 * or recovers from an offline state.
 */
export default function NetworkStatusBanner() {
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [justRestored, setJustRestored] = useState(false);

  useEffect(() => {
    let restoreTimer = null;

    const handleOffline = () => {
      if (restoreTimer) clearTimeout(restoreTimer);
      setJustRestored(false);
      setOnline(false);
    };

    const handleOnline = () => {
      setOnline(true);
      setJustRestored(true);
      restoreTimer = setTimeout(() => setJustRestored(false), 3500);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (restoreTimer) clearTimeout(restoreTimer);
    };
  }, []);

  if (online && !justRestored) return null;

  return (
    <div
      className="surface-card"
      role={online ? 'status' : 'alert'}
      style={{
        padding: '10px 14px',
        marginBottom: 16,
        borderColor: online ? 'var(--color-positive)' : 'var(--color-negative)',
        backgroundColor: online ? 'var(--color-positive-muted)' : 'var(--color-negative-muted)',
        color: online ? 'var(--color-positive)' : 'var(--color-negative)',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        fontSize: 13,
      }}
    >
      {online ? <Wifi size={15} /> : <WifiOff size={15} />}
      <span>
        {online
          ? 'Internet connection restored.'
          : 'You are offline. Historical data fetches and Cloud Firestore saves are unavailable until you reconnect.'}
      </span>
    </div>
  );
}
