import { AlertCircle, RefreshCw } from 'lucide-react';
import { usePortfolios } from '../../context/PortfolioContext';

export function MarketDataErrorBanner() {
  const { marketData, reloadMarketData } = usePortfolios();
  if (!marketData.error) return null;

  return (
    <div
      className="surface-card"
      role="alert"
      style={{
        padding: '12px 16px',
        marginBottom: 16,
        borderColor: 'var(--color-negative)',
        backgroundColor: 'var(--color-negative-muted)',
        color: 'var(--color-negative)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        flexWrap: 'wrap',
        fontSize: 13,
      }}
    >
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        <AlertCircle size={16} />
        <span>
          <strong>Historical Data Error:</strong> {marketData.error}
        </span>
      </span>
      <button type="button" className="btn btn-secondary btn-sm" onClick={reloadMarketData}>
        <RefreshCw size={13} />
        Retry
      </button>
    </div>
  );
}

export function MarketDataLoadingNotice() {
  const { marketData } = usePortfolios();
  if (!marketData.loading) return null;

  return (
    <div
      className="surface-card"
      style={{
        padding: '10px 14px',
        marginBottom: 16,
        fontSize: 12.5,
        color: 'var(--text-secondary)',
      }}
    >
      Loading cleaned historical CSV series (2015–2017)...
    </div>
  );
}
