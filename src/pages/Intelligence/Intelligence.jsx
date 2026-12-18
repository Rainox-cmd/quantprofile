import { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend,
} from 'recharts';
import {
  BrainCircuit,
  ShieldAlert,
  PieChart,
  Sliders,
  Database,
  Download,
  Printer,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { useEnsureMarketData, usePortfolios } from '../../context/PortfolioContext';
import { AVAILABLE_SYMBOLS } from '../../services/marketDataService';
import { loadMLArtifacts } from '../../services/mlService';
import { buildMarketFeatureSeries } from '../../ml/featureBuilder';
import { scoreIsolationForestRaw } from '../../ml/isolationForest';
import { buildRegimeProfiles, predictKMeansRaw } from '../../ml/kmeansRegimes';
import { computeHistoricalPortfolioAnalytics } from '../../calculations/portfolio';
import {
  HISTORICAL_STRESS_EPISODES,
  computeCustomHistoricalStressTest,
  computeDataQualityReport,
  computeHistoricalStressTests,
  computeRiskContributions,
} from '../../calculations/intelligence';
import { formatCurrency, formatSignedPct, getPortfolioTotalValue } from '../../data/mockData';
import { exportPortfolioCSVReport, printPortfolioReport } from '../../utils/reportExporter';
import { PortfolioSelector, SampleDataBadge } from '../../components/Common/PortfolioSelector';
import { EmptyPortfolioState, PortfolioLoadingState } from '../../components/Common/EmptyPortfolioState';
import { MarketDataErrorBanner, MarketDataLoadingNotice, PortfolioErrorBanner } from '../../components/Common/MarketDataStatus';
import StatCard from '../../components/StatCard/StatCard';
import ChartTooltip from '../../components/Charts/ChartTooltip';

const TABS = [
  { id: 'ml', label: 'ML Regimes & Anomalies', icon: BrainCircuit },
  { id: 'stress', label: 'Stress Testing', icon: ShieldAlert },
  { id: 'risk-contrib', label: 'Risk Contribution', icon: PieChart },
  { id: 'what-if', label: 'What-If Simulator', icon: Sliders },
  { id: 'quality', label: 'Data Quality & Reports', icon: Database },
];

export default function Intelligence() {
  useEnsureMarketData();
  const { activePortfolio, portfoliosLoading, marketData } = usePortfolios();
  const [activeTab, setActiveTab] = useState('ml');

  const [mlState, setMlState] = useState({ loading: true, error: null, data: null });
  const [stressStart, setStressStart] = useState('2008-09-02');
  const [stressEnd, setStressEnd] = useState('2009-03-09');
  const [stressLabel, setStressLabel] = useState('2008–2009 Global Financial Crisis');
  const [whatIfAmounts, setWhatIfAmounts] = useState({});

  const [mlRetryKey, setMlRetryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setMlState((prev) => ({ ...prev, loading: true, error: null }));
    loadMLArtifacts()
      .then((data) => {
        if (!cancelled) setMlState({ loading: false, error: null, data });
      })
      .catch((err) => {
        if (!cancelled) {
          setMlState({
            loading: false,
            error: err?.message || 'Unable to load trained ML artifacts.',
            data: null,
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [mlRetryKey]);

  useEffect(() => {
    const initial = {};
    (activePortfolio?.holdings || []).forEach((h) => {
      initial[h.symbol] = Number(h.amount || 0);
    });
    setWhatIfAmounts(initial);
  }, [activePortfolio?.id, activePortfolio?.updatedAt]);

  // Build aligned 23-asset ML features & run pure-JS inference once
  const mlEvaluation = useMemo(() => {
    if (!marketData.recordsMap || !mlState.data) return null;
    try {
      const { isolationForest, kmeansModel, featureScaler, featureMetadata } = mlState.data;
      const featureSeries = buildMarketFeatureSeries(marketData.recordsMap, AVAILABLE_SYMBOLS);
      const profiles = buildRegimeProfiles(kmeansModel, featureMetadata.feature_names);

      const scoredSeries = featureSeries.map((pt) => {
        const ifRes = scoreIsolationForestRaw(pt.featuresRaw, isolationForest, featureScaler);
        const kmRes = predictKMeansRaw(pt.featuresRaw, kmeansModel, featureScaler);
        return {
          date: pt.date,
          spyClose: pt.spyClose,
          decisionScore: Number(ifRes.decisionFunction.toFixed(4)),
          isAnomaly: ifRes.isAnomaly,
          cluster: kmRes.cluster,
          regimeLabel: profiles[kmRes.cluster]?.label || `Regime ${kmRes.cluster}`,
          vol20dPct: Number((pt.featuresRaw[2] * 100).toFixed(2)),
          dd60dPct: Number((pt.featuresRaw[4] * 100).toFixed(2)),
        };
      });

    const anomalies = scoredSeries.filter((d) => d.isAnomaly);
    const topAnomalies = [...scoredSeries]
      .sort((a, b) => a.decisionScore - b.decisionScore)
      .slice(0, 8);

    // Recent 2015-2017 slice for chart clarity
    const recentScored = scoredSeries.filter((d) => d.date >= '2015-01-01');
    const regimeCounts = {};
    scoredSeries.forEach((d) => {
      regimeCounts[d.cluster] = (regimeCounts[d.cluster] || 0) + 1;
    });

      return {
        totalDays: scoredSeries.length,
        anomaliesCount: anomalies.length,
        topAnomalies,
        recentScored,
        profiles: Object.values(profiles),
        regimeCounts,
      };
    } catch {
      return null;
    }
  }, [marketData.recordsMap, mlState.data]);

  const stressTests = useMemo(
    () => computeHistoricalStressTests(activePortfolio, marketData.recordsMap),
    [activePortfolio, marketData.recordsMap]
  );

  const selectedStress = useMemo(
    () =>
      computeCustomHistoricalStressTest(
        activePortfolio,
        marketData.recordsMap,
        stressStart,
        stressEnd,
        'SPY',
        stressLabel
      ),
    [activePortfolio, marketData.recordsMap, stressStart, stressEnd, stressLabel]
  );

  const riskContribs = useMemo(
    () => computeRiskContributions(activePortfolio, marketData.recordsMap, 24),
    [activePortfolio, marketData.recordsMap]
  );

  const analytics2Y = useMemo(
    () => computeHistoricalPortfolioAnalytics(activePortfolio, marketData.recordsMap, 24),
    [activePortfolio, marketData.recordsMap]
  );

  const whatIfPortfolio = useMemo(() => {
    if (!activePortfolio) return null;
    return {
      ...activePortfolio,
      name: `${activePortfolio.name} (What-If Scenario)`,
      holdings: (activePortfolio.holdings || []).map((h) => ({
        ...h,
        amount: Math.max(0, Number(whatIfAmounts[h.symbol] ?? h.amount)),
      })),
    };
  }, [activePortfolio, whatIfAmounts]);

  const whatIfTotal = useMemo(() => getPortfolioTotalValue(whatIfPortfolio), [whatIfPortfolio]);
  const savedTotal = useMemo(() => getPortfolioTotalValue(activePortfolio), [activePortfolio]);

  const whatIfAnalytics = useMemo(
    () => computeHistoricalPortfolioAnalytics(whatIfPortfolio, marketData.recordsMap, 24),
    [whatIfPortfolio, marketData.recordsMap]
  );

  const whatIfRiskContribs = useMemo(
    () => computeRiskContributions(whatIfPortfolio, marketData.recordsMap, 24),
    [whatIfPortfolio, marketData.recordsMap]
  );

  const dataQuality = useMemo(
    () => computeDataQualityReport(marketData.recordsMap, marketData.metadata),
    [marketData.recordsMap, marketData.metadata]
  );

  const handleResetWhatIf = () => {
    const initial = {};
    (activePortfolio?.holdings || []).forEach((h) => {
      initial[h.symbol] = Number(h.amount || 0);
    });
    setWhatIfAmounts(initial);
  };

  const handleWhatIfWeightChange = (symbol, targetPct) => {
    const base = whatIfTotal > 0 ? whatIfTotal : savedTotal || 100000;
    const pct = Math.max(0, Math.min(100, Number(targetPct) || 0));
    setWhatIfAmounts((prev) => ({
      ...prev,
      [symbol]: Math.round((base * pct) / 100),
    }));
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
            <h1 className="page-title">Intelligence Lab</h1>
            <SampleDataBadge />
          </div>
          <p className="page-subtitle">
            Trained ML regime & anomaly analysis, historical stress tests, risk contributions, what-if shocks, and data quality
          </p>
        </div>

        <div className="page-actions no-print">
          <PortfolioSelector label="Portfolio" />
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() =>
              exportPortfolioCSVReport({
                portfolio: activePortfolio,
                analytics: analytics2Y,
                riskContribs,
                stressTests,
                mlSummary: mlState.data
                  ? {
                      sklearnVersion: mlState.data.trainingMetadata?.sklearn_version,
                      trainRange: mlState.data.evaluationMetrics?.train_range?.join(' to '),
                      anomaliesCount: mlEvaluation?.anomaliesCount,
                      nClusters: mlState.data.kmeansModel?.n_clusters,
                    }
                  : null,
              })
            }
          >
            <Download size={14} />
            Export CSV
          </button>
          <button type="button" className="btn btn-primary" onClick={printPortfolioReport}>
            <Printer size={14} />
            Print / PDF
          </button>
        </div>
      </div>

      <PortfolioErrorBanner />
      <MarketDataErrorBanner />
      <MarketDataLoadingNotice />

      {/* Section Tabs */}
      <div
        className="segmented-control no-print"
        role="tablist"
        aria-label="Intelligence sections"
        style={{ marginBottom: 20, flexWrap: 'wrap' }}
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              className={`segmented-btn ${activeTab === t.id ? 'active' : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px' }}
              onClick={() => setActiveTab(t.id)}
            >
              <Icon size={14} />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ML REGIMES & ANOMALIES */}
      {activeTab === 'ml' && (
        <div>
          {mlState.loading ? (
            <div className="surface-card card-pad">Loading trained ML artifacts...</div>
          ) : mlState.error ? (
            <div
              className="surface-card card-pad text-negative"
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <span>{mlState.error}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setMlRetryKey((k) => k + 1)}
              >
                <RefreshCw size={13} />
                Retry ML Load
              </button>
            </div>
          ) : (
            <>
              <section className="grid-4-col" style={{ marginBottom: 20 }}>
                <StatCard
                  label="JS-to-Python Parity"
                  value={mlState.data.parity.passed ? 'Verified' : 'Mismatch'}
                  subValue={`Max diff: ${mlState.data.parity.maxDiff.toExponential(2)} (${mlState.data.parity.checkedCount} refs)`}
                  tone={mlState.data.parity.passed ? 'positive' : 'negative'}
                  icon={CheckCircle2}
                  highlight
                />
                <StatCard
                  label="Isolation Forest Anomalies"
                  value={`${mlEvaluation?.anomaliesCount ?? 0} / ${mlEvaluation?.totalDays ?? 0}`}
                  subValue={`Train: ${(mlState.data.evaluationMetrics.iforest_train_anomaly_rate * 100).toFixed(2)}% | Test: ${(mlState.data.evaluationMetrics.iforest_test_anomaly_rate * 100).toFixed(2)}%`}
                  icon={AlertTriangle}
                />
                <StatCard
                  label="K-Means Regimes"
                  value={`${mlState.data.kmeansModel.n_clusters} Clusters`}
                  subValue={`Train Silhouette: ${mlState.data.kmeansModel.silhouette_train.toFixed(3)}`}
                  icon={BrainCircuit}
                />
                <StatCard
                  label="Model Training Window"
                  value="2005–2014"
                  subValue={`sklearn ${mlState.data.trainingMetadata?.sklearn_version || '1.6.1'} · Test: ${mlState.data.evaluationMetrics.test_range.join(' to ')}`}
                />
              </section>

              <section className="surface-elevated card-pad" style={{ marginBottom: 20 }}>
                <div className="card-header">
                  <div>
                    <h2 className="card-title">Isolation Forest Anomaly Score (2015–2017 Test Window)</h2>
                    <p className="card-subtitle">
                      Scores below 0.00 indicate unusual historical market behavior (not a crash predictor)
                    </p>
                  </div>
                </div>

                <div style={{ width: '100%', height: 270 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={mlEvaluation?.recentScored || []}
                      margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="qfIforestGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.28} />
                          <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 4" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                        axisLine={{ stroke: 'var(--crystal-border)' }}
                        tickLine={false}
                        minTickGap={40}
                      />
                      <YAxis
                        tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <ReferenceLine y={0} stroke="var(--color-negative)" strokeDasharray="4 4" />
                      <Tooltip
                        content={<ChartTooltip suffix="" />}
                        cursor={{ stroke: 'var(--crystal-border-strong)', strokeWidth: 1, strokeDasharray: '3 3' }}
                      />
                      <Area
                        type="monotone"
                        dataKey="decisionScore"
                        name="Decision Score"
                        stroke="var(--chart-1)"
                        strokeWidth={2}
                        fill="url(#qfIforestGrad)"
                        activeDot={false}
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="grid-2-col">
                <div className="surface-card-dense card-pad">
                  <div className="card-header">
                    <div>
                      <h2 className="card-title">K-Means Behavioral Regime Profiles</h2>
                      <p className="card-subtitle">Measured unscaled centroid characteristics (2005–2017)</p>
                    </div>
                  </div>
                  <div className="table-scroll">
                    <table className="qf-table">
                      <thead>
                        <tr>
                          <th>Regime</th>
                          <th className="text-right">20D Vol</th>
                          <th className="text-right">60D Drawdown</th>
                          <th className="text-right">Avg Corr</th>
                          <th className="text-right">Days</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(mlEvaluation?.profiles || []).map((p) => (
                          <tr key={p.clusterId}>
                            <td style={{ fontWeight: 500 }}>{p.label}</td>
                            <td className="text-right num">{p.vol20dPct.toFixed(2)}%</td>
                            <td className="text-right num text-negative">{p.dd60dPct.toFixed(2)}%</td>
                            <td className="text-right num">{p.avgCorr.toFixed(2)}</td>
                            <td className="text-right num">
                              {mlEvaluation?.regimeCounts?.[p.clusterId] || 0}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="surface-card-dense card-pad">
                  <div className="card-header">
                    <div>
                      <h2 className="card-title">Most Unusual Historical Days (2005–2017)</h2>
                      <p className="card-subtitle">Lowest Isolation Forest decision scores</p>
                    </div>
                  </div>
                  <div className="table-scroll">
                    <table className="qf-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th className="text-right">Score</th>
                          <th className="text-right">20D Vol</th>
                          <th className="text-right">60D DD</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(mlEvaluation?.topAnomalies || []).map((a) => (
                          <tr key={a.date}>
                            <td className="mono">{a.date}</td>
                            <td className="text-right num text-negative">{a.decisionScore.toFixed(4)}</td>
                            <td className="text-right num">{a.vol20dPct.toFixed(2)}%</td>
                            <td className="text-right num">{a.dd60dPct.toFixed(2)}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>
      )}

      {/* TAB 2: HISTORICAL STRESS TESTING */}
      {activeTab === 'stress' && (
        <div>
          <section className="surface-card card-pad" style={{ marginBottom: 20 }}>
            <div className="card-header">
              <div>
                <h2 className="card-title">Select Historical Stress Window (2005–2017)</h2>
                <p className="card-subtitle">
                  Historical simulation only — does not predict future market events or modify saved portfolios
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {HISTORICAL_STRESS_EPISODES.map((ep) => (
                  <button
                    key={ep.id}
                    type="button"
                    className={`btn btn-sm ${
                      stressStart === ep.start && stressEnd === ep.end
                        ? 'btn-primary'
                        : 'btn-secondary'
                    }`}
                    onClick={() => {
                      setStressStart(ep.start);
                      setStressEnd(ep.end);
                      setStressLabel(ep.name);
                    }}
                  >
                    {ep.name}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 14, alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label htmlFor="stress-start" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  Start Date
                </label>
                <input
                  id="stress-start"
                  type="date"
                  className="input mono"
                  min="2005-02-25"
                  max="2017-11-10"
                  value={stressStart}
                  onChange={(e) => {
                    setStressStart(e.target.value);
                    setStressLabel('Custom Stress Window');
                  }}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label htmlFor="stress-end" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  End Date
                </label>
                <input
                  id="stress-end"
                  type="date"
                  className="input mono"
                  min="2005-02-25"
                  max="2017-11-10"
                  value={stressEnd}
                  onChange={(e) => {
                    setStressEnd(e.target.value);
                    setStressLabel('Custom Stress Window');
                  }}
                />
              </div>
              <div className="sample-notice">
                {selectedStress.available ? (
                  <>
                    Window: {selectedStress.start} → {selectedStress.end} ({selectedStress.tradingDays} trading days) · Recovery:{' '}
                    <strong>
                      {selectedStress.recoveryDays !== null
                        ? `${selectedStress.recoveryDays} trading days`
                        : 'Not recovered in window'}
                    </strong>
                  </>
                ) : (
                  <span style={{ color: 'var(--color-negative)' }}>
                    No overlapping historical trading days for {selectedStress.start} → {selectedStress.end}. Ensure Start Date is before End Date and at least one holding has CSV history.
                  </span>
                )}
              </div>
            </div>
          </section>

          <div className="grid-asymmetric-main">
            <div className="surface-elevated card-pad">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Stress Episode Comparison vs. SPY</h2>
                  <p className="card-subtitle">
                    Cumulative return across standard historical stress windows
                  </p>
                </div>
              </div>
              <div style={{ width: '100%', height: 290 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stressTests} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 4" vertical={false} />
                    <XAxis
                      dataKey="name"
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
                    <ReferenceLine y={0} stroke="var(--crystal-border-strong)" />
                    <Tooltip content={<ChartTooltip suffix="%" />} cursor={false} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar
                      dataKey="portfolioReturnPct"
                      name={activePortfolio.name}
                      fill="var(--chart-1)"
                      radius={[3, 3, 0, 0]}
                      activeBar={false}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="benchmarkReturnPct"
                      name="SPY Benchmark"
                      fill="var(--chart-benchmark)"
                      radius={[3, 3, 0, 0]}
                      activeBar={false}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="surface-card-dense card-pad">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Selected Window Asset Contributions</h2>
                  <p className="card-subtitle">
                    Portfolio: <strong className={selectedStress.portfolioReturnPct >= 0 ? 'text-positive' : 'text-negative'}>{formatSignedPct(selectedStress.portfolioReturnPct)}</strong> · Max DD: <strong className="text-negative">{selectedStress.maxDrawdownPct.toFixed(2)}%</strong>
                  </p>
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
                    {(selectedStress.assetContributions || []).map((c) => (
                      <tr key={c.symbol}>
                        <td className="mono" style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>
                          {c.symbol}
                        </td>
                        <td className="text-right num">{c.weightPct.toFixed(1)}%</td>
                        <td className={`text-right num ${c.assetReturnPct >= 0 ? 'text-positive' : 'text-negative'}`}>
                          {formatSignedPct(c.assetReturnPct)}
                        </td>
                        <td className={`text-right num ${c.contributionPct >= 0 ? 'text-positive' : 'text-negative'}`}>
                          {formatSignedPct(c.contributionPct)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: RISK CONTRIBUTION ANALYSIS */}
      {activeTab === 'risk-contrib' && (
        <div className="grid-asymmetric-main">
          <div className="surface-elevated card-pad">
            <div className="card-header">
              <div>
                <h2 className="card-title">Weight % vs. Risk Contribution % (2Y Aligned)</h2>
                <p className="card-subtitle">
                  Total Annualized Portfolio Volatility: <strong>{riskContribs.portfolioVolPct.toFixed(2)}%</strong>
                </p>
              </div>
            </div>
            <div style={{ width: '100%', height: 290 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={riskContribs.items} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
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
                    dataKey="weightPct"
                    name="Capital Weight %"
                    fill="var(--chart-2)"
                    radius={[3, 3, 0, 0]}
                    activeBar={false}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="riskSharePct"
                    name="Risk Share %"
                    fill="var(--chart-4)"
                    radius={[3, 3, 0, 0]}
                    activeBar={false}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="surface-card-dense card-pad">
            <div className="card-header">
              <h2 className="card-title">Marginal & Percentage Risk Table</h2>
            </div>
            <div className="table-scroll">
              <table className="qf-table">
                <thead>
                  <tr>
                    <th>Asset</th>
                    <th className="text-right">Weight</th>
                    <th className="text-right">Asset Vol</th>
                    <th className="text-right">MCTR</th>
                    <th className="text-right">Risk Share</th>
                  </tr>
                </thead>
                <tbody>
                  {riskContribs.items.map((item) => (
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: WHAT-IF SCENARIO SIMULATOR (READ-ONLY) */}
      {activeTab === 'what-if' && (
        <div>
          <div className="surface-card card-pad" style={{ marginBottom: 20 }}>
            <div className="card-header">
              <div>
                <h2 className="card-title">What-If Allocation Scenario Simulator (Hypothetical Only)</h2>
                <p className="card-subtitle">
                  Adjust investment amounts or weights to compare historical return, volatility, drawdown, and risk contributions without modifying your saved portfolio
                </p>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleResetWhatIf}>
                Reset to Saved Portfolio
              </button>
            </div>

            <div className="table-scroll">
              <table className="qf-table">
                <thead>
                  <tr>
                    <th>Metric (2Y Historical)</th>
                    <th className="text-right">Saved Portfolio</th>
                    <th className="text-right">Hypothetical Scenario</th>
                    <th className="text-right">Difference</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Total Capital</td>
                    <td className="text-right num">{formatCurrency(savedTotal)}</td>
                    <td className="text-right num">{formatCurrency(whatIfTotal)}</td>
                    <td className="text-right num text-secondary">{formatCurrency(whatIfTotal - savedTotal)}</td>
                  </tr>
                  <tr>
                    <td>Cumulative Return (2Y)</td>
                    <td className="text-right num">{formatSignedPct(analytics2Y.totalReturnPct)}</td>
                    <td className="text-right num">{formatSignedPct(whatIfAnalytics.totalReturnPct)}</td>
                    <td className="text-right num text-secondary">
                      {formatSignedPct(whatIfAnalytics.totalReturnPct - analytics2Y.totalReturnPct)}
                    </td>
                  </tr>
                  <tr>
                    <td>Annualized Volatility</td>
                    <td className="text-right num">{analytics2Y.annualizedVolPct.toFixed(2)}%</td>
                    <td className="text-right num">{whatIfAnalytics.annualizedVolPct.toFixed(2)}%</td>
                    <td className="text-right num text-secondary">
                      {(whatIfAnalytics.annualizedVolPct - analytics2Y.annualizedVolPct).toFixed(2)}%
                    </td>
                  </tr>
                  <tr>
                    <td>Maximum Drawdown</td>
                    <td className="text-right num text-negative">{analytics2Y.maxDrawdownPct.toFixed(2)}%</td>
                    <td className="text-right num text-negative">{whatIfAnalytics.maxDrawdownPct.toFixed(2)}%</td>
                    <td className="text-right num text-secondary">
                      {(whatIfAnalytics.maxDrawdownPct - analytics2Y.maxDrawdownPct).toFixed(2)}%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="surface-card-dense card-pad">
            <div className="card-header">
              <h2 className="card-title">Adjust Hypothetical Holdings & Compare Risk Share</h2>
            </div>
            <div className="desktop-table-wrap table-scroll">
              <table className="qf-table">
                <thead>
                  <tr>
                    <th>Symbol</th>
                    <th className="text-right">Saved ($)</th>
                    <th className="text-right">Scenario ($)</th>
                    <th className="text-right">Scenario Weight (%)</th>
                    <th className="text-right">Saved Risk Share</th>
                    <th className="text-right">Scenario Risk Share</th>
                  </tr>
                </thead>
                <tbody>
                  {(activePortfolio.holdings || []).map((h) => {
                    const scenAmt = Number(whatIfAmounts[h.symbol] ?? h.amount);
                    const scenWeight = whatIfTotal > 0 ? (scenAmt / whatIfTotal) * 100 : 0;
                    const savedRc = riskContribs.items.find((i) => i.symbol === h.symbol)?.riskSharePct ?? 0;
                    const scenRc = whatIfRiskContribs.items.find((i) => i.symbol === h.symbol)?.riskSharePct ?? 0;
                    return (
                      <tr key={h.symbol}>
                        <td className="mono" style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>
                          {h.symbol}
                        </td>
                        <td className="text-right num text-secondary">{formatCurrency(h.amount)}</td>
                        <td className="text-right">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            className="input num"
                            style={{ width: 112, height: 28, textAlign: 'right' }}
                            value={scenAmt}
                            onChange={(e) =>
                              setWhatIfAmounts((prev) => ({
                                ...prev,
                                [h.symbol]: Math.max(0, Number(e.target.value) || 0),
                              }))
                            }
                            aria-label={`${h.symbol} hypothetical amount`}
                          />
                        </td>
                        <td className="text-right">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="any"
                            className="input num"
                            style={{ width: 78, height: 28, textAlign: 'right' }}
                            value={Number(scenWeight.toFixed(1))}
                            onChange={(e) => handleWhatIfWeightChange(h.symbol, e.target.value)}
                            aria-label={`${h.symbol} hypothetical weight`}
                          />
                        </td>
                        <td className="text-right num text-secondary">{savedRc.toFixed(1)}%</td>
                        <td className="text-right num" style={{ fontWeight: 600 }}>{scenRc.toFixed(1)}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mobile-cards-list">
              {(activePortfolio.holdings || []).map((h) => {
                const scenAmt = Number(whatIfAmounts[h.symbol] ?? h.amount);
                const scenWeight = whatIfTotal > 0 ? (scenAmt / whatIfTotal) * 100 : 0;
                const savedRc = riskContribs.items.find((i) => i.symbol === h.symbol)?.riskSharePct ?? 0;
                const scenRc = whatIfRiskContribs.items.find((i) => i.symbol === h.symbol)?.riskSharePct ?? 0;
                return (
                  <div
                    key={h.symbol}
                    className="surface-card-secondary"
                    style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="mono" style={{ fontWeight: 700, color: 'var(--accent-primary)' }}>
                        {h.symbol}
                      </span>
                      <span className="text-secondary num" style={{ fontSize: 12 }}>
                        Saved: {formatCurrency(h.amount)}
                      </span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <div>
                        <label className="text-muted" style={{ fontSize: 11, display: 'block', marginBottom: 4 }}>
                          Scenario ($)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          className="input num"
                          style={{ width: '100%', textAlign: 'right' }}
                          value={scenAmt}
                          onChange={(e) =>
                            setWhatIfAmounts((prev) => ({
                              ...prev,
                              [h.symbol]: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          aria-label={`${h.symbol} mobile hypothetical amount`}
                        />
                      </div>
                      <div>
                        <label className="text-muted" style={{ fontSize: 11, display: 'block', marginBottom: 4 }}>
                          Weight (%)
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="any"
                          className="input num"
                          style={{ width: '100%', textAlign: 'right' }}
                          value={Number(scenWeight.toFixed(1))}
                          onChange={(e) => handleWhatIfWeightChange(h.symbol, e.target.value)}
                          aria-label={`${h.symbol} mobile hypothetical weight`}
                        />
                      </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }} className="num">
                      <span className="text-secondary">Saved Risk: {savedRc.toFixed(1)}%</span>
                      <span style={{ fontWeight: 600 }}>Scenario Risk: {scenRc.toFixed(1)}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: DATA QUALITY & REPORTS */}
      {activeTab === 'quality' && (
        <div>
          <section className="grid-3-col" style={{ marginBottom: 20 }}>
            <StatCard
              label="Dataset Health Score"
              value={`${dataQuality.overallScore}%`}
              subValue={`${dataQuality.assets.length} cleaned assets verified`}
              tone={dataQuality.overallScore === 100 ? 'positive' : 'warning'}
              highlight
            />
            <StatCard
              label="Aligned Trading Days"
              value={String(dataQuality.alignedDays)}
              subValue="2005-02-25 to 2017-11-10"
            />
            <StatCard
              label="Export Formats"
              value="CSV & Print/PDF"
              subValue="Use top-right action buttons"
            />
          </section>

          <div className="surface-card-dense card-pad">
            <div className="card-header">
              <div>
                <h2 className="card-title">23-Asset Data Quality Monitor</h2>
                <p className="card-subtitle">
                  Checks record counts, invalid OHLCV rows, duplicate dates, and missing dates vs. SPY
                </p>
              </div>
            </div>
            <div className="table-scroll">
              <table className="qf-table">
                <thead>
                  <tr>
                    <th>Symbol</th>
                    <th>Name</th>
                    <th>Date Range</th>
                    <th className="text-right">Rows</th>
                    <th className="text-right">Invalid</th>
                    <th className="text-right">Dupes</th>
                    <th className="text-right">Missing vs SPY</th>
                    <th className="text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {dataQuality.assets.map((a) => (
                    <tr key={a.symbol}>
                      <td className="mono" style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>
                        {a.symbol}
                      </td>
                      <td className="text-secondary" style={{ fontSize: 12 }}>{a.name}</td>
                      <td className="mono text-muted" style={{ fontSize: 11.5 }}>
                        {a.firstDate} → {a.lastDate}
                      </td>
                      <td className="text-right num">{a.records}</td>
                      <td className="text-right num">{a.invalidPrices}</td>
                      <td className="text-right num">{a.duplicates}</td>
                      <td className="text-right num">{a.missingVsSpy}</td>
                      <td className="text-right">
                        <span className={`badge ${a.status === 'Healthy' ? 'badge-positive' : 'badge-warning'}`}>
                          {a.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
