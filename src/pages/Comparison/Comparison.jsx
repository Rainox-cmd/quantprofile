import { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend,
} from 'recharts';
import { useEnsureMarketData, usePortfolios } from '../../context/PortfolioContext';
import {
  DATE_RANGES,
  formatCurrency,
  formatSignedPct,
  getEnrichedHoldings,
  getPortfolioTotalValue,
} from '../../data/mockData';
import { computeHistoricalPortfolioAnalytics } from '../../calculations/portfolio';
import { SampleDataBadge } from '../../components/Common/PortfolioSelector';
import { EmptyPortfolioState, PortfolioLoadingState } from '../../components/Common/EmptyPortfolioState';
import {
  MarketDataErrorBanner,
  MarketDataLoadingNotice,
  PortfolioErrorBanner,
} from '../../components/Common/MarketDataStatus';
import ChartTooltip from '../../components/Charts/ChartTooltip';

export default function Comparison() {
  useEnsureMarketData();
  const { portfolios, portfoliosLoading, marketData } = usePortfolios();
  const [idA, setIdA] = useState(portfolios[0]?.id || '');
  const [idB, setIdB] = useState(portfolios[1]?.id || portfolios[0]?.id || '');
  const [rangeId, setRangeId] = useState('1Y');

  useEffect(() => {
    if (!portfolios.length) {
      setIdA('');
      setIdB('');
      return;
    }
    setIdA((prev) => (prev && portfolios.some((p) => p.id === prev) ? prev : portfolios[0].id));
    setIdB((prev) =>
      prev && portfolios.some((p) => p.id === prev)
        ? prev
        : portfolios[1]?.id || portfolios[0].id
    );
  }, [portfolios]);

  const selectedRange = DATE_RANGES.find((r) => r.id === rangeId) || DATE_RANGES[2];
  const pfA = portfolios.find((p) => p.id === idA) || portfolios[0];
  const pfB = portfolios.find((p) => p.id === idB) || portfolios[1] || portfolios[0];

  const statsA = useMemo(
    () =>
      computeHistoricalPortfolioAnalytics(pfA, marketData.recordsMap, selectedRange.months),
    [pfA, marketData.recordsMap, selectedRange.months]
  );
  const statsB = useMemo(
    () =>
      computeHistoricalPortfolioAnalytics(pfB, marketData.recordsMap, selectedRange.months),
    [pfB, marketData.recordsMap, selectedRange.months]
  );

  const valA = useMemo(() => getPortfolioTotalValue(pfA), [pfA]);
  const valB = useMemo(() => getPortfolioTotalValue(pfB), [pfB]);
  const holdingsA = useMemo(
    () => getEnrichedHoldings(pfA, marketData.recordsMap),
    [pfA, marketData.recordsMap]
  );
  const holdingsB = useMemo(
    () => getEnrichedHoldings(pfB, marketData.recordsMap),
    [pfB, marketData.recordsMap]
  );

  const combinedSeries = useMemo(() => {
    const mapA = new Map(statsA.series.map((pt) => [pt.date, pt.portfolioCumPct]));
    const mapB = new Map(statsB.series.map((pt) => [pt.date, pt.portfolioCumPct]));
    const allDates = Array.from(new Set([...mapA.keys(), ...mapB.keys()])).sort();
    return allDates.map((date) => ({
      date,
      returnA: mapA.has(date) ? mapA.get(date) : null,
      returnB: mapB.has(date) ? mapB.get(date) : null,
    }));
  }, [statsA.series, statsB.series]);

  const metrics = [
    {
      label: 'Initial Capital',
      a: formatCurrency(valA),
      b: formatCurrency(valB),
      diff: formatCurrency(valA - valB),
    },
    {
      label: `Cumulative Return (${selectedRange.label})`,
      a: formatSignedPct(statsA.totalReturnPct),
      b: formatSignedPct(statsB.totalReturnPct),
      diff: formatSignedPct(statsA.totalReturnPct - statsB.totalReturnPct),
    },
    {
      label: 'Annualized Volatility',
      a: `${statsA.annualizedVolPct.toFixed(2)}%`,
      b: `${statsB.annualizedVolPct.toFixed(2)}%`,
      diff: `${(statsA.annualizedVolPct - statsB.annualizedVolPct).toFixed(2)}%`,
    },
    {
      label: 'Maximum Drawdown',
      a: `${statsA.maxDrawdownPct.toFixed(2)}%`,
      b: `${statsB.maxDrawdownPct.toFixed(2)}%`,
      diff: `${(statsA.maxDrawdownPct - statsB.maxDrawdownPct).toFixed(2)}%`,
    },
    {
      label: 'Sharpe Ratio (1% Rf)',
      a: statsA.sharpeRatio.toFixed(2),
      b: statsB.sharpeRatio.toFixed(2),
      diff: (statsA.sharpeRatio - statsB.sharpeRatio).toFixed(2),
    },
    {
      label: 'Holdings Count',
      a: String(holdingsA.length),
      b: String(holdingsB.length),
      diff: String(holdingsA.length - holdingsB.length),
    },
  ];

  if (portfoliosLoading) {
    return <PortfolioLoadingState />;
  }

  if (portfolios.length === 0) {
    return <EmptyPortfolioState />;
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-header-meta">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page-title">Portfolio Comparison</h1>
            <SampleDataBadge />
          </div>
          <p className="page-subtitle">
            Side-by-side historical return, risk, and allocation comparison (2015–2017)
          </p>
        </div>

        <div className="page-actions">
          <div className="segmented-control" role="group" aria-label="Date range">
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
        </div>
      </div>

      <PortfolioErrorBanner />
      <MarketDataErrorBanner />
      <MarketDataLoadingNotice />

      {/* Portfolio Selectors */}
      <section className="grid-2-col" style={{ marginBottom: 16 }}>
        <div className="surface-card card-pad" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div className="text-muted" style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase' }}>
              Portfolio A
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--chart-1)', fontWeight: 600 }}>Primary Series</div>
          </div>
          <select
            className="select"
            value={pfA?.id || ''}
            onChange={(e) => setIdA(e.target.value)}
            aria-label="Select Portfolio A"
          >
            {portfolios.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="surface-card card-pad" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div className="text-muted" style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase' }}>
              Portfolio B
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--chart-3)', fontWeight: 600 }}>Comparison Series</div>
          </div>
          <select
            className="select"
            value={pfB?.id || ''}
            onChange={(e) => setIdB(e.target.value)}
            aria-label="Select Portfolio B"
          >
            {portfolios.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Cumulative Return Overlay Chart (Level 2 Elevated) */}
      <section className="surface-elevated card-pad" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Historical Cumulative Return Comparison ({selectedRange.label})</h2>
            <p className="card-subtitle">
              {pfA?.name} vs. {pfB?.name}
            </p>
          </div>
        </div>

        <div style={{ width: '100%', height: 290 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={combinedSeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 4" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                axisLine={{ stroke: 'var(--crystal-border)' }}
                tickLine={false}
                minTickGap={34}
              />
              <YAxis
                tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${v}%`}
              />
              <ReferenceLine y={0} stroke="var(--crystal-border-strong)" strokeDasharray="3 3" />
              <Tooltip
                content={<ChartTooltip suffix="%" />}
                cursor={{ stroke: 'var(--crystal-border-strong)', strokeWidth: 1, strokeDasharray: '3 3' }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line
                type="monotone"
                dataKey="returnA"
                name={pfA?.name || 'Portfolio A'}
                stroke="var(--chart-1)"
                strokeWidth={2.2}
                dot={false}
                activeDot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="returnB"
                name={pfB?.name || 'Portfolio B'}
                stroke="var(--chart-3)"
                strokeWidth={2.2}
                dot={false}
                activeDot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Side-by-Side Metrics + Allocations */}
      <section className="grid-asymmetric-main">
        <div className="surface-card-dense card-pad">
          <div className="card-header">
            <h2 className="card-title">Key Metrics Comparison</h2>
          </div>

          <div className="table-scroll">
            <table className="qf-table">
              <thead>
                <tr>
                  <th>Metric</th>
                  <th className="text-right">{pfA?.name}</th>
                  <th className="text-right">{pfB?.name}</th>
                  <th className="text-right">Spread (A - B)</th>
                </tr>
              </thead>
              <tbody>
                {metrics.map((m) => (
                  <tr key={m.label}>
                    <td style={{ fontWeight: 500 }}>{m.label}</td>
                    <td className="text-right num">{m.a}</td>
                    <td className="text-right num">{m.b}</td>
                    <td className="text-right num text-secondary">{m.diff}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="surface-card card-pad">
          <div className="card-header">
            <h2 className="card-title">Allocation Snapshot</h2>
          </div>

          <div className="grid-2-col" style={{ gap: 16 }}>
            <div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: 'var(--chart-1)',
                  marginBottom: 8,
                }}
              >
                {pfA?.name}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {holdingsA.map((h) => (
                  <div
                    key={h.symbol}
                    style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}
                  >
                    <span className="mono">{h.symbol}</span>
                    <span className="num text-secondary">{h.weightPct.toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: 'var(--chart-3)',
                  marginBottom: 8,
                }}
              >
                {pfB?.name}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {holdingsB.map((h) => (
                  <div
                    key={h.symbol}
                    style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}
                  >
                    <span className="mono">{h.symbol}</span>
                    <span className="num text-secondary">{h.weightPct.toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
