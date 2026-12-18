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
  addHoldingToDraft,
  buildSaveablePortfolioPayload,
  computePortfolioBudgetSummary,
  computePortfolioTotalValue,
  equalizeHoldingsToBudget,
  removeHoldingFromDraft,
  round2,
  updateHoldingByAmount,
  updateHoldingByTargetPct,
  validatePortfolioDraft,
} from '../../calculations/portfolio';
import { SampleDataBadge } from '../../components/Common/PortfolioSelector';
import { PortfolioLoadingState } from '../../components/Common/EmptyPortfolioState';
import { MarketDataErrorBanner, PortfolioErrorBanner } from '../../components/Common/MarketDataStatus';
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
  const [totalBudget, setTotalBudget] = useState(() => {
    const sum = computePortfolioTotalValue(initialRows);
    return sum > 0 ? sum : 100000;
  });
  const [editMode, setEditMode] = useState('amount'); // 'amount' | 'percent'

  const [assetQuery, setAssetQuery] = useState('');
  const [customSymbol, setCustomSymbol] = useState('');
  const [customAmount, setCustomAmount] = useState('');
  const [customError, setCustomError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');
  const [validationError, setValidationError] = useState('');
  const [capNotice, setCapNotice] = useState('');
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
      setCapNotice('');
      setCustomError('');
      setValidationError('');
      setSaveSuccess('');
    } else if (sourcePortfolio && Array.isArray(sourcePortfolio.holdings)) {
      const nextRows = sourcePortfolio.holdings.map((h) => ({
        symbol: h.symbol,
        amount: round2(h.amount),
      }));
      const sum = computePortfolioTotalValue(nextRows);
      setEditingId(sourcePortfolio.id);
      setName(sourcePortfolio.name);
      setDescription(sourcePortfolio.description || '');
      setRows(nextRows);
      setTotalBudget(sum > 0 ? sum : 100000);
      setCapNotice('');
      setCustomError('');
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
      const res = addHoldingToDraft(prev, asset.symbol, 0);
      return res.holdings;
    });
  }, [paramAsset, isNewMode, sourcePortfolio?.id]);

  const draftValidation = useMemo(
    () => validatePortfolioDraft({ name, holdings: rows, totalBudget }),
    [name, rows, totalBudget]
  );
  const budgetSummary = draftValidation.budgetSummary;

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
    setCapNotice('');
    const parsed = Number(rawVal);
    const nextBudget = rawVal === '' ? 0 : Number.isFinite(parsed) ? Math.max(0, round2(parsed)) : 0;
    setTotalBudget(nextBudget);
  };

  const handleAddAsset = (symbol) => {
    setValidationError('');
    setSaveSuccess('');
    setCapNotice('');
    setCustomError('');
    setRows((prev) => {
      const res = addHoldingToDraft(prev, symbol, 0);
      return res.holdings;
    });
  };

  const handleAddCustomAsset = () => {
    setValidationError('');
    setSaveSuccess('');
    setCapNotice('');
    setCustomError('');
    const check = addHoldingToDraft(rows, customSymbol, customAmount === '' ? 0 : customAmount);
    if (!check.added) {
      setCustomError(check.error);
      return;
    }
    setRows((prev) => addHoldingToDraft(prev, check.symbol, check.amount).holdings);
    setCustomSymbol('');
    setCustomAmount('');
  };

  const handleRemoveAsset = (symbol) => {
    setValidationError('');
    setSaveSuccess('');
    setCapNotice('');
    setCustomError('');
    setRows((prev) => removeHoldingFromDraft(prev, symbol));
  };

  const handleAmountChange = (symbol, rawValue) => {
    setValidationError('');
    setSaveSuccess('');
    const check = updateHoldingByAmount(rows, symbol, rawValue, totalBudget);
    setCapNotice(
      check.exceedsBudget
        ? `${symbol} cannot exceed remaining budget (${formatCurrency(check.maxForAsset)} max; exceeded by ${formatCurrency(check.excessAmount)}).`
        : ''
    );
    setRows((prev) => updateHoldingByAmount(prev, symbol, rawValue, totalBudget).holdings);
  };

  const handleWeightChange = (symbol, rawPct) => {
    setValidationError('');
    setSaveSuccess('');
    const check = updateHoldingByTargetPct(rows, symbol, rawPct, totalBudget);
    setCapNotice(
      check.exceedsBudget
        ? `${symbol} target allocation cannot exceed ${check.maxPctForAsset.toFixed(1)}% (${formatCurrency(check.maxForAsset)}) without exceeding 100% of your portfolio budget.`
        : ''
    );
    setRows((prev) => updateHoldingByTargetPct(prev, symbol, rawPct, totalBudget).holdings);
  };

  const handleEqualWeight = () => {
    const budget = Math.max(0, round2(totalBudget));
    if (budget <= 0) return;
    setRows((prev) => (prev.length > 0 ? equalizeHoldingsToBudget(prev, budget) : prev));
    setCapNotice('');
    setCustomError('');
    setValidationError('');
    setSaveSuccess('');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaveSuccess('');
    setValidationError('');
    setCapNotice('');

    if (!draftValidation.canSave) {
      setValidationError(draftValidation.errors[0]);
      return;
    }

    const payload = buildSaveablePortfolioPayload({
      id: editingId,
      name,
      description,
      holdings: rows,
    });

    setSaving(true);
    try {
      const saved = await savePortfolio(payload);
      setEditingId(saved.id);
      setRows(saved.holdings.map((h) => ({ symbol: h.symbol, amount: round2(h.amount) })));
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
    <form onSubmit={handleSave} noValidate>
      <div className="page-header">
        <div className="page-header-meta">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page-title">Portfolio Builder</h1>
            <SampleDataBadge />
          </div>
          <p className="page-subtitle">
            Set your portfolio budget and allocate by dollar amount or target percentage (2005–2017 dataset)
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
            disabled={rows.length < 1 || totalBudget <= 0}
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

      <PortfolioErrorBanner />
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
              min="0"
              step="any"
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
              {budgetSummary.allocatedPct.toFixed(2)}% of budget used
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
              {budgetSummary.availablePct.toFixed(2)}% available to allocate
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5 }}>
              <span className="text-secondary">Budget Progress</span>
              <span className="num" style={{ fontWeight: 600 }}>
                {budgetSummary.allocatedPct.toFixed(2)}% / 100.00%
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

      {(budgetSummary.isOverBudget || capNotice) && (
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
          <span>
            {budgetSummary.isOverBudget
              ? `Total allocated amount (${formatCurrency(
                  budgetSummary.allocatedAmount
                )}) exceeds your portfolio budget (${formatCurrency(
                  budgetSummary.totalBudget
                )}). Reduce holding amounts, click Equal Weight (100%), or increase the budget.`
              : capNotice}
          </span>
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
              <>
                <div className="desktop-table-wrap table-scroll">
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
                                step="any"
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
                                step="any"
                                className="input num"
                                style={{ width: 84, textAlign: 'right', height: 30 }}
                                value={row.allocationPct}
                                onChange={(e) => handleWeightChange(row.symbol, e.target.value)}
                                aria-label={`${row.symbol} target allocation percentage`}
                              />
                            ) : (
                              <span className="num" style={{ fontWeight: 600 }}>
                                {row.allocationPct.toFixed(2)}%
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

                {/* Touch-friendly mobile holding cards */}
                <div className="mobile-cards-list">
                  {enrichedRows.map((row) => (
                    <div
                      key={row.symbol}
                      className="surface-card-secondary"
                      style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span className="mono" style={{ fontWeight: 700, fontSize: 14, color: 'var(--accent-primary)' }}>
                              {row.symbol}
                            </span>
                            <span className="text-muted" style={{ fontSize: 11 }}>
                              {row.historicalClose > 0 ? formatCurrency(row.historicalClose) : 'Custom'}
                            </span>
                          </div>
                          <div className="text-secondary" style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {row.name}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-sm"
                          onClick={() => handleRemoveAsset(row.symbol)}
                          aria-label={`Remove ${row.symbol}`}
                          style={{ minWidth: 40, minHeight: 40 }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, alignItems: 'end' }}>
                        <div>
                          <div className="text-muted" style={{ fontSize: 11, marginBottom: 4 }}>
                            Investment ($)
                          </div>
                          {editMode === 'amount' ? (
                            <input
                              type="number"
                              min="0"
                              max={row.maxAllowedAmount}
                              step="any"
                              className="input num"
                              style={{ width: '100%', textAlign: 'right' }}
                              value={row.amount}
                              onChange={(e) => handleAmountChange(row.symbol, e.target.value)}
                              aria-label={`${row.symbol} mobile investment amount`}
                            />
                          ) : (
                            <div className="num" style={{ fontWeight: 600, fontSize: 14, padding: '8px 0' }}>
                              {formatCurrency(row.amount)}
                            </div>
                          )}
                        </div>

                        <div>
                          <div className="text-muted" style={{ fontSize: 11, marginBottom: 4 }}>
                            Allocation (%)
                          </div>
                          {editMode === 'percent' ? (
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="any"
                              className="input num"
                              style={{ width: '100%', textAlign: 'right' }}
                              value={row.allocationPct}
                              onChange={(e) => handleWeightChange(row.symbol, e.target.value)}
                              aria-label={`${row.symbol} mobile allocation percentage`}
                            />
                          ) : (
                            <div className="num" style={{ fontWeight: 600, fontSize: 14, padding: '8px 0' }}>
                              {row.allocationPct.toFixed(2)}%
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="text-muted num" style={{ fontSize: 11 }}>
                        {row.maxAdditional > 0 ? `Available headroom: +${formatCurrency(row.maxAdditional)}` : 'Budget full'}
                      </div>
                    </div>
                  ))}
                </div>
              </>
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
              className="surface-card-secondary"
              style={{
                padding: '10px',
                marginBottom: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                Add Custom Stock
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  className="input mono"
                  style={{ flex: '1 1 95px', textTransform: 'uppercase' }}
                  placeholder="Ticker (e.g. TSLA)"
                  value={customSymbol}
                  onChange={(e) => {
                    setCustomSymbol(e.target.value.toUpperCase());
                    setCustomError('');
                  }}
                  aria-label="Custom stock symbol"
                />
                <input
                  type="number"
                  min="0"
                  step="any"
                  className="input num"
                  style={{ flex: '1 1 95px' }}
                  placeholder="Amount (0)"
                  value={customAmount}
                  onChange={(e) => {
                    setCustomAmount(e.target.value);
                    setCustomError('');
                  }}
                  aria-label="Custom stock initial investment amount"
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleAddCustomAsset}
                >
                  <Plus size={13} /> Add
                </button>
              </div>
              {customError && (
                <div role="alert" style={{ fontSize: 11.5, color: 'var(--color-negative)' }}>
                  {customError}
                </div>
              )}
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
