// ==========================================================================
// Stage 2 Quantitative Modules:
// 1. Historical Stress Testing
// 2. Risk Contribution Analysis (MCTR & % Risk Share)
// 3. What-If Portfolio Simulator (Read-Only)
// 4. Data Quality Monitoring
// ==========================================================================

import { alignAssetDates, computeDailyReturns, sliceRecordsByMonths } from './returns.js';
import { computePortfolioWeights, computePortfolioTotalValue } from './portfolio.js';
import { computeAnnualizedVolatility, computeMaxDrawdown, TRADING_DAYS_PER_YEAR } from './risk.js';

export const HISTORICAL_STRESS_EPISODES = [
  {
    id: 'gfc-2008',
    name: '2008–2009 Global Financial Crisis',
    start: '2008-09-02',
    end: '2009-03-09',
    description: 'Lehman collapse through March 2009 market trough',
  },
  {
    id: 'euro-2011',
    name: '2011 US Downgrade & Eurozone Stress',
    start: '2011-05-02',
    end: '2011-10-03',
    description: 'Sovereign debt crisis and S&P US credit downgrade',
  },
  {
    id: 'china-2015',
    name: '2015–2016 China & Energy Drawdown',
    start: '2015-05-21',
    end: '2016-02-11',
    description: 'Commodity slump and global equity selloff',
  },
];

export function computeCustomHistoricalStressTest(
  portfolio,
  recordsMap,
  startDate,
  endDate,
  benchmarkSymbol = 'SPY',
  label = 'Custom Stress Window'
) {
  const weighted = computePortfolioWeights(portfolio?.holdings || []).filter(
    (h) => Array.isArray(recordsMap?.[h.symbol]) && recordsMap[h.symbol].length >= 2
  );
  const totalValue = computePortfolioTotalValue(weighted);
  const coveredHoldings = computePortfolioWeights(weighted);
  if (!weighted.length || totalValue <= 0 || !recordsMap) {
    return {
      name: label,
      start: startDate,
      end: endDate,
      available: false,
      portfolioReturnPct: 0,
      benchmarkReturnPct: 0,
      maxDrawdownPct: 0,
      annualizedVolPct: 0,
      recoveryDays: null,
      tradingDays: 0,
      assetContributions: [],
    };
  }

  const allSymbols = Array.from(new Set([...coveredHoldings.map((h) => h.symbol), benchmarkSymbol]));
  const { dates, bySymbol } = alignAssetDates(recordsMap, allSymbols);
  const indices = [];
  for (let i = 0; i < dates.length; i++) {
    if (dates[i] >= startDate && dates[i] <= endDate) indices.push(i);
  }

  if (indices.length < 2) {
    return {
      name: label,
      start: startDate,
      end: endDate,
      available: false,
      portfolioReturnPct: 0,
      benchmarkReturnPct: 0,
      maxDrawdownPct: 0,
      annualizedVolPct: 0,
      recoveryDays: null,
      tradingDays: indices.length,
      assetContributions: [],
    };
  }

  const first = indices[0];
  const last = indices[indices.length - 1];
  const portDaily = [];
  const cumFactors = [1];
  let cumPort = 1;
  let cumBench = 1;

  for (let k = first + 1; k <= last; k++) {
    let rPort = 0;
    coveredHoldings.forEach((h) => {
      const prevC = bySymbol[h.symbol][k - 1].close;
      const currC = bySymbol[h.symbol][k].close;
      const r = prevC > 0 ? (currC - prevC) / prevC : 0;
      rPort += (h.weightPct / 100) * r;
    });
    const benchArr = bySymbol[benchmarkSymbol];
    const bPrev = benchArr?.[k - 1]?.close ?? 0;
    const bCurr = benchArr?.[k]?.close ?? 0;
    const rBench = bPrev > 0 ? (bCurr - bPrev) / bPrev : 0;

    portDaily.push(rPort);
    cumPort *= 1 + rPort;
    cumBench *= 1 + rBench;
    cumFactors.push(cumPort);
  }

  // Recovery period: trading days from max drawdown trough back to prior peak
  let peak = cumFactors[0];
  let peakIdx = 0;
  let troughIdx = 0;
  let maxDd = 0;
  for (let i = 1; i < cumFactors.length; i++) {
    if (cumFactors[i] > peak) {
      peak = cumFactors[i];
      peakIdx = i;
    }
    const dd = (cumFactors[i] - peak) / peak;
    if (dd < maxDd) {
      maxDd = dd;
      troughIdx = i;
    }
  }
  let recoveryDays = null;
  if (maxDd < 0) {
    const preTroughPeak = Math.max(...cumFactors.slice(0, troughIdx + 1));
    for (let i = troughIdx + 1; i < cumFactors.length; i++) {
      if (cumFactors[i] >= preTroughPeak) {
        recoveryDays = i - troughIdx;
        break;
      }
    }
  } else {
    recoveryDays = 0;
  }

  // Asset-level return & weighted contribution over the stress window
  const assetContributions = coveredHoldings.map((h) => {
    const cStart = bySymbol[h.symbol][first].close;
    const cEnd = bySymbol[h.symbol][last].close;
    const assetReturnPct = cStart > 0 ? ((cEnd - cStart) / cStart) * 100 : 0;
    const contributionPct = (h.weightPct / 100) * assetReturnPct;
    return {
      symbol: h.symbol,
      weightPct: Number(h.weightPct.toFixed(1)),
      assetReturnPct: Number(assetReturnPct.toFixed(2)),
      contributionPct: Number(contributionPct.toFixed(2)),
    };
  });

  return {
    name: label,
    start: dates[first],
    end: dates[last],
    available: true,
    tradingDays: indices.length,
    portfolioReturnPct: Number(((cumPort - 1) * 100).toFixed(2)),
    benchmarkReturnPct: Number(((cumBench - 1) * 100).toFixed(2)),
    maxDrawdownPct: Number(computeMaxDrawdown(cumFactors).toFixed(2)),
    annualizedVolPct: Number(computeAnnualizedVolatility(portDaily).toFixed(2)),
    recoveryDays,
    simulatedLossDollar: Math.round(totalValue * (cumPort - 1)),
    assetContributions,
  };
}

