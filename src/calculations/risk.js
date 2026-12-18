// ==========================================================================
// Risk Metrics & Correlation Calculations
// ==========================================================================

import { alignAssetDates, computeDailyReturns, sliceRecordsByMonths } from './returns.js';

export const TRADING_DAYS_PER_YEAR = 252;
// Documented assumption: 1.00% annualized risk-free rate for 2015–2017 historical window
export const RISK_FREE_RATE_ANNUAL = 0.01;

export function computeAnnualizedVolatility(dailyReturns) {
  if (!Array.isArray(dailyReturns) || dailyReturns.length < 2) return 0;
  const n = dailyReturns.length;
  const mean = dailyReturns.reduce((s, r) => s + r, 0) / n;
  const variance =
    dailyReturns.reduce((s, r) => s + Math.pow(r - mean, 2), 0) / (n - 1);
  return Math.sqrt(variance) * Math.sqrt(TRADING_DAYS_PER_YEAR) * 100;
}

export function computeMaxDrawdown(cumulativeFactors) {
  if (!Array.isArray(cumulativeFactors) || cumulativeFactors.length === 0) return 0;
  let peak = cumulativeFactors[0];
  let maxDd = 0;
  for (let i = 0; i < cumulativeFactors.length; i++) {
    const val = cumulativeFactors[i];
    if (val > peak) peak = val;
    const dd = peak > 0 ? ((val - peak) / peak) * 100 : 0;
    if (dd < maxDd) maxDd = dd;
  }
  return maxDd;
}

export function computeSharpeRatio(dailyReturns, riskFreeAnnual = RISK_FREE_RATE_ANNUAL) {
  if (!Array.isArray(dailyReturns) || dailyReturns.length < 2) return 0;
  const n = dailyReturns.length;
  let cumFactor = 1;
  for (let i = 0; i < n; i++) {
    cumFactor *= 1 + dailyReturns[i];
  }
  const annualizedReturn =
    cumFactor > 0 ? Math.pow(cumFactor, TRADING_DAYS_PER_YEAR / n) - 1 : -1;
  const annualizedVol = computeAnnualizedVolatility(dailyReturns) / 100;
  if (annualizedVol <= 0) return 0;
  return (annualizedReturn - riskFreeAnnual) / annualizedVol;
}

/**
 * Computes pairwise Pearson correlation matrix across aligned daily returns.
 */
export function computeHistoricalCorrelationMatrix(symbols, recordsMap, monthsCount = 24) {
  if (!symbols || symbols.length === 0) return [];
  const slicedMap = {};
  const coveredSymbols = [];
  symbols.forEach((sym) => {
    const sliced = sliceRecordsByMonths(recordsMap?.[sym] || [], monthsCount);
    slicedMap[sym] = sliced;
    if (sliced.length >= 2) coveredSymbols.push(sym);
  });

  if (coveredSymbols.length === 0) {
    return symbols.map(() => symbols.map(() => null));
  }

  const { bySymbol } = alignAssetDates(slicedMap, coveredSymbols);
  const coveredSet = new Set(coveredSymbols);
  const returnsBySymbol = symbols.map((sym) =>
    coveredSet.has(sym) ? computeDailyReturns(bySymbol[sym] || []).map((d) => d.dailyReturn) : []
  );

  const means = returnsBySymbol.map((arr) =>
    arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0
  );

  return symbols.map((rowSym, i) =>
    symbols.map((colSym, j) => {
      if (!coveredSet.has(rowSym) || !coveredSet.has(colSym)) return null;
      if (i === j) return 1;
      const a = returnsBySymbol[i];
      const b = returnsBySymbol[j];
      const len = Math.min(a.length, b.length);
      if (len < 2) return null;

      let num = 0;
      let denA = 0;
      let denB = 0;
      for (let k = 0; k < len; k++) {
        const da = a[k] - means[i];
        const db = b[k] - means[j];
        num += da * db;
        denA += da * da;
        denB += db * db;
      }
      const den = Math.sqrt(denA * denB);
      return den > 0 ? Number((num / den).toFixed(2)) : 0;
    })
  );
}

/**
 * Computes portfolio concentration metrics (sorted weights, top holding,
 * Herfindahl-Hirschman Index, effective N, and asset-class breakdown).
 */
export function computePortfolioConcentration(holdings) {
  if (!Array.isArray(holdings) || holdings.length === 0) {
    return {
      sorted: [],
      topSymbol: '—',
      topWeight: 0,
      hhi: 0,
      effectiveAssets: 0,
      byClass: [],
    };
  }

  const sorted = [...holdings].sort((a, b) => b.weightPct - a.weightPct);
  const topWeight = sorted[0]?.weightPct || 0;
  const hhi = holdings.reduce((sum, h) => sum + Math.pow((h.weightPct || 0) / 100, 2), 0);
  const effectiveAssets = hhi > 0 ? 1 / hhi : 0;

  const byClass = {};
  holdings.forEach((h) => {
    const cls = h.assetClass || 'Other';
    byClass[cls] = (byClass[cls] || 0) + (h.weightPct || 0);
  });

  return {
    sorted,
    topSymbol: sorted[0]?.symbol || '—',
    topWeight: Number(topWeight.toFixed(1)),
    hhi: Number(hhi.toFixed(4)),
    effectiveAssets: Number(effectiveAssets.toFixed(2)),
    byClass: Object.entries(byClass).sort((a, b) => b[1] - a[1]),
  };
}
