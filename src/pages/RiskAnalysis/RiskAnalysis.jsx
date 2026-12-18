import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { ShieldAlert, Activity, ArrowDownRight, PieChart } from 'lucide-react';
import { useEnsureMarketData, usePortfolios } from '../../context/PortfolioContext';
import { DATE_RANGES, getEnrichedHoldings } from '../../data/mockData';
import { computeHistoricalPortfolioAnalytics } from '../../calculations/portfolio';
import {
  computeHistoricalCorrelationMatrix,
  computePortfolioConcentration,
} from '../../calculations/risk';
import { computeRiskContributions } from '../../calculations/intelligence';
import { PortfolioSelector, SampleDataBadge } from '../../components/Common/PortfolioSelector';
import { EmptyPortfolioState, PortfolioLoadingState } from '../../components/Common/EmptyPortfolioState';
import {
  HistoricalCoverageNotice,
  MarketDataErrorBanner,
  MarketDataLoadingNotice,
  PortfolioErrorBanner,
} from '../../components/Common/MarketDataStatus';
import StatCard from '../../components/StatCard/StatCard';
import ChartTooltip from '../../components/Charts/ChartTooltip';

function getCorrelationCellStyle(corr) {
  if (corr === null || corr === undefined) {
    return {
      backgroundColor: 'transparent',
      color: 'var(--text-muted)',
      border: '1px solid var(--crystal-border)',
    };
  }
  if (corr >= 0.99) {
    return {
      backgroundColor: 'var(--glass-secondary-bg)',
      color: 'var(--text-muted)',
      border: '1px solid var(--crystal-border)',
    };
  }
  if (corr >= 0.6) {
    return {
      backgroundColor: 'rgba(99, 210, 227, 0.24)',
      color: 'var(--text-primary)',
      border: '1px solid rgba(99, 210, 227, 0.28)',
    };
  }
  if (corr >= 0.2) {
    return {
      backgroundColor: 'rgba(131, 197, 223, 0.13)',
      color: 'var(--text-primary)',
      border: '1px solid var(--crystal-border)',
    };
  }
  if (corr <= -0.15) {
    return {
      backgroundColor: 'var(--color-positive-muted)',
      color: 'var(--color-positive)',
      border: '1px solid rgba(84, 209, 161, 0.25)',
    };
  }
  return {
    backgroundColor: 'transparent',
    color: 'var(--text-secondary)',
    border: '1px solid transparent',
  };
}