export function computeHistoricalStressTests(portfolio, recordsMap, benchmarkSymbol = 'SPY') {
  if (!portfolio?.holdings?.length || !recordsMap) return [];
  return HISTORICAL_STRESS_EPISODES.map((ep) => ({
    id: ep.id,
    description: ep.description,
    ...computeCustomHistoricalStressTest(
      portfolio,
      recordsMap,
      ep.start,
      ep.end,
      benchmarkSymbol,
      ep.name
    ),
  }));
}

/**
 * Computes Marginal Contribution to Risk (MCTR) and % Risk Contribution
 * using the sample covariance matrix of aligned daily returns.
 */
export function computeRiskContributions(portfolio, recordsMap, monthsCount = 24) {
  const weighted = computePortfolioWeights(portfolio?.holdings || []).filter(
    (h) => Array.isArray(recordsMap?.[h.symbol]) && recordsMap[h.symbol].length >= 2
  );
  const totalValue = computePortfolioTotalValue(weighted);
  const coveredHoldings = computePortfolioWeights(weighted);
  if (!weighted.length || totalValue <= 0 || !recordsMap) return { items: [], portfolioVolPct: 0 };

  const symbols = coveredHoldings.map((h) => h.symbol);
  const sliced = {};
  symbols.forEach((s) => {
    sliced[s] = sliceRecordsByMonths(recordsMap[s] || [], monthsCount);
  });

  const { bySymbol } = alignAssetDates(sliced, symbols);
  const returnsBySym = symbols.map((s) =>
    computeDailyReturns(bySymbol[s] || []).map((d) => d.dailyReturn)
  );
  const nDays = returnsBySym[0]?.length || 0;
  if (nDays < 2) return { items: [], portfolioVolPct: 0 };

  const n = symbols.length;
  const means = returnsBySym.map((arr) => arr.reduce((a, b) => a + b, 0) / nDays);

  // Annualized covariance matrix
  const cov = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      let s = 0;
      for (let k = 0; k < nDays; k++) {
        s += (returnsBySym[i][k] - means[i]) * (returnsBySym[j][k] - means[j]);
      }
      const val = (s / (nDays - 1)) * TRADING_DAYS_PER_YEAR;
      cov[i][j] = val;
      cov[j][i] = val;
    }
  }

  const w = coveredHoldings.map((h) => h.weightPct / 100);
  const sigmaW = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      sigmaW[i] += cov[i][j] * w[j];
    }
  }

  let portVar = 0;
  for (let i = 0; i < n; i++) portVar += w[i] * sigmaW[i];
  const portVol = Math.sqrt(Math.max(0, portVar));

  const items = coveredHoldings.map((h, i) => {
    const assetVolPct = Math.sqrt(Math.max(0, cov[i][i])) * 100;
    const mctrPct = portVol > 0 ? (sigmaW[i] / portVol) * 100 : 0;
    const riskContribAbs = w[i] * mctrPct;
    const riskSharePct = portVol > 0 ? (riskContribAbs / (portVol * 100)) * 100 : 0;
    const hhiSharePct = Number((Math.pow(w[i], 2) * 100).toFixed(2));
    return {
      symbol: h.symbol,
      weightPct: Number(h.weightPct.toFixed(1)),
      assetVolPct: Number(assetVolPct.toFixed(2)),
      mctrPct: Number(mctrPct.toFixed(2)),
      riskSharePct: Number(riskSharePct.toFixed(1)),
      hhiSharePct,
    };
  });

  return {
    items,
    portfolioVolPct: Number((portVol * 100).toFixed(2)),
  };
}

