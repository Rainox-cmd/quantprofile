import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Save, Trash2, Search, Check, AlertCircle, AlertTriangle, Calculator } from 'lucide-react';
import { useEnsureMarketData, usePortfolios } from '../../context/PortfolioContext';
import { useCalculator } from '../../context/CalculatorContext';
import {
  ASSET_UNIVERSE,
  formatCurrency,
  getAssetBySymbol,
} from '../../data/mockData';
import {
  computePortfolioBudgetSummary,
  equalizeHoldingsToBudget,
  normalizePercentagesLargestRemainder,
  updateHoldingByAmount,
  updateHoldingByTargetPct,
} from '../../calculations/portfolio';
import { SampleDataBadge } from '../../components/Common/PortfolioSelector';
import { PortfolioLoadingState } from '../../components/Common/EmptyPortfolioState';
import { MarketDataErrorBanner } from '../../components/Common/MarketDataStatus';
import AllocationDonutChart from '../../components/Charts/AllocationDonutChart';

export default function PortfolioBuilder() {
  useEnsureMarketData();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { portfolios, portfoliosLoading, activePortfolio, savePortfolio, marketData } = usePortfolios();
  const { openCalculator } = useCalculator();

  const isNewMode = searchParams.get('new') === '1';
  const paramId = searchParams.get('id');
  const paramAsset = searchParams.get('asset');

  const sourcePortfolio = useMemo(() => {
    if (isNewMode) return null;
    if (paramId) return portfolios.find((p) => p.id === paramId) || activePortfolio;
    return activePortfolio;
  }, [isNewMode, paramId, portfolios, activePortfolio]);

  const initialRows = useMemo(() => {
    if (!isNewMode && sourcePortfolio?.holdings?.length) {
      return sourcePortfolio.holdings.map((h) => ({
        symbol: h.symbol,
        amount: Number(h.amount),
      }));
    }
    return [
      { symbol: 'SPY', amount: 40000 },
      { symbol: 'AAPL', amount: 30000 },
      { symbol: 'MSFT', amount: 30000 },
    ];
  }, [isNewMode, sourcePortfolio]);

  const [editingId, setEditingId] = useState(sourcePortfolio?.id || null);
  const [name, setName] = useState(sourcePortfolio?.name || 'New Hypothetical Portfolio');
  const [description, setDescription] = useState(
    sourcePortfolio?.description || 'Custom educational allocation.'
  );
  const [rows, setRows] = useState(initialRows);
  const [totalBudget, setTotalBudget] = useState(() =>
    initialRows.reduce((s, r) => s + Math.max(0, Number(r.amount || 0)), 0) || 100000
  );
  const [editMode, setEditMode] = useState('amount'); // 'amount' | 'percent'

  const [assetQuery, setAssetQuery] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');
  const [validationError, setValidationError] = useState('');
  const [budgetWarning, setBudgetWarning] = useState('');
  const [saving, setSaving] = useState(false);

  // Sync when switching between ?new=1 and ?id=...
  useEffect(() => {
    if (isNewMode) {
      const starter = [
        { symbol: 'SPY', amount: 50000 },
        { symbol: 'AAPL', amount: 50000 },
      ];
      setEditingId(null);
      setName('New Hypothetical Portfolio');
      setDescription('Custom educational allocation.');
      setRows(starter);
      setTotalBudget(100000);
      setBudgetWarning('');
      setValidationError('');
      setSaveSuccess('');
    } else if (sourcePortfolio) {
      const nextRows = sourcePortfolio.holdings.map((h) => ({
        symbol: h.symbol,
        amount: Number(h.amount),
      }));
      const sum = nextRows.reduce((s, r) => s + Math.max(0, r.amount), 0);
      setEditingId(sourcePortfolio.id);
      setName(sourcePortfolio.name);
      setDescription(sourcePortfolio.description || '');
      setRows(nextRows);
      setTotalBudget(sum > 0 ? sum : 100000);
      setBudgetWarning('');
      setValidationError('');
      setSaveSuccess('');
    }
  }, [isNewMode, sourcePortfolio?.id]);

  // Add asset if navigated from Topbar lookup (?asset=QQQ)
  useEffect(() => {
    if (!paramAsset) return;
    const asset = getAssetBySymbol(paramAsset);
    if (!asset) return;
    setRows((prev) => {
      if (prev.some((r) => r.symbol === asset.symbol)) return prev;
      const used = prev.reduce((s, r) => s + Math.max(0, Number(r.amount || 0)), 0);
      const avail = Math.max(0, totalBudget - used);
      const defaultAlloc = avail > 0 ? Math.min(10000, avail) : 0;
      return [...prev, { symbol: asset.symbol, amount: defaultAlloc }];
    });
  }, [paramAsset]);

  const budgetSummary = useMemo(
    () => computePortfolioBudgetSummary(rows, totalBudget),
    [rows, totalBudget]
  );

  const enrichedRows = useMemo(() => {
    return budgetSummary.items.map((item) => {
      const asset = getAssetBySymbol(item.symbol);
      const recs = marketData.recordsMap?.[item.symbol] || [];
      const lastRec = recs[recs.length - 1];
      return {
        ...item,
        name: asset?.name || item.symbol,
        assetClass: asset?.assetClass || 'Equity',
        historicalClose: lastRec ? lastRec.close : 0,
        weightPct: item.allocationPct,
      };
    });
  }, [budgetSummary.items, marketData.recordsMap]);

  const donutHoldings = useMemo(() => {
    const list = enrichedRows.filter((r) => r.weightPct > 0);
    if (budgetSummary.remainingBudget > 0.01 && budgetSummary.availablePct > 0.05) {
      list.push({
        symbol: 'CASH',
        name: 'Unallocated Budget',
        weightPct: budgetSummary.availablePct,
      });
    }
    return list;
  }, [enrichedRows, budgetSummary.remainingBudget, budgetSummary.availablePct]);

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

  const handleBudgetChange = (rawVal) => {
    setSaveSuccess('');
    setValidationError('');
    setBudgetWarning('');
    const nextBudget = Math.max(0, Number(rawVal) || 0);
    setTotalBudget(nextBudget);
    if (budgetSummary.allocatedAmount > nextBudget + 0.01) {
      setBudgetWarning(
        `Allocated amount (${formatCurrency(
          budgetSummary.allocatedAmount
        )}) exceeds your new budget by ${formatCurrency(
          budgetSummary.allocatedAmount - nextBudget
        )}. Increase the budget or reduce an asset.`
      );
    }
  };

  const handleAddAsset = (symbol) => {
    setValidationError('');
    setSaveSuccess('');
    setBudgetWarning('');
    if (rows.some((r) => r.symbol === symbol)) return;

    const avail = Math.max(0, budgetSummary.remainingBudget);
    const initialAmt = avail > 0 ? Math.min(10000, avail) : 0;
    setRows((prev) => [...prev, { symbol, amount: initialAmt }]);
    if (avail <= 0) {
      setBudgetWarning(
        `${symbol} was added with $0 because 100% of your budget is already allocated. Reduce another asset or increase your total budget to fund it.`
      );
    }
  };

  const handleRemoveAsset = (symbol) => {
    setValidationError('');
    setSaveSuccess('');
    setBudgetWarning('');
    setRows((prev) => prev.filter((r) => r.symbol !== symbol));
  };

  const handleAmountChange = (symbol, rawValue) => {
    setValidationError('');
    setSaveSuccess('');
    const res = updateHoldingByAmount(rows, symbol, rawValue, totalBudget);
    setRows(res.holdings);
    if (res.exceedsBudget) {
      setBudgetWarning(
        `${symbol} cannot exceed the remaining budget. Capped at ${formatCurrency(
          res.maxForAsset
        )} (exceeded by ${formatCurrency(res.excessAmount)}).`
      );
    } else {
      setBudgetWarning('');
    }
  };

  const handleWeightChange = (symbol, rawPct) => {
    setValidationError('');
    setSaveSuccess('');
    const res = updateHoldingByTargetPct(rows, symbol, rawPct, totalBudget);
    setRows(res.holdings);
    if (res.exceedsBudget) {
      setBudgetWarning(
        `${symbol} target allocation cannot exceed ${res.maxPctForAsset.toFixed(
          1
        )}% (${formatCurrency(res.maxForAsset)}) without exceeding 100% of your portfolio budget.`
      );
    } else {
      setBudgetWarning('');
    }
  };

  const handleEqualWeight = () => {
    if (!rows.length || totalBudget <= 0) return;
    setRows((prev) => equalizeHoldingsToBudget(prev, totalBudget));
    setBudgetWarning('');
    setValidationError('');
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
    if (totalBudget <= 0) {
      setValidationError('Total portfolio budget must be greater than $0.');
      return;
    }
    if (rows.length === 0) {
      setValidationError('Add at least one historical asset to save the portfolio.');
      return;
    }
    if (budgetSummary.isOverBudget) {
      setValidationError(
        'Total allocated amount exceeds your portfolio budget. Adjust holdings or increase the budget before saving.'
      );
      return;
    }
    const fundedRows = enrichedRows.filter((r) => r.amount > 0);
    if (fundedRows.length === 0) {
      setValidationError('Allocate a positive amount to at least one asset before saving.');
      return;
    }

    const targetPcts = normalizePercentagesLargestRemainder(
      fundedRows.map((r) => r.amount),
      1
    );

    setSaving(true);
    try {
      const saved = await savePortfolio({
        id: editingId,
        name: name.trim(),
        description: description.trim(),
        isSample: false,
        holdings: fundedRows.map((r, idx) => ({
          symbol: r.symbol,
          amount: Number(r.amount.toFixed(2)),
          targetPct: targetPcts[idx],
        })),
      });

      const savedTotal = Number(
        saved.holdings.reduce((s, h) => s + Number(h.amount || 0), 0).toFixed(2)
      );
      setEditingId(saved.id);
      setRows(saved.holdings.map((h) => ({ symbol: h.symbol, amount: Number(h.amount) })));
      if (savedTotal > 0) setTotalBudget(savedTotal);
      setBudgetWarning('');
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

  const progressColor = budgetSummary.isOverBudget
    ? 'var(--color-negative)'
    : budgetSummary.isComplete
    ? 'var(--color-positive)'
    : 'var(--accent-primary)';

  return (
    <form onSubmit={handleSave}>
      <div className="page-header">
        <div className="page-header-meta">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page-title">Portfolio Builder</h1>
            <SampleDataBadge />
          </div>
          <p className="page-subtitle">
            Set your portfolio budget and allocate by dollar amount or target percentage (2015–2017 dataset)
          </p>
        </div>

        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() =>
              openCalculator('financial', {
                name: name || 'Draft Portfolio',
                totalBudget,
                allocatedAmount: budgetSummary.allocatedAmount,
                remainingBudget: budgetSummary.remainingBudget,
                holdingsCount: rows.length,
              })
            }
          >
            <Calculator size={15} />
            Calculator
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleEqualWeight}
            disabled={rows.length < 2 || totalBudget <= 0}
          >
            Equal Weight (100%)
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={saving || budgetSummary.isOverBudget}
          >
            <Save size={15} />
            {saving ? 'Saving...' : 'Save Portfolio'}
          </button>
        </div>
      </div>

      <MarketDataErrorBanner />

      {/* Persistent Portfolio Budget Summary */}
      <section className="glass-icy card-pad" style={{ marginBottom: 20 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: 16,
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <label
              htmlFor="pf-total-budget"
              style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)' }}
            >
              Total Portfolio Budget ($)
            </label>
            <input
              id="pf-total-budget"
              type="number"
              min="100"
              step="1000"
              className="input num"
              style={{ fontWeight: 600, fontSize: 14 }}
              value={totalBudget}
              onChange={(e) => handleBudgetChange(e.target.value)}
            />
          </div>

          <div>
            <div className="text-muted" style={{ fontSize: 11.5 }}>
              Allocated Amount
            </div>
            <div className="num" style={{ fontSize: 18, fontWeight: 600 }}>
              {formatCurrency(budgetSummary.allocatedAmount)}
            </div>
            <div className="text-secondary num" style={{ fontSize: 11.5 }}>
              {budgetSummary.allocatedPct.toFixed(1)}% of budget used
            </div>
          </div>

          <div>
            <div className="text-muted" style={{ fontSize: 11.5 }}>
              Remaining Unallocated
            </div>
            <div
              className={`num ${
                budgetSummary.isOverBudget
                  ? 'text-negative'
                  : budgetSummary.isComplete
                  ? 'text-positive'
                  : ''
              }`}
              style={{ fontSize: 18, fontWeight: 600 }}
            >
              {formatCurrency(budgetSummary.remainingBudget)}
            </div>
            <div className="text-secondary num" style={{ fontSize: 11.5 }}>
              {budgetSummary.availablePct.toFixed(1)}% available to allocate
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5 }}>
              <span className="text-secondary">Budget Progress</span>
              <span className="num" style={{ fontWeight: 600 }}>
                {budgetSummary.allocatedPct.toFixed(1)}% / 100%
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={Math.min(100, Math.round(budgetSummary.allocatedPct))}
              aria-valuemin={0}
              aria-valuemax={100}
              style={{
                height: 8,
                borderRadius: 'var(--radius-full)',
                backgroundColor: 'var(--glass-input-bg)',
                border: '1px solid var(--crystal-border)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${Math.min(100, Math.max(0, budgetSummary.allocatedPct))}%`,
                  height: '100%',
                  backgroundColor: progressColor,
                  borderRadius: 'var(--radius-full)',
                  transition: 'width var(--transition-fast)',
                }}
              />
            </div>
            <div className="text-muted" style={{ fontSize: 11 }}>
              {budgetSummary.isComplete
                ? '100% of portfolio budget allocated.'
                : budgetSummary.isOverBudget
                ? 'Over budget — reduce an asset or raise budget.'
                : 'Unused budget may remain unallocated.'}
            </div>
          </div>
        </div>
      </section>

      {budgetWarning && (
        <div
          className="surface-card"
          role="alert"
          style={{
            padding: '10px 14px',
            marginBottom: 14,
            borderColor: 'var(--color-warning)',
            backgroundColor: 'var(--color-warning-muted)',
            color: 'var(--color-warning)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 13,
          }}
        >
          <AlertTriangle size={15} style={{ flexShrink: 0 }} />
          <span>{budgetWarning}</span>
        </div>
      )}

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
          <AlertCircle size={15} style={{ flexShrink: 0 }} />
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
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

          <div className="surface-card-dense card-pad">
            <div className="card-header">
              <div>
                <h2 className="card-title">Asset Allocations ({rows.length})</h2>
                <p className="card-subtitle">
                  {editMode === 'amount'
                    ? 'Enter dollar amounts — percentages update automatically from your budget'
                    : 'Enter target percentages — dollar amounts update automatically from your budget'}
                </p>
              </div>

              <div className="segmented-control" role="group" aria-label="Allocation editing mode">
                <button
                  type="button"
                  className={`segmented-btn ${editMode === 'amount' ? 'active' : ''}`}
                  onClick={() => setEditMode('amount')}
                >
                  Investment Amount ($)
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${editMode === 'percent' ? 'active' : ''}`}
                  onClick={() => setEditMode('percent')}
                >
                  Target Allocation (%)
                </button>
              </div>
            </div>

            {rows.length === 0 ? (
              <div
                style={{
                  padding: '36px 16px',
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                  border: '1px dashed var(--crystal-border)',
                  borderRadius: 'var(--radius-sm)',
                }}
              >
                No assets in this portfolio yet. Add instruments from the panel on the right.
              </div>
            ) : (
              <div className="table-scroll">
                <table className="qf-table">
                  <thead>
                    <tr>
                      <th>Asset</th>
                      <th className="text-right">Hist. Close (2017-11-10)</th>
                      <th className="text-right">Investment ($)</th>
                      <th className="text-right">Allocation (%)</th>
                      <th className="text-right">Max Available</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {enrichedRows.map((row) => (
                      <tr key={row.symbol}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span
                              className="mono"
                              style={{ fontWeight: 600, color: 'var(--accent-primary)' }}
                            >
                              {row.symbol}
                            </span>
                            <div>
                              <div style={{ fontSize: 12.5 }}>{row.name}</div>
                              <div className="text-muted" style={{ fontSize: 11 }}>
                                {row.assetClass}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="text-right num">
                          {row.historicalClose > 0 ? formatCurrency(row.historicalClose) : '—'}
                        </td>
                        <td className="text-right">
                          {editMode === 'amount' ? (
                            <input
                              type="number"
                              min="0"
                              max={row.maxAllowedAmount}
                              step="500"
                              className="input num"
                              style={{ width: 122, textAlign: 'right', height: 30 }}
                              value={row.amount}
                              onChange={(e) => handleAmountChange(row.symbol, e.target.value)}
                              aria-label={`${row.symbol} investment amount`}
                            />
                          ) : (
                            <span className="num" style={{ fontWeight: 500 }}>
                              {formatCurrency(row.amount)}
                            </span>
                          )}
                        </td>
                        <td className="text-right">
                          {editMode === 'percent' ? (
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.5"
                              className="input num"
                              style={{ width: 84, textAlign: 'right', height: 30 }}
                              value={row.allocationPct}
                              onChange={(e) => handleWeightChange(row.symbol, e.target.value)}
                              aria-label={`${row.symbol} target allocation percentage`}
                            />
                          ) : (
                            <span className="num" style={{ fontWeight: 600 }}>
                              {row.allocationPct.toFixed(1)}%
                            </span>
                          )}
                        </td>
                        <td className="text-right num text-muted" style={{ fontSize: 11.5 }}>
                          {row.maxAdditional > 0
                            ? `+${formatCurrency(row.maxAdditional)}`
                            : 'Budget full'}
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="surface-card card-pad">
            <div className="card-header" style={{ marginBottom: 10 }}>
              <div>
                <h2 className="card-title">Add Historical Assets</h2>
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
                    className="surface-card-secondary"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '8px 10px',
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
                <h2 className="card-title">Live Budget Allocation</h2>
                <p className="card-subtitle">Share of total portfolio budget</p>
              </div>
            </div>
            {donutHoldings.length > 0 ? (
              <AllocationDonutChart holdings={donutHoldings} height={185} />
            ) : (
              <div className="text-muted" style={{ fontSize: 12.5, padding: '16px 0' }}>
                Add and fund assets to view allocation breakdown.
              </div>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
