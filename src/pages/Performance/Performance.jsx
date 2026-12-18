import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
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
import { computeAssetCumulativeReturn } from '../../calculations/returns';
import { PortfolioSelector, SampleDataBadge } from '../../components/Common/PortfolioSelector';
import { EmptyPortfolioState, PortfolioLoadingState } from '../../components/Common/EmptyPortfolioState';
import {
  HistoricalCoverageNotice,
  MarketDataErrorBanner,
  MarketDataLoadingNotice,
  PortfolioErrorBanner,
} from '../../components/Common/MarketDataStatus';
import PerformanceLineChart from '../../components/Charts/PerformanceLineChart';
import ChartTooltip from '../../components/Charts/ChartTooltip';
import StatCard from '../../components/StatCard/StatCard';

export default function Analytics() {
  useEnsureMarketData();
  const { activePortfolio, portfoliosLoading, marketData } = usePortfolios();
  const [rangeId, setRangeId] = useState('1Y');
  const [showBenchmark, setShowBenchmark] = useState(true);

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

  // Asset-wise cumulative return over selected window
  const assetPerf = useMemo(() => {
    return holdings.map((h) => {
      const records = marketData.recordsMap?.[h.symbol] || [];
      const hasHistory = records.length >= 2;
      const res = computeAssetCumulativeReturn(records, selectedRange.months);
      const contributionPct = hasHistory
        ? Number(((h.weightPct / 100) * res.cumReturnPct).toFixed(2))
        : 0;
      return {
        symbol: h.symbol,
        name: h.name,
        hasHistory,
        weightPct: Number(h.weightPct.toFixed(1)),
        cumReturnPct: res.cumReturnPct,
        contributionPct,
        startPrice: res.startPrice,
        endPrice: res.endPrice,
      };
    });
  }, [holdings, marketData.recordsMap, selectedRange.months]);

  const excessReturn = Number(
    (analytics.totalReturnPct - analytics.benchmarkReturnPct).toFixed(2)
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
            <h1 className="page-title">Performance Analytics</h1>
            <SampleDataBadge />
          </div>
          <p className="page-subtitle">
            Historical cumulative return, daily return dispersion, and asset-level attribution (
            {analytics.dateRange
              ? `${analytics.dateRange.start} to ${analytics.dateRange.end}`
              : '2015-11-10 to 2017-11-10'}
            )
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

      {/* Summary KPIs */}
      <section className="grid-4-col" style={{ marginBottom: 16 }}>
        <StatCard
          label={`Cumulative Return (${selectedRange.label})`}
          value={formatSignedPct(analytics.totalReturnPct)}
          tone={analytics.totalReturnPct >= 0 ? 'positive' : 'negative'}
          subValue={`Ending sim. value: ${formatCurrency(
            totalValue * (1 + analytics.totalReturnPct / 100)
          )}`}
          highlight
        />
        <StatCard
          label="SPY Benchmark Return"
          value={formatSignedPct(analytics.benchmarkReturnPct)}
          subValue="SPDR S&P 500 ETF Trust"
        />
        <StatCard
          label="Excess Return vs. SPY"
          value={formatSignedPct(excessReturn)}
          tone={excessReturn >= 0 ? 'positive' : 'negative'}
          subValue="Historical spread"
        />
        <StatCard
          label="Sharpe Ratio (1% Rf)"
          value={analytics.sharpeRatio.toFixed(2)}
          subValue={`Ann. Vol: ${analytics.annualizedVolPct.toFixed(2)}%`}
        />
      </section>

      {/* Main Cumulative Return Chart (Level 2 Elevated) */}
      <section className="surface-elevated card-pad" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Historical Cumulative Performance</h2>
            <p className="card-subtitle">
              Aligned daily portfolio trajectory vs. SPY (S&P 500 ETF)
            </p>
          </div>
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
            Show SPY Benchmark
          </label>
        </div>

        <PerformanceLineChart
          data={analytics.series}
          portfolioLabel={activePortfolio?.name}
          benchmarkLabel="SPY (S&P 500 ETF)"
          showBenchmark={showBenchmark}
          height={310}
        />
      </section>

      {/* Daily Returns & Asset-wise Comparison */}
      <section className="grid-2-col">
        <div className="surface-card card-pad">
          <div className="card-header">
            <div>
              <h2 className="card-title">Daily Return Series</h2>
              <p className="card-subtitle">Day-to-day historical portfolio returns (%)</p>
            </div>
          </div>

          <div style={{ width: '100%', height: 250 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.series.slice(1)}
                margin={{ top: 8, right: 8, left: -14, bottom: 0 }}
              >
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
                <ReferenceLine y={0} stroke="var(--crystal-border-strong)" />
                <Tooltip content={<ChartTooltip suffix="%" />} cursor={false} />
                <Bar
                  dataKey="dailyReturnPct"
                  name="Daily Return"
                  radius={[2, 2, 0, 0]}
                  activeBar={false}
                  isAnimationActive={false}
                >
                  {analytics.series.slice(1).map((entry) => (
                    <Cell
                      key={entry.date}
                      fill={
                        entry.dailyReturnPct >= 0
                          ? 'var(--color-positive)'
                          : 'var(--color-negative)'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card-dense card-pad">
          <div className="card-header">
            <div>
              <h2 className="card-title">Asset-Wise Performance ({selectedRange.label})</h2>
              <p className="card-subtitle">Historical return and weighted contribution</p>
            </div>
          </div>

          <div className="table-scroll">
            <table className="qf-table">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th className="text-right">Weight</th>
                  <th className="text-right">Asset Return</th>
                  <th className="text-right">Contribution</th>
                </tr>
              </thead>
              <tbody>
                {assetPerf.map((item) => (
                  <tr key={item.symbol}>
                    <td>
                      <span
                        className="mono"
                        style={{ fontWeight: 600, color: 'var(--accent-primary)', marginRight: 8 }}
                      >
                        {item.symbol}
                      </span>
                      <span className="text-secondary" style={{ fontSize: 12 }}>
                        {item.name}
                      </span>
                    </td>
                    <td className="text-right num">{item.weightPct.toFixed(1)}%</td>
                    <td
                      className={`text-right num ${
                        !item.hasHistory
                          ? 'text-muted'
                          : item.cumReturnPct >= 0
                          ? 'text-positive'
                          : 'text-negative'
                      }`}
                    >
                      {item.hasHistory ? formatSignedPct(item.cumReturnPct) : 'N/A (No CSV)'}
                    </td>
                    <td
                      className={`text-right num ${
                        !item.hasHistory
                          ? 'text-muted'
                          : item.contributionPct >= 0
                          ? 'text-positive'
                          : 'text-negative'
                      }`}
                    >
                      {item.hasHistory ? formatSignedPct(item.contributionPct) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
