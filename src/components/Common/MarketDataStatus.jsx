import { AlertCircle, Info, RefreshCw } from 'lucide-react';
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

export function PortfolioErrorBanner() {
  const { portfoliosError, refreshPortfolios, portfoliosLoading } = usePortfolios();
  if (!portfoliosError) return null;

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
          <strong>Portfolio Sync Error:</strong> {portfoliosError}
        </span>
      </span>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={refreshPortfolios}
        disabled={portfoliosLoading}
      >
        <RefreshCw size={13} />
        {portfoliosLoading ? 'Retrying...' : 'Retry'}
      </button>
    </div>
  );
}

export function MarketDataLoadingNotice() {
  const { marketData } = usePortfolios();
  if (!marketData.loading) return null;

  return (
    <div
      className="glass-clear"
      style={{
        padding: '10px 14px',
        marginBottom: 16,
        fontSize: 12.5,
        color: 'var(--text-secondary)',
      }}
    >
      Loading cleaned historical CSV series (2005–2017)...
    </div>
  );
}

export function HistoricalCoverageNotice({ analytics }) {
  const { marketData } = usePortfolios();
  if (marketData.loading || !analytics?.excludedSymbols?.length) return null;

  return (
    <div
      className="glass-clear"
      role="status"
      style={{
        padding: '10px 14px',
        marginBottom: 16,
        fontSize: 12.5,
        color: 'var(--text-secondary)',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
      }}
    >
      <Info size={15} color="var(--accent-primary)" style={{ flexShrink: 0 }} />
      <span>
        Historical CSV prices are unavailable for custom holding(s):{' '}
        <strong style={{ color: 'var(--text-primary)' }}>
          {analytics.excludedSymbols.join(', ')}
        </strong>
        . Portfolio allocations retain all holdings; historical return and risk figures cover{' '}
        {analytics.hasHistoricalData
          ? `${analytics.coveredWeightPct}% of portfolio capital.`
          : '0% of portfolio capital (metrics unavailable).'}
      </span>
    </div>
  );
}
