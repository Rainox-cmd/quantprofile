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
import { RotateCcw, CheckCircle2, AlertTriangle } from 'lucide-react';
import { usePortfolios } from '../../context/PortfolioContext';
import {
  formatCurrency,
  getEnrichedHoldings,
  getPortfolioTotalValue,
} from '../../data/mockData';
import { computeRebalancingPlan } from '../../calculations/portfolio';
import { PortfolioSelector, SampleDataBadge } from '../../components/Common/PortfolioSelector';
import { EmptyPortfolioState, PortfolioLoadingState } from '../../components/Common/EmptyPortfolioState';
import { MarketDataErrorBanner } from '../../components/Common/MarketDataStatus';
import ChartTooltip from '../../components/Charts/ChartTooltip';

export default function Rebalancing() {
  const { activePortfolio, portfoliosLoading, savePortfolio, logActivity, marketData } = usePortfolios();
  const holdings = useMemo(
    () => getEnrichedHoldings(activePortfolio, marketData.recordsMap),
    [activePortfolio, marketData.recordsMap]
  );
  const totalValue = useMemo(() => getPortfolioTotalValue(activePortfolio), [activePortfolio]);

  const [targets, setTargets] = useState({});
  const [appliedMsg, setAppliedMsg] = useState('');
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
    setAppliedMsg('');
  }, [activePortfolio?.id, activePortfolio?.updatedAt, holdingsSignature]);

  const { rows, targetSum, isBalanced } = useMemo(
    () => computeRebalancingPlan(holdings, targets, totalValue),
    [holdings, targets, totalValue]
  );

  const handleTargetChange = (symbol, val) => {
    setAppliedMsg('');
    const num = Math.max(0, Math.min(100, Number(val) || 0));
    setTargets((prev) => ({ ...prev, [symbol]: num }));
  };

  const handleNormalize = () => {
    if (targetSum <= 0) return;
    const next = {};
    Object.entries(targets).forEach(([sym, val]) => {
      next[sym] = Number(((val / targetSum) * 100).toFixed(1));
    });
    setTargets(next);
    setAppliedMsg('');
  };

  const handleResetToCurrent = () => {
    const next = {};
    holdings.forEach((h) => {
      next[h.symbol] = Number(h.weightPct.toFixed(1));
    });
    setTargets(next);
    setAppliedMsg('');
  };

  const handleSimulateApply = async () => {
    if (!activePortfolio || !isBalanced || saving) return;
    const updatedHoldings = rows.map((r) => ({
      symbol: r.symbol,
      amount: Math.round(r.targetAmount),
      targetPct: r.targetPct,
    }));
    setSaving(true);
    try {
      await savePortfolio({
        ...activePortfolio,
        holdings: updatedHoldings,
      });
      logActivity(
        'Simulated Rebalance Applied',
        'Updated hypothetical weights in Firestore',
        activePortfolio.name
      );
      setAppliedMsg('Simulated rebalance saved to your Cloud Firestore portfolio.');
    } catch (err) {
      setAppliedMsg(err?.message || 'Unable to save simulated rebalance.');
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
            Simulated weight adjustments only — no real trading or order execution
          </p>
        </div>

        <div className="page-actions">
          <PortfolioSelector label="Portfolio" />
          <button type="button" className="btn btn-secondary" onClick={handleResetToCurrent}>
            <RotateCcw size={14} />
            Reset to Current
          </button>
        </div>
      </div>

      <MarketDataErrorBanner />

      {!isBalanced && (
        <div
          className="surface-card"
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
          role="status"
          style={{
            padding: '10px 14px',
            marginBottom: 14,
            borderColor: 'var(--color-positive)',
            backgroundColor: 'var(--color-positive-muted)',
            color: 'var(--color-positive)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 13,
          }}
        >
          <CheckCircle2 size={15} />
          <span>{appliedMsg}</span>
        </div>
      )}

      <div className="grid-asymmetric-main">
        {/* Rebalance Table */}
        <div className="surface-card-dense card-pad">
          <div className="card-header">
            <div>
              <h2 className="card-title">Target Weight & Adjustment Calculator</h2>
              <p className="card-subtitle">
                Total Portfolio Value: <strong className="num">{formatCurrency(totalValue)}</strong>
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

          <div className="table-scroll">
            <table className="qf-table">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th className="text-right">Current %</th>
                  <th className="text-right">Target %</th>
                  <th className="text-right">Drift</th>
                  <th className="text-right">Sim. Adjustment ($)</th>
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
                    <td className="text-right num">{r.currentPct.toFixed(1)}%</td>
                    <td className="text-right">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        className="input num"
                        style={{ width: 78, height: 28, textAlign: 'right' }}
                        value={targets[r.symbol] ?? r.currentPct}
                        onChange={(e) => handleTargetChange(r.symbol, e.target.value)}
                        aria-label={`${r.symbol} target weight`}
                      />
                    </td>
                    <td
                      className={`text-right num ${
                        r.diffPct > 0.1
                          ? 'text-positive'
                          : r.diffPct < -0.1
                          ? 'text-negative'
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
                    >
                      {r.adjustmentAmount > 0 ? '+' : ''}
                      {formatCurrency(r.adjustmentAmount)}
                    </td>
                    <td className="text-right">
                      <span
                        className={`badge ${
                          r.action.startsWith('Buy')
                            ? 'badge-positive'
                            : r.action.startsWith('Sell')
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
        </div>

        {/* Visual Comparison Chart */}
        <div className="surface-card card-pad">
          <div className="card-header">
            <div>
              <h2 className="card-title">Current vs. Target Weights</h2>
              <p className="card-subtitle">Visual allocation comparison (%)</p>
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
                  name="Current %"
                  fill="var(--chart-2)"
                  radius={[3, 3, 0, 0]}
                  activeBar={false}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="targetPct"
                  name="Target %"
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
