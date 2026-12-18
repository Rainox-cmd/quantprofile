import { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { RotateCcw, CheckCircle2, AlertTriangle, Info, Calculator } from 'lucide-react';
import { useEnsureMarketData, usePortfolios } from '../../context/PortfolioContext';
import { useCalculator } from '../../context/CalculatorContext';
import {
  DATE_RANGES,
  formatCurrency,
  getEnrichedHoldings,
  getPortfolioTotalValue,
} from '../../data/mockData';
import {
  computeRebalancingPlan,
  computeSimulatedHoldingValues,
  normalizePercentagesLargestRemainder,
} from '../../calculations/portfolio';
import { PortfolioSelector, SampleDataBadge } from '../../components/Common/PortfolioSelector';
import { EmptyPortfolioState, PortfolioLoadingState } from '../../components/Common/EmptyPortfolioState';
import { MarketDataErrorBanner, PortfolioErrorBanner } from '../../components/Common/MarketDataStatus';
import ChartTooltip from '../../components/Charts/ChartTooltip';

export default function Rebalancing() {
  useEnsureMarketData();
  const { activePortfolio, portfoliosLoading, savePortfolio, logActivity, marketData } = usePortfolios();
  const { openCalculator } = useCalculator();
  const [rangeId, setRangeId] = useState('1Y');
  const selectedRange = DATE_RANGES.find((r) => r.id === rangeId) || DATE_RANGES[2];

  const holdings = useMemo(
    () => getEnrichedHoldings(activePortfolio, marketData.recordsMap),
    [activePortfolio, marketData.recordsMap]
  );
  const initialTotal = useMemo(() => getPortfolioTotalValue(activePortfolio), [activePortfolio]);

  const { valuesMap, totalCurrentValue } = useMemo(
    () => computeSimulatedHoldingValues(holdings, marketData.recordsMap, selectedRange.months),
    [holdings, marketData.recordsMap, selectedRange.months]
  );

  const [targets, setTargets] = useState({});
  const [appliedMsg, setAppliedMsg] = useState(null);
  const [saving, setSaving] = useState(false);

  const holdingsSignature = holdings
    .map((h) => `${h.symbol}:${h.targetPct ?? h.weightPct.toFixed(1)}`)
    .join('|');

  useEffect(() => {
    const initial = {};
    holdings.forEach((h) => {
      initial[h.symbol] = Number((h.targetPct ?? h.weightPct).toFixed(1));
    });
    setTargets(initial);
  }, [activePortfolio?.id, activePortfolio?.updatedAt, holdingsSignature]);

  useEffect(() => {
    setAppliedMsg(null);
  }, [activePortfolio?.id]);

  const effectiveTotal = totalCurrentValue > 0 ? totalCurrentValue : initialTotal;

  const { rows, targetSum, isBalanced, hasDrift } = useMemo(
    () => computeRebalancingPlan(holdings, targets, effectiveTotal, valuesMap),
    [holdings, targets, effectiveTotal, valuesMap]
  );

  const handleTargetChange = (symbol, val) => {
    setAppliedMsg(null);
    const num = Math.max(0, Math.min(100, Number(val) || 0));
    setTargets((prev) => ({ ...prev, [symbol]: num }));
  };

  const handleNormalize = () => {
    if (targetSum <= 0) return;
    const entries = Object.entries(targets);
    const normalized = normalizePercentagesLargestRemainder(
      entries.map(([, v]) => v),
      1
    );
    const next = {};
    entries.forEach(([sym], idx) => {
      next[sym] = normalized[idx];
    });
    setTargets(next);
    setAppliedMsg(null);
  };

  const handleResetToActual = () => {
    const next = {};
    rows.forEach((r) => {
      next[r.symbol] = Number(r.currentPct.toFixed(1));
    });
    setTargets(next);
    setAppliedMsg(null);
  };

  const handleSimulateApply = async () => {
    if (!activePortfolio || !isBalanced || saving) return;
    const updatedHoldings = rows.map((r) => ({
      symbol: r.symbol,
      amount: Number(Number(r.targetAmount).toFixed(2)),
      targetPct: r.targetPct,
    }));
    setSaving(true);
    try {
      await savePortfolio({
        ...activePortfolio,
        holdings: updatedHoldings,
      });
      setAppliedMsg({
        type: 'success',
        text: 'Simulated rebalance saved to your Cloud Firestore portfolio (no real trades executed).',
      });
    } catch (err) {
      setAppliedMsg({
        type: 'error',
        text: err?.message || 'Unable to save simulated rebalance.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (portfoliosLoading) {
    return <PortfolioLoadingState />;
  }

  if (!activePortfolio) {
    return <EmptyPortfolioState />;
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-header-meta">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 className="page-title">Portfolio Rebalancing</h1>
            <SampleDataBadge />
          </div>
          <p className="page-subtitle">
            Compare actual simulated weights against your target allocation — simulation only, no real trading
          </p>
        </div>

        <div className="page-actions">
          <PortfolioSelector label="Portfolio" />
          <div className="segmented-control" role="group" aria-label="Drift simulation window">
            {DATE_RANGES.map((range) => (
              <button
                key={range.id}
                type="button"
                className={`segmented-btn ${rangeId === range.id ? 'active' : ''}`}
                onClick={() => setRangeId(range.id)}
              >
                {range.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() =>
              openCalculator('financial', {
                name: activePortfolio.name,
                totalBudget: effectiveTotal,
                allocatedAmount: effectiveTotal,
                remainingBudget: 0,
                holdingsCount: holdings.length,
              })
            }
          >
            <Calculator size={14} />
            Calculator
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleResetToActual}>
            <RotateCcw size={14} />
            Match Actual
          </button>
        </div>
      </div>

      <PortfolioErrorBanner />
      <MarketDataErrorBanner />

      {/* Beginner-Friendly Rebalancing Guide */}
      <section className="glass-clear card-pad" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <Info size={16} color="var(--accent-primary)" style={{ flexShrink: 0, marginTop: 2 }} />
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: 12,
              width: '100%',
              fontSize: 12.5,
            }}
          >
            <div>
              <strong>Target Allocation:</strong>{' '}
              <span className="text-secondary">Your intended percentage per asset.</span>
            </div>
            <div>
              <strong>Actual Allocation:</strong>{' '}
              <span className="text-secondary">
                Current share after {selectedRange.label} simulated price moves.
              </span>
            </div>
            <div>
              <strong>Allocation Drift:</strong>{' '}
              <span className="text-secondary">Actual % minus Target % (over/underweight).</span>
            </div>
            <div>
              <strong>Simulated Adjustment:</strong>{' '}
              <span className="text-secondary">
                Hypothetical addition or reduction to restore target weights.
              </span>
            </div>
          </div>
        </div>
      </section>

      {!isBalanced && (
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
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            fontSize: 13,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={15} />
            Target allocations currently sum to{' '}
            <strong className="num">{targetSum.toFixed(1)}%</strong> (must equal 100.0%).
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleNormalize}>
            Normalize to 100%
          </button>
        </div>
      )}

      {appliedMsg && (
        <div
          className="surface-card"
          role={appliedMsg.type === 'error' ? 'alert' : 'status'}
          style={{
            padding: '10px 14px',
            marginBottom: 14,
            borderColor:
              appliedMsg.type === 'error' ? 'var(--color-negative)' : 'var(--color-positive)',
            backgroundColor:
              appliedMsg.type === 'error'
                ? 'var(--color-negative-muted)'
                : 'var(--color-positive-muted)',
            color:
              appliedMsg.type === 'error' ? 'var(--color-negative)' : 'var(--color-positive)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 13,
          }}
        >
          {appliedMsg.type === 'error' ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
          <span>{appliedMsg.text}</span>
        </div>
      )}

      <div className="grid-asymmetric-main">
        {/* Rebalance Table */}
        <div className="surface-card-dense card-pad">
          <div className="card-header">
            <div>
              <h2 className="card-title">Rebalancing Plan ({selectedRange.label} Simulated Drift)</h2>
              <p className="card-subtitle">
                Initial Capital: <strong className="num">{formatCurrency(initialTotal)}</strong> ·
                Current Simulated Value:{' '}
                <strong className="num">{formatCurrency(effectiveTotal)}</strong>
                {!hasDrift && isBalanced ? ' · Portfolio is currently on target' : ''}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!isBalanced || saving}
              onClick={handleSimulateApply}
            >
              {saving ? 'Saving...' : 'Apply Simulated Rebalance'}
            </button>
          </div>

          <div className="desktop-table-wrap table-scroll">
            <table className="qf-table">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th className="text-right">Current Value</th>
                  <th className="text-right">Actual %</th>
                  <th className="text-right">Target %</th>
                  <th className="text-right">Drift</th>
                  <th className="text-right">Adjustment ($)</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.symbol}>
                    <td>
                      <span
                        className="mono"
                        style={{ fontWeight: 600, color: 'var(--accent-primary)', marginRight: 8 }}
                      >
                        {r.symbol}
                      </span>
                      <span className="text-secondary" style={{ fontSize: 12 }}>
                        {r.name}
                      </span>
                    </td>
                    <td className="text-right num">{formatCurrency(r.currentValue)}</td>
                    <td className="text-right num">{r.currentPct.toFixed(1)}%</td>
                    <td className="text-right">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="any"
                        className="input num"
                        style={{ width: 78, height: 28, textAlign: 'right' }}
                        value={targets[r.symbol] ?? r.currentPct}
                        onChange={(e) => handleTargetChange(r.symbol, e.target.value)}
                        aria-label={`${r.symbol} target weight`}
                      />
                    </td>
                    <td
                      className={`text-right num ${
                        r.diffPct > 0.15
                          ? 'text-warning'
                          : r.diffPct < -0.15
                          ? 'text-secondary'
                          : 'text-muted'
                      }`}
                    >
                      {r.diffPct > 0 ? '+' : ''}
                      {r.diffPct.toFixed(1)}%
                    </td>
                    <td
                      className={`text-right num ${
                        r.adjustmentAmount > 25
                          ? 'text-positive'
                          : r.adjustmentAmount < -25
                          ? 'text-negative'
                          : 'text-muted'
                      }`}
                      style={{ fontWeight: 500 }}
                      title={r.directionText}
                    >
                      {r.adjustmentAmount > 0 ? '+' : ''}
                      {formatCurrency(r.adjustmentAmount)}
                    </td>
                    <td className="text-right">
                      <span
                        className={`badge ${
                          r.action.startsWith('Add')
                            ? 'badge-positive'
                            : r.action.startsWith('Reduce')
                            ? 'badge-negative'
                            : 'badge-neutral'
                        }`}
                      >
                        {r.action}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mobile-cards-list">
            {rows.map((r) => (
              <div
                key={r.symbol}
                className="surface-card-secondary"
                style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <span className="mono" style={{ fontWeight: 700, color: 'var(--accent-primary)', marginRight: 8 }}>
                      {r.symbol}
                    </span>
                    <span className="text-secondary" style={{ fontSize: 12 }}>{r.name}</span>
                  </div>
                  <span
                    className={`badge ${
                      r.action.startsWith('Add')
                        ? 'badge-positive'
                        : r.action.startsWith('Reduce')
                        ? 'badge-negative'
                        : 'badge-neutral'
                    }`}
                  >
                    {r.action}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, alignItems: 'end' }}>
                  <div>
                    <div className="text-muted" style={{ fontSize: 11 }}>Actual ({formatCurrency(r.currentValue)})</div>
                    <div className="num" style={{ fontWeight: 600, fontSize: 14, padding: '6px 0' }}>
                      {r.currentPct.toFixed(1)}%
                    </div>
                  </div>
                  <div>
                    <label className="text-muted" style={{ fontSize: 11, display: 'block', marginBottom: 4 }}>
                      Target (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      className="input num"
                      style={{ width: '100%', textAlign: 'right' }}
                      value={targets[r.symbol] ?? r.currentPct}
                      onChange={(e) => handleTargetChange(r.symbol, e.target.value)}
                      aria-label={`${r.symbol} mobile target weight`}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }} className="num">
                  <span className="text-secondary">
                    Drift: {r.diffPct > 0 ? '+' : ''}{r.diffPct.toFixed(1)}%
                  </span>
                  <span className={r.adjustmentAmount > 25 ? 'text-positive' : r.adjustmentAmount < -25 ? 'text-negative' : 'text-muted'}>
                    {r.adjustmentAmount > 0 ? '+' : ''}{formatCurrency(r.adjustmentAmount)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Before & After Allocation Chart */}
        <div className="surface-card card-pad">
          <div className="card-header">
            <div>
              <h2 className="card-title">Before vs. After Allocation</h2>
              <p className="card-subtitle">Actual (drifted) vs. Target weights (%)</p>
            </div>
          </div>

          <div style={{ width: '100%', height: 290 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 4" vertical={false} />
                <XAxis
                  dataKey="symbol"
                  tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                  axisLine={{ stroke: 'var(--crystal-border)' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip content={<ChartTooltip suffix="%" />} cursor={false} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="currentPct"
                  name="Actual (Before) %"
                  fill="var(--chart-2)"
                  radius={[3, 3, 0, 0]}
                  activeBar={false}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="targetPct"
                  name="Target (After) %"
                  fill="var(--chart-1)"
                  radius={[3, 3, 0, 0]}
                  activeBar={false}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
