import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Wallet,
  TrendingUp,
  Activity,
  BarChart3,
  ArrowDownRight,
  Layers,
  ArrowUpRight,
  SlidersHorizontal,
} from 'lucide-react';
import { useEnsureMarketData, usePortfolios } from '../../context/PortfolioContext';
import { useTheme } from '../../context/ThemeContext';
import {
  DATE_RANGES,
  formatCurrency,
  formatSignedPct,
  getEnrichedHoldings,
  getPortfolioTotalValue,
} from '../../data/mockData';
import { computeHistoricalPortfolioAnalytics } from '../../calculations/portfolio';
import StatCard from '../../components/StatCard/StatCard';
import { PortfolioSelector, SampleDataBadge } from '../../components/Common/PortfolioSelector';
import { EmptyPortfolioState, PortfolioLoadingState } from '../../components/Common/EmptyPortfolioState';
import {
  HistoricalCoverageNotice,
  MarketDataErrorBanner,
  MarketDataLoadingNotice,
  PortfolioErrorBanner,
} from '../../components/Common/MarketDataStatus';
import PerformanceLineChart from '../../components/Charts/PerformanceLineChart';
import AllocationDonutChart from '../../components/Charts/AllocationDonutChart';

export default function Dashboard() {
  useEnsureMarketData();
  const {
    activePortfolio,
    portfoliosLoading,
    portfoliosError,
    loadStarterPortfolios,
    activity,
    marketData,
  } = usePortfolios();
  const { prefs } = useTheme();
  const [rangeId, setRangeId] = useState('1Y');
  const [showBenchmark, setShowBenchmark] = useState(prefs.showBenchmarkByDefault);

  const selectedRange = DATE_RANGES.find((r) => r.id === rangeId) || DATE_RANGES[2];

  const totalValue = useMemo(() => getPortfolioTotalValue(activePortfolio), [activePortfolio]);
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
            <h1 className="page-title">Portfolio Overview</h1>
            <SampleDataBadge />
          </div>
          <p className="page-subtitle">
            {activePortfolio.name} — Historical simulation (
            {analytics.dateRange
              ? `${analytics.dateRange.start} to ${analytics.dateRange.end}`
              : '2015-11-10 to 2017-11-10'}
            ; not live prices)
          </p>
        </div>

        <div className="page-actions">
          <PortfolioSelector label="Portfolio" />
          <Link to="/builder" className="btn btn-secondary">
            <SlidersHorizontal size={14} />
            Edit Holdings
          </Link>
        </div>
      </div>

      <PortfolioErrorBanner />
      <MarketDataErrorBanner />
      <MarketDataLoadingNotice />
      <HistoricalCoverageNotice analytics={analytics} />

      {/* 6-Metric KPI Strip */}
      <section className="kpi-strip" aria-label="Portfolio key metrics">
        <StatCard
          label="Hypothetical Capital"
          value={formatCurrency(totalValue, prefs.compactCurrency)}
          subValue="Initial allocation"
          icon={Wallet}
          highlight
        />
        <StatCard
          label={`Hist. Return (${selectedRange.label})`}
          value={formatSignedPct(analytics.totalReturnPct)}
          subValue={`SPY: ${formatSignedPct(analytics.benchmarkReturnPct)}`}
          tone={analytics.totalReturnPct >= 0 ? 'positive' : 'negative'}
          icon={TrendingUp}
        />
        <StatCard
          label="Last Day Move (2017-11-10)"
          value={formatSignedPct(analytics.lastDayReturnPct)}
          subValue="Weighted 1D hist. change"
          tone={analytics.lastDayReturnPct >= 0 ? 'positive' : 'negative'}
          icon={Activity}
        />
        <StatCard
          label="Annualized Volatility"
          value={`${analytics.annualizedVolPct.toFixed(2)}%`}
          subValue={`Sharpe (1% Rf): ${analytics.sharpeRatio.toFixed(2)}`}
          icon={BarChart3}
        />
        <StatCard
          label="Maximum Drawdown"
          value={`${analytics.maxDrawdownPct.toFixed(2)}%`}
          subValue={`${analytics.tradingDays} trading days`}
          tone="negative"
          icon={ArrowDownRight}
        />
        <StatCard
          label="Number of Assets"
          value={String(holdings.length)}
          subValue={`${new Set(holdings.map((h) => h.assetClass)).size} asset classes`}
          icon={Layers}
        />
      </section>

      {/* Main Asymmetric Section: Cumulative Chart (Level 2 Elevated) + Allocation (Level 1) */}
      <section className="grid-asymmetric-main">
        <div className="surface-elevated card-pad">
          <div className="card-header">
            <div>
              <h2 className="card-title">Historical Cumulative Return vs. SPY</h2>
              <p className="card-subtitle">
                Daily aligned return ({selectedRange.label}, constant target weights)
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={showBenchmark}
                  onChange={(e) => setShowBenchmark(e.target.checked)}
                />
                SPY Benchmark
              </label>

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

          <PerformanceLineChart
            data={analytics.series}
            portfolioLabel={activePortfolio.name}
            benchmarkLabel="SPY (S&P 500 ETF)"
            showBenchmark={showBenchmark}
            height={305}
          />
        </div>

        <div className="surface-card card-pad">
          <div className="card-header">
            <div>
              <h2 className="card-title">Asset Allocation</h2>
              <p className="card-subtitle">Current hypothetical weights</p>
            </div>
            <Link to="/rebalancing" className="btn btn-ghost btn-sm">
              Rebalance
              <ArrowUpRight size={13} />
            </Link>
          </div>

          <AllocationDonutChart holdings={holdings} height={195} />
        </div>
      </section>

      {/* Secondary Asymmetric Section: Holdings Performance Table + Overview & Activity */}
      <section className="grid-asymmetric-secondary">
        <div className="surface-card-dense card-pad">
          <div className="card-header">
            <div>
              <h2 className="card-title">Historical Asset Summary (as of 2017-11-10)</h2>
              <p className="card-subtitle">
                Adjusted closing price on final dataset date, 1D move, and weight
              </p>
            </div>
            <Link to="/analytics" className="btn btn-ghost btn-sm">
              Full Analytics
              <ArrowUpRight size={13} />
            </Link>
          </div>

          <div className="table-scroll">
            <table className="qf-table">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>Class</th>
                  <th className="text-right">Hist. Close (2017-11-10)</th>
                  <th className="text-right">1D Change</th>
                  <th className="text-right">Weight</th>
                  <th className="text-right">Allocation</th>
                </tr>
              </thead>
              <tbody>
                {holdings.map((h) => (
                  <tr key={h.symbol}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="mono" style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>
                          {h.symbol}
                        </span>
                        <span className="text-secondary" style={{ fontSize: 12 }}>
                          {h.name}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-neutral">{h.assetClass}</span>
                    </td>
                    <td className="text-right num">
                      {h.historicalClose > 0 ? formatCurrency(h.historicalClose) : '—'}
                    </td>
                    <td
                      className={`text-right num ${
                        h.dailyChangePct >= 0 ? 'text-positive' : 'text-negative'
                      }`}
                    >
                      {h.historicalClose > 0 ? formatSignedPct(h.dailyChangePct) : '—'}
                    </td>
                    <td className="text-right num">{h.weightPct.toFixed(1)}%</td>
                    <td className="text-right num" style={{ fontWeight: 500 }}>
                      {formatCurrency(h.amount, prefs.compactCurrency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="surface-card card-pad">
            <div className="card-header" style={{ marginBottom: 10 }}>
              <h2 className="card-title">Historical Dataset Notice</h2>
            </div>
            <p className="text-secondary" style={{ fontSize: 12.5, marginBottom: 12 }}>
              {activePortfolio.description || 'Custom hypothetical portfolio.'} All metrics are
              computed from cleaned historical Stooq-derived CSV files ending{' '}
              <span className="mono">2017-11-10</span>. Past performance does not predict future
              results.
            </p>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 8,
                paddingTop: 10,
                borderTop: '1px solid var(--border-subtle)',
              }}
            >
              <Link to="/risk" className="btn btn-secondary btn-sm">
                Risk & Correlation
              </Link>
              <Link to="/rebalancing" className="btn btn-secondary btn-sm">
                Simulate Rebalance
              </Link>
              <Link to="/comparison" className="btn btn-secondary btn-sm">
                Compare Portfolios
              </Link>
            </div>
          </div>

          <div className="surface-card card-pad">
            <div className="card-header" style={{ marginBottom: 10 }}>
              <h2 className="card-title">Recent Activity</h2>
              <span className="text-muted" style={{ fontSize: 11.5 }}>
                Session log
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {activity.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 12,
                    fontSize: 12.5,
                    paddingBottom: 8,
                    borderBottom: '1px solid var(--border-subtle)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 500 }}>{item.action}</div>
                    <div className="text-secondary" style={{ fontSize: 12 }}>
                      {item.detail} · <span className="text-muted">{item.portfolio}</span>
                    </div>
                  </div>
                  <span className="mono text-muted" style={{ fontSize: 11, flexShrink: 0 }}>
                    {item.date}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