/**
 * Strictly read-only What-If Shock Simulator.
 */
export function computeWhatIfSimulation(portfolio, shocksPctMap = {}) {
  const weighted = computePortfolioWeights(portfolio?.holdings || []);
  const baseTotal = computePortfolioTotalValue(weighted);
  if (!weighted.length || baseTotal <= 0) {
    return { rows: [], baseTotal: 0, shockedTotal: 0, totalImpactDollar: 0, totalImpactPct: 0 };
  }

  let shockedTotal = 0;
  const prelim = weighted.map((h) => {
    const shockPct = Number(shocksPctMap[h.symbol] ?? 0);
    const postValue = Math.max(0, h.amount * (1 + shockPct / 100));
    shockedTotal += postValue;
    return {
      ...h,
      shockPct,
      preValue: h.amount,
      postValue: Math.round(postValue),
      diffDollar: Math.round(postValue - h.amount),
    };
  });

  const rows = prelim.map((r) => ({
    ...r,
    preWeightPct: Number(r.weightPct.toFixed(1)),
    postWeightPct: shockedTotal > 0 ? Number(((r.postValue / shockedTotal) * 100).toFixed(1)) : 0,
  }));

  const totalImpactDollar = Math.round(shockedTotal - baseTotal);
  const totalImpactPct = baseTotal > 0 ? Number(((totalImpactDollar / baseTotal) * 100).toFixed(2)) : 0;

  return {
    rows,
    baseTotal: Math.round(baseTotal),
    shockedTotal: Math.round(shockedTotal),
    totalImpactDollar,
    totalImpactPct,
  };
}

/**
 * Inspects loaded CSV records for completeness, date range, and alignment vs SPY.
 */
export function computeDataQualityReport(recordsMap, metadata) {
  if (!recordsMap) return { assets: [], overallScore: 0, alignedDays: 0 };

  const spyDates = new Set((recordsMap.SPY || []).map((r) => r.date));
  const metaList = metadata?.assets || Object.keys(recordsMap).map((s) => ({ symbol: s, name: s }));

  let validAssets = 0;
  const assets = metaList.map((m) => {
    const recs = recordsMap[m.symbol] || [];
    const seen = new Set();
    let invalidPrices = 0;
    let duplicates = 0;
    let missingVsSpy = 0;

    recs.forEach((r) => {
      if (seen.has(r.date)) duplicates++;
      seen.add(r.date);
      if (r.close <= 0 || r.open <= 0 || r.high <= 0 || r.low <= 0 || r.volume < 0) invalidPrices++;
    });

    spyDates.forEach((d) => {
      if (!seen.has(d)) missingVsSpy++;
    });

    const isHealthy = recs.length > 0 && invalidPrices === 0 && duplicates === 0 && missingVsSpy === 0;
    if (isHealthy) validAssets++;

    return {
      symbol: m.symbol,
      name: m.name || m.symbol,
      records: recs.length,
      firstDate: recs[0]?.date || '—',
      lastDate: recs[recs.length - 1]?.date || '—',
      invalidPrices,
      duplicates,
      missingVsSpy,
      status: isHealthy ? 'Healthy' : 'Check',
    };
  });

  const overallScore = assets.length > 0 ? Math.round((validAssets / assets.length) * 100) : 0;
  return {
    assets,
    overallScore,
    alignedDays: spyDates.size,
  };
}
