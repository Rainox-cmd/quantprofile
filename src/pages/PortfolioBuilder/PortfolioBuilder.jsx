import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Save, Trash2, Search, Check, AlertCircle } from 'lucide-react';
import { usePortfolios } from '../../context/PortfolioContext';
import {
  ASSET_UNIVERSE,
  formatCurrency,
  getAssetBySymbol,
} from '../../data/mockData';
import { SampleDataBadge } from '../../components/Common/PortfolioSelector';
import { PortfolioLoadingState } from '../../components/Common/EmptyPortfolioState';
import { MarketDataErrorBanner } from '../../components/Common/MarketDataStatus';
import AllocationDonutChart from '../../components/Charts/AllocationDonutChart';

export default function PortfolioBuilder() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { portfolios, portfoliosLoading, activePortfolio, savePortfolio, marketData } = usePortfolios();

  const isNewMode = searchParams.get('new') === '1';
  const paramId = searchParams.get('id');
  const paramAsset = searchParams.get('asset');

  const sourcePortfolio = useMemo(() => {
    if (isNewMode) return null;
    if (paramId) return portfolios.find((p) => p.id === paramId) || activePortfolio;
    return activePortfolio;
  }, [isNewMode, paramId, portfolios, activePortfolio]);

  const [editingId, setEditingId] = useState(sourcePortfolio?.id || null);
  const [name, setName] = useState(sourcePortfolio?.name || 'New Hypothetical Portfolio');
  const [description, setDescription] = useState(
    sourcePortfolio?.description || 'Custom educational allocation.'
  );
  const [rows, setRows] = useState(() =>
    sourcePortfolio?.holdings
      ? sourcePortfolio.holdings.map((h) => ({ symbol: h.symbol, amount: Number(h.amount) }))
      : [
          { symbol: 'SPY', amount: 40000 },
          { symbol: 'AAPL', amount: 30000 },
          { symbol: 'MSFT', amount: 30000 },
        ]
  );

  const [assetQuery, setAssetQuery] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');
  const [validationError, setValidationError] = useState('');
  const [saving, setSaving] = useState(false);

  // Sync if user switches ?new=1 or ?id=...
  useEffect(() => {
    if (isNewMode) {
      setEditingId(null);
      setName('New Hypothetical Portfolio');
      setDescription('Custom educational allocation.');
      setRows([
        { symbol: 'SPY', amount: 50000 },
        { symbol: 'AAPL', amount: 50000 },
      ]);
    } else if (sourcePortfolio) {
      setEditingId(sourcePortfolio.id);
      setName(sourcePortfolio.name);
      setDescription(sourcePortfolio.description || '');
      setRows(
        sourcePortfolio.holdings.map((h) => ({
          symbol: h.symbol,
          amount: Number(h.amount),
        }))
      );
    }
  }, [isNewMode, sourcePortfolio?.id]);

  // Add asset if navigated from Topbar lookup (?asset=QQQ)
  useEffect(() => {
    if (!paramAsset) return;
    const asset = getAssetBySymbol(paramAsset);
    if (!asset) return;
    setRows((prev) => {
      if (prev.some((r) => r.symbol === asset.symbol)) return prev;
      return [...prev, { symbol: asset.symbol, amount: 10000 }];
    });
  }, [paramAsset]);

  const totalValue = useMemo(
    () => rows.reduce((sum, r) => sum + (Number.isFinite(r.amount) ? Math.max(0, r.amount) : 0), 0),
    [rows]
  );

  const enrichedRows = useMemo(() => {
    return rows.map((r) => {
      const asset = getAssetBySymbol(r.symbol);
      const recs = marketData.recordsMap?.[r.symbol] || [];
      const lastRec = recs[recs.length - 1];
      const weightPct = totalValue > 0 ? (Math.max(0, r.amount) / totalValue) * 100 : 0;
      return {
        ...r,
        name: asset?.name || r.symbol,
        assetClass: asset?.assetClass || 'Equity',
        historicalClose: lastRec ? lastRec.close : 0,
        weightPct,
      };
    });
  }, [rows, totalValue, marketData.recordsMap]);

  const availableAssets = useMemo(() => {
    const q = assetQuery.trim().toLowerCase();
    return ASSET_UNIVERSE.filter((a) => {
      if (!q) return true;
      return (
        a.symbol.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.assetClass.toLowerCase().includes(q)
      );
    });
  }, [assetQuery]);

  const handleAddAsset = (symbol) => {
    setValidationError('');
    setSaveSuccess('');
    if (rows.some((r) => r.symbol === symbol)) return;
    setRows((prev) => [...prev, { symbol, amount: 10000 }]);
  };

  const handleRemoveAsset = (symbol) => {
    setValidationError('');
    setSaveSuccess('');
    setRows((prev) => prev.filter((r) => r.symbol !== symbol));
  };

  const handleAmountChange = (symbol, rawValue) => {
    setValidationError('');
    setSaveSuccess('');
    const num = rawValue === '' ? 0 : Number(rawValue);
    setRows((prev) =>
      prev.map((r) => (r.symbol === symbol ? { ...r, amount: Number.isNaN(num) ? 0 : num } : r))
    );
  };

  const handleWeightChange = (symbol, rawPct) => {
    setValidationError('');
    setSaveSuccess('');
    const pct = Math.max(0, Math.min(100, Number(rawPct) || 0));
    const baseTotal = totalValue > 0 ? totalValue : 100000;
    const otherTotal = rows
      .filter((r) => r.symbol !== symbol)
      .reduce((s, r) => s + Math.max(0, r.amount), 0);

    const newAmount = Math.round((pct / 100) * baseTotal);
    const remainingTarget = Math.max(0, baseTotal - newAmount);

    setRows((prev) =>
      prev.map((r) => {
        if (r.symbol === symbol) return { ...r, amount: newAmount };
        if (otherTotal <= 0) return r;
        const scaled = Math.round((Math.max(0, r.amount) / otherTotal) * remainingTarget);
        return { ...r, amount: scaled };
      })
    );
  };

  const handleEqualWeight = () => {
    if (!rows.length) return;
    const baseTotal = totalValue > 0 ? totalValue : 100000;
    const each = Math.round(baseTotal / rows.length);
    setRows((prev) => prev.map((r) => ({ ...r, amount: each })));
    setSaveSuccess('');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaveSuccess('');
    setValidationError('');

    if (!name.trim()) {
      setValidationError('Portfolio name is required.');
      return;
    }
    if (rows.length === 0) {
      setValidationError('Add at least one historical asset to save the portfolio.');
      return;
    }
    if (rows.some((r) => !Number.isFinite(r.amount) || r.amount <= 0)) {
      setValidationError('Every holding must have a positive hypothetical investment amount.');
      return;
    }

    setSaving(true);
    try {
      const saved = await savePortfolio({
        id: editingId,
        name: name.trim(),
        description: description.trim(),
        isSample: false,
        holdings: enrichedRows.map((r) => ({
          symbol: r.symbol,
          amount: Math.round(r.amount),
          targetPct: Number(r.weightPct.toFixed(1)),
        })),
      });

      setEditingId(saved.id);
      setSaveSuccess(`Saved "${saved.name}" to Cloud Firestore.`);
    } catch (err) {
      setValidationError(err?.message || 'Unable to save portfolio to Cloud Firestore.');
    } finally {
      setSaving(false);
    }
  };

  if (!isNewMode && portfoliosLoading) {
    return <PortfolioLoadingState />;
  }

  return (
    <form onSubmit={handleSave}>
      <div className="page-header">
        <div className="page-header-meta">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page-title">Portfolio Builder</h1>
            <SampleDataBadge />
          </div>
          <p className="page-subtitle">
            Construct or modify hypothetical portfolios using historical market instruments (2015–2017)
          </p>
        </div>

        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleEqualWeight}
            disabled={rows.length < 2}
          >
            Equal Weight
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Save size={15} />
            {saving ? 'Saving...' : 'Save Portfolio'}
          </button>
        </div>
      </div>

      <MarketDataErrorBanner />

      {validationError && (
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
          <span>{validationError}</span>
        </div>
      )}

      {saveSuccess && (
        <div
          className="surface-card"
          role="status"
          style={{
            padding: '10px 14px',
            marginBottom: 14,
            borderColor: 'var(--color-positive)',
            backgroundColor: 'var(--color-positive-muted)',
            color: 'var(--color-positive)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            fontSize: 13,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Check size={15} />
            {saveSuccess}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => navigate('/')}
          >
            View in Overview
          </button>
        </div>
      )}

      <div className="grid-asymmetric-main">
        {/* Left: Metadata + Holdings Table */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="surface-card card-pad">
            <div className="grid-2-col">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <label
                  htmlFor="pf-name"
                  style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)' }}
                >
                  Portfolio Name
                </label>
                <input
                  id="pf-name"
                  type="text"
                  className={`input ${!name.trim() && validationError ? 'input-error' : ''}`}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setValidationError('');
                    setSaveSuccess('');
                  }}
                  placeholder="e.g. Global Core Allocation"
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <label
                  htmlFor="pf-desc"
                  style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)' }}
                >
                  Strategy Note
                </label>
                <input
                  id="pf-desc"
                  type="text"
                  className="input"
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    setSaveSuccess('');
                  }}
                  placeholder="Optional research objective"
                />
              </div>
            </div>
          </div>

          <div className="surface-card card-pad">
            <div className="card-header">
              <div>
                <h2 className="card-title">Hypothetical Holdings ({rows.length})</h2>
                <p className="card-subtitle">
                  Edit investment amounts or adjust allocation percentages directly
                </p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="text-muted" style={{ fontSize: 11 }}>
                  Total Value
                </div>
                <div className="num" style={{ fontSize: 17, fontWeight: 600 }}>
                  {formatCurrency(totalValue)}
                </div>
              </div>
            </div>

            {rows.length === 0 ? (
              <div
                style={{
                  padding: '36px 16px',
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                  border: '1px dashed var(--border-subtle)',
                  borderRadius: 'var(--radius-sm)',
                }}
              >
                No assets in this portfolio yet. Add instruments from the Sample Asset Universe panel.
              </div>
            ) : (
              <div className="table-scroll">
                <table className="qf-table">
                  <thead>
                    <tr>
                      <th>Symbol</th>
                      <th>Asset Name</th>
                      <th className="text-right">Hist. Close (2017-11-10)</th>
                      <th className="text-right">Investment ($)</th>
                      <th className="text-right">Allocation (%)</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {enrichedRows.map((row) => (
                      <tr key={row.symbol}>
                        <td>
                          <span
                            className="mono"
                            style={{ fontWeight: 600, color: 'var(--accent-primary)' }}
                          >
                            {row.symbol}
                          </span>
                        </td>
                        <td>
                          <div style={{ fontSize: 12.5 }}>{row.name}</div>
                          <div className="text-muted" style={{ fontSize: 11 }}>
                            {row.assetClass}
                          </div>
                        </td>
                        <td className="text-right num">
                          {row.historicalClose > 0 ? formatCurrency(row.historicalClose) : '—'}
                        </td>
                        <td className="text-right">
                          <input
                            type="number"
                            min="0"
                            step="500"
                            className={`input num ${row.amount <= 0 ? 'input-error' : ''}`}
                            style={{ width: 118, textAlign: 'right', height: 30 }}
                            value={row.amount}
                            onChange={(e) => handleAmountChange(row.symbol, e.target.value)}
                            aria-label={`${row.symbol} investment amount`}
                          />
                        </td>
                        <td className="text-right">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.5"
                            className="input num"
                            style={{ width: 82, textAlign: 'right', height: 30 }}
                            value={Number(row.weightPct.toFixed(1))}
                            onChange={(e) => handleWeightChange(row.symbol, e.target.value)}
                            aria-label={`${row.symbol} allocation percentage`}
                          />
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn btn-danger-ghost btn-sm"
                            onClick={() => handleRemoveAsset(row.symbol)}
                            aria-label={`Remove ${row.symbol}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right: Asset Universe Search + Live Allocation Donut */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="surface-card card-pad">
            <div className="card-header" style={{ marginBottom: 10 }}>
              <div>
                <h2 className="card-title">Add Sample Assets</h2>
                <p className="card-subtitle">Select instruments to include</p>
              </div>
            </div>

            <div style={{ position: 'relative', marginBottom: 10 }}>
              <Search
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
                type="text"
                className="input"
                style={{ width: '100%', paddingLeft: 30 }}
                placeholder="Search symbol, name, or class..."
                value={assetQuery}
                onChange={(e) => setAssetQuery(e.target.value)}
              />
            </div>

            <div
              style={{
                maxHeight: 260,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              {availableAssets.map((asset) => {
                const added = rows.some((r) => r.symbol === asset.symbol);
                return (
                  <div
                    key={asset.symbol}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '7px 10px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--bg-surface-secondary)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span
                          className="mono"
                          style={{ fontWeight: 600, fontSize: 12, color: 'var(--accent-primary)' }}
                        >
                          {asset.symbol}
                        </span>
                        <span className="text-muted" style={{ fontSize: 11 }}>
                          {asset.assetClass}
                        </span>
                      </div>
                      <div
                        className="text-secondary"
                        style={{
                          fontSize: 12,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {asset.name}
                      </div>
                    </div>

                    <button
                      type="button"
                      className={`btn btn-sm ${added ? 'btn-ghost' : 'btn-secondary'}`}
                      disabled={added}
                      onClick={() => handleAddAsset(asset.symbol)}
                    >
                      {added ? 'Added' : <><Plus size={13} /> Add</>}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="surface-card card-pad">
            <div className="card-header">
              <div>
                <h2 className="card-title">Allocation Distribution</h2>
                <p className="card-subtitle">Live weight preview</p>
              </div>
            </div>
            {enrichedRows.length > 0 ? (
              <AllocationDonutChart holdings={enrichedRows} height={180} />
            ) : (
              <div className="text-muted" style={{ fontSize: 12.5, padding: '16px 0' }}>
                Add assets to view allocation breakdown.
              </div>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