export default function RiskAnalysis() {
  useEnsureMarketData();
  const { activePortfolio, portfoliosLoading, marketData } = usePortfolios();
  const [rangeId, setRangeId] = useState('2Y');

  const selectedRange = DATE_RANGES.find((r) => r.id === rangeId) || DATE_RANGES[3];
  const holdings = useMemo(
    () => getEnrichedHoldings(activePortfolio, marketData.recordsMap),
    [activePortfolio, marketData.recordsMap]
  );
  const analytics = useMemo(
    () =>
      computeHistoricalPortfolioAnalytics(
        activePortfolio,
        marketData.recordsMap,
        selectedRange.months
      ),
    [activePortfolio, marketData.recordsMap, selectedRange.months]
  );

  const symbols = useMemo(() => holdings.map((h) => h.symbol), [holdings]);
  const corrMatrix = useMemo(
    () =>
      marketData.recordsMap
        ? computeHistoricalCorrelationMatrix(symbols, marketData.recordsMap, selectedRange.months)
        : [],
    [symbols, marketData.recordsMap, selectedRange.months]
  );

  const concentration = useMemo(() => computePortfolioConcentration(holdings), [holdings]);

  const riskContributions = useMemo(
    () => computeRiskContributions(activePortfolio, marketData.recordsMap, selectedRange.months),
    [activePortfolio, marketData.recordsMap, selectedRange.months]
  );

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
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page-title">Risk Analysis</h1>
            <SampleDataBadge />
          </div>
          <p className="page-subtitle">
            Historical volatility, drawdown profile, daily return correlations, and concentration
          </p>
        </div>

        <div className="page-actions">
          <PortfolioSelector label="Portfolio" />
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
      <HistoricalCoverageNotice analytics={analytics} />

      {/* Risk KPI Row */}
      <section className="grid-4-col" style={{ marginBottom: 16 }}>
        <StatCard
          label="Annualized Volatility"
          value={`${analytics.annualizedVolPct.toFixed(2)}%`}
          subValue={`Daily std. dev. × √252 (${selectedRange.label})`}
          icon={Activity}
          highlight
        />
        <StatCard
          label="Sharpe Ratio"
          value={analytics.sharpeRatio.toFixed(2)}
          subValue={`Assumed Rf: ${analytics.riskFreeRatePct.toFixed(1)}% (2015–17 T-bill)`}
          icon={ShieldAlert}
        />
        <StatCard
          label="Maximum Drawdown"
          value={`${analytics.maxDrawdownPct.toFixed(2)}%`}
          subValue={`Peak-to-trough (${selectedRange.label})`}
          tone="negative"
          icon={ArrowDownRight}
        />
        <StatCard
          label="Top Holding Concentration"
          value={`${concentration.topWeight.toFixed(1)}%`}
          subValue={`${concentration.topSymbol} · Eff. N: ${concentration.effectiveAssets.toFixed(1)}`}
          icon={PieChart}
        />
      </section>

      {/* Drawdown Chart (Level 2 Elevated) + Concentration */}
      <section className="grid-asymmetric-main" style={{ marginBottom: 20 }}>
        <div className="surface-elevated card-pad">
          <div className="card-header">
            <div>
              <h2 className="card-title">Historical Drawdown Profile</h2>
              <p className="card-subtitle">
                Percentage decline from prior historical peak ({selectedRange.label})
              </p>
            </div>
          </div>

          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={analytics.series}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="qfDrawdownArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-negative)" stopOpacity={0.04} />
                    <stop offset="100%" stopColor="var(--color-negative)" stopOpacity={0.28} />
                  </linearGradient>
                </defs>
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
                  domain={['auto', 0]}
                />
                <ReferenceLine y={0} stroke="var(--crystal-border-strong)" />
                <Tooltip
                  content={<ChartTooltip suffix="%" />}
                  cursor={{ stroke: 'var(--crystal-border-strong)', strokeWidth: 1, strokeDasharray: '3 3' }}
                />
                <Area
                  type="monotone"
                  dataKey="drawdownPct"
                  name="Drawdown"
                  stroke="var(--color-negative)"
                  strokeWidth={1.8}
                  fill="url(#qfDrawdownArea)"
                  activeDot={false}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card card-pad">
          <div className="card-header">
            <div>
              <h2 className="card-title">Portfolio Concentration</h2>
              <p className="card-subtitle">Weight distribution by asset & class</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}>
            {concentration.sorted.map((h) => (
              <div key={h.symbol} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 12.5,
                  }}
                >
                  <span className="mono" style={{ fontWeight: 600 }}>
                    {h.symbol}
                  </span>
                  <span className="num text-secondary">{h.weightPct.toFixed(1)}%</span>
                </div>
                <div
                  style={{
                    height: 6,
                    borderRadius: 'var(--radius-full)',
                    backgroundColor: 'var(--bg-surface-secondary)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.min(100, h.weightPct)}%`,
                      height: '100%',
                      backgroundColor: 'var(--accent-primary)',
                      borderRadius: 'var(--radius-full)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              paddingTop: 12,
              borderTop: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div className="text-muted" style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase' }}>
              By Asset Class
            </div>
            {concentration.byClass.map(([cls, pct]) => (
              <div
                key={cls}
                style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}
              >
                <span className="text-secondary">{cls}</span>
                <span className="num" style={{ fontWeight: 600 }}>
                  {pct.toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Correlation Matrix */}
      <section className="surface-card-dense card-pad">
        <div className="card-header">
          <div>
            <h2 className="card-title">Asset Correlation Matrix ({selectedRange.label})</h2>
            <p className="card-subtitle">
              Pairwise Pearson correlation of aligned daily returns (-1.00 inverse to +1.00 identical)
            </p>
          </div>
          <span className="sample-notice">Computed from 2015–2017 daily closing prices</span>
        </div>

        {symbols.length < 2 ? (
          <div className="text-muted" style={{ padding: 20, fontSize: 13 }}>
            Add at least two assets to view pairwise correlations.
          </div>
        ) : (
          <div className="table-scroll">
            <table
              className="qf-table qf-table-sticky-first"
              style={{ textAlign: 'center', borderCollapse: 'separate', borderSpacing: 3 }}
            >
              <thead>
                <tr>
                  <th style={{ width: 90 }}>Asset</th>
                  {symbols.map((sym) => (
                    <th key={sym} style={{ textAlign: 'center' }} className="mono">
                      {sym}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {symbols.map((rowSym, i) => (
                  <tr key={rowSym}>
                    <td style={{ textAlign: 'left', fontWeight: 600 }} className="mono">
                      {rowSym}
                    </td>
                    {symbols.map((colSym, j) => {
                      const val = corrMatrix[i]?.[j] ?? null;
                      const cellStyle = getCorrelationCellStyle(val);
                      return (
                        <td
                          key={colSym}
                          className="mono num"
                          style={{
                            ...cellStyle,
                            fontSize: 12,
                            fontWeight: i === j ? 500 : 600,
                            borderRadius: 4,
                          }}
                        >
                          {val === null ? 'N/A' : val.toFixed(2)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {/* Risk Contribution Analysis */}
      <section className="surface-card-dense card-pad" style={{ marginTop: 20 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Risk Contribution Analysis ({selectedRange.label})</h2>
            <p className="card-subtitle">
              Allocation weight (%) measures capital share, whereas Risk Contribution (%) measures each asset's share of total portfolio volatility including correlation effects (MCTR).
            </p>
          </div>
          <span className="sample-notice">
            Portfolio Vol: {riskContributions.portfolioVolPct.toFixed(2)}%
          </span>
        </div>

        <div className="table-scroll">
          <table className="qf-table">
            <thead>
              <tr>
                <th>Asset</th>
                <th className="text-right">Allocation Weight</th>
                <th className="text-right">Standalone Vol</th>
                <th className="text-right">MCTR (Corr. Risk)</th>
                <th className="text-right">Risk Contribution</th>
                <th className="text-right">Conc. (w²)</th>
              </tr>
            </thead>
            <tbody>
              {riskContributions.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-secondary" style={{ textAlign: 'center', padding: 18 }}>
                    Historical CSV price data is unavailable for the holdings in this portfolio.
                  </td>
                </tr>
              ) : (
                riskContributions.items.map((item) => (
                  <tr key={item.symbol}>
                    <td className="mono" style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>
                      {item.symbol}
                    </td>
                    <td className="text-right num">{item.weightPct.toFixed(1)}%</td>
                    <td className="text-right num">{item.assetVolPct.toFixed(2)}%</td>
                    <td className="text-right num">{item.mctrPct.toFixed(2)}%</td>
                    <td className="text-right num" style={{ fontWeight: 600 }}>
                      {item.riskSharePct.toFixed(1)}%
                    </td>
                    <td className="text-right num text-secondary">{item.hhiSharePct.toFixed(2)}%</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
