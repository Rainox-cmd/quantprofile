import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Copy,
  Trash2,
  CheckCircle2,
  SlidersHorizontal,
  ArrowUpRight,
  AlertCircle,
} from 'lucide-react';
import { useEnsureMarketData, usePortfolios } from '../../context/PortfolioContext';
import { useTheme } from '../../context/ThemeContext';
import {
  formatCurrency,
  formatSignedPct,
  getPortfolioTotalValue,
} from '../../data/mockData';
import { computeHistoricalPortfolioAnalytics } from '../../calculations/portfolio';
import { SampleDataBadge } from '../../components/Common/PortfolioSelector';
import { MarketDataErrorBanner, MarketDataLoadingNotice } from '../../components/Common/MarketDataStatus';

export default function Portfolios() {
  useEnsureMarketData();
  const navigate = useNavigate();
  const {
    portfolios,
    portfoliosLoading,
    portfoliosError,
    activePortfolioId,
    setActivePortfolioId,
    duplicatePortfolio,
    deletePortfolio,
    loadStarterPortfolios,
    marketData,
  } = usePortfolios();
  const { prefs } = useTheme();
  const [actionError, setActionError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [duplicatingId, setDuplicatingId] = useState(null);

  const handleOpenDashboard = (id) => {
    setActivePortfolioId(id);
    navigate('/');
  };

  const handleEditBuilder = (id) => {
    setActivePortfolioId(id);
    navigate(`/builder?id=${encodeURIComponent(id)}`);
  };

  const handleConfirmDelete = async (pf) => {
    setActionError('');
    setDeletingId(pf.id);
    try {
      await deletePortfolio(pf.id);
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(err?.message || 'Unable to delete portfolio.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDuplicate = async (id) => {
    if (duplicatingId) return;
    setActionError('');
    setDuplicatingId(id);
    try {
      await duplicatePortfolio(id);
    } catch (err) {
      setActionError(err?.message || 'Unable to duplicate portfolio.');
    } finally {
      setDuplicatingId(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-header-meta">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page-title">Portfolios</h1>
            <SampleDataBadge />
          </div>
          <p className="page-subtitle">
            Cloud Firestore-persisted portfolios backed by 2015–2017 historical market data
          </p>
        </div>

        <div className="page-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate('/builder?new=1')}
          >
            <Plus size={15} />
            New Portfolio
          </button>
        </div>
      </div>

      <MarketDataErrorBanner />
      <MarketDataLoadingNotice />

      {(portfoliosError || actionError) && (
        <div
          className="surface-card"
          role="alert"
          style={{
            padding: '10px 14px',
            marginBottom: 14,
            borderColor: 'var(--color-negative)',
            backgroundColor: 'var(--color-negative-muted)',
            color: 'var(--color-negative)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 13,
          }}
        >
          <AlertCircle size={15} />
          <span>{actionError || portfoliosError}</span>
        </div>
      )}

      {portfoliosLoading ? (
        <div className="surface-card card-pad" style={{ textAlign: 'center', padding: 40 }}>
          <p className="text-secondary">Loading portfolios from Cloud Firestore...</p>
        </div>
      ) : portfolios.length === 0 ? (
        <div className="surface-card card-pad" style={{ textAlign: 'center', padding: 48 }}>
          <h2 style={{ marginBottom: 8 }}>No Portfolios Saved</h2>
          <p className="text-secondary" style={{ marginBottom: 18 }}>
            Create a new hypothetical portfolio or load the 3 historical starter presets.
          </p>
          <div style={{ display: 'inline-flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate('/builder?new=1')}
            >
              <Plus size={15} />
              Create Portfolio
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={loadStarterPortfolios}
            >
              Load Starter Portfolios
            </button>
          </div>
        </div>
      ) : (
        <div className="grid-3-col">
          {portfolios.map((pf) => {
            const isActive = pf.id === activePortfolioId;
            const total = getPortfolioTotalValue(pf);
            const stats = computeHistoricalPortfolioAnalytics(pf, marketData.recordsMap, 24);

            return (
              <div
                key={pf.id}
                className="surface-card surface-interactive card-pad"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 14,
                  borderColor: isActive ? 'var(--accent-primary)' : undefined,
                }}
              >
                <div>
                  <div className="card-header" style={{ marginBottom: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <h2 className="card-title">{pf.name}</h2>
                      {isActive && (
                        <span className="badge badge-positive">
                          <CheckCircle2 size={11} />
                          Active
                        </span>
                      )}
                    </div>
                    <span className="badge badge-neutral">
                      {pf.isSample ? 'Preset' : 'Custom'}
                    </span>
                  </div>

                  <p className="text-secondary" style={{ fontSize: 12.5, minHeight: 36 }}>
                    {pf.description || 'Custom hypothetical allocation.'}
                  </p>

                  <div
                    className="surface-card-secondary"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, 1fr)',
                      gap: 10,
                      marginTop: 14,
                      padding: '10px 12px',
                    }}
                  >
                    <div>
                      <div className="text-muted" style={{ fontSize: 11 }}>
                        Initial Capital
                      </div>
                      <div className="num" style={{ fontWeight: 600, fontSize: 14 }}>
                        {formatCurrency(total, prefs.compactCurrency)}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted" style={{ fontSize: 11 }}>
                        2Y Hist. Return
                      </div>
                      <div
                        className={`num ${
                          stats.totalReturnPct >= 0 ? 'text-positive' : 'text-negative'
                        }`}
                        style={{ fontWeight: 600, fontSize: 14 }}
                      >
                        {formatSignedPct(stats.totalReturnPct)}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted" style={{ fontSize: 11 }}>
                        Ann. Volatility
                      </div>
                      <div className="num" style={{ fontWeight: 500, fontSize: 13 }}>
                        {stats.annualizedVolPct.toFixed(2)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-muted" style={{ fontSize: 11 }}>
                        Sharpe (1% Rf)
                      </div>
                      <div className="num" style={{ fontWeight: 500, fontSize: 13 }}>
                        {stats.sharpeRatio.toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    paddingTop: 10,
                    borderTop: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleOpenDashboard(pf.id)}
                    >
                      Overview
                      <ArrowUpRight size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleEditBuilder(pf.id)}
                      title="Edit in Portfolio Builder"
                    >
                      <SlidersHorizontal size={13} />
                      Edit
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={duplicatingId === pf.id}
                      onClick={() => handleDuplicate(pf.id)}
                      title="Duplicate portfolio"
                      aria-label={`Duplicate ${pf.name}`}
                    >
                      <Copy size={13} />
                    </button>
                    {confirmDeleteId === pf.id ? (
                      <>
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-sm"
                          disabled={deletingId === pf.id}
                          onClick={() => handleConfirmDelete(pf)}
                          aria-label={`Confirm delete ${pf.name}`}
                        >
                          {deletingId === pf.id ? 'Deleting...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          disabled={deletingId === pf.id}
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        onClick={() => setConfirmDeleteId(pf.id)}
                        title="Delete portfolio"
                        aria-label={`Delete ${pf.name}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
