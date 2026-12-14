// ==========================================================================
// Portfolio Aggregation & Historical Simulation Calculations
// Weighting assumption: Weights are derived from hypothetical investment
// amounts and applied as constant daily weights over the selected period.
// ==========================================================================

import { alignAssetDates, computeDailyReturns, sliceRecordsByMonths } from './returns.js';
import {
  computeAnnualizedVolatility,
  computeSharpeRatio,
  RISK_FREE_RATE_ANNUAL,
} from './risk.js';

export function computePortfolioTotalValue(holdings) {
  if (!Array.isArray(holdings) || holdings.length === 0) return 0;
  return holdings.reduce((sum, h) => sum + Math.max(0, Number(h.amount || 0)), 0);
}

export function computePortfolioWeights(holdings) {
  const total = computePortfolioTotalValue(holdings);
  return (holdings || []).map((h) => {
    const amount = Math.max(0, Number(h.amount || 0));
    const weightPct = total > 0 ? (amount / total) * 100 : 0;
    return {
      ...h,
      amount,
      weightPct,
    };
  });
}

/**
 * Computes aligned historical portfolio performance vs. SPY benchmark.
 */
export function computeHistoricalPortfolioAnalytics(
  portfolio,
  recordsMap,
  monthsCount = 12,
  benchmarkSymbol = 'SPY'
) {
  const weightedHoldings = computePortfolioWeights(portfolio?.holdings || []);
  const totalValue = computePortfolioTotalValue(weightedHoldings);

  if (!weightedHoldings.length || totalValue <= 0 || !recordsMap) {
    return {
      series: [],
      totalReturnPct: 0,
      benchmarkReturnPct: 0,
      lastDayReturnPct: 0,
      annualizedVolPct: 0,
      maxDrawdownPct: 0,
      sharpeRatio: 0,
      riskFreeRatePct: RISK_FREE_RATE_ANNUAL * 100,
      dateRange: null,
      tradingDays: 0,
    };
  }

  const holdingSymbols = weightedHoldings.map((h) => h.symbol);
  const allSymbols = Array.from(new Set([...holdingSymbols, benchmarkSymbol]));

  const slicedMap = {};
  allSymbols.forEach((sym) => {
    slicedMap[sym] = sliceRecordsByMonths(recordsMap[sym] || [], monthsCount);
  });

  const { dates, bySymbol } = alignAssetDates(slicedMap, allSymbols);
  if (dates.length < 2) {
    return {
      series: [],
      totalReturnPct: 0,
      benchmarkReturnPct: 0,
      lastDayReturnPct: 0,
      annualizedVolPct: 0,
      maxDrawdownPct: 0,
      sharpeRatio: 0,
      riskFreeRatePct: RISK_FREE_RATE_ANNUAL * 100,
      dateRange: null,
      tradingDays: 0,
    };
  }

  // Daily returns per symbol aligned on dates[1..N-1]
  const dailyBySymbol = {};
  allSymbols.forEach((sym) => {
    dailyBySymbol[sym] = computeDailyReturns(bySymbol[sym]);
  });

  const benchmarkDaily = dailyBySymbol[benchmarkSymbol] || [];
  const numReturnDays = dates.length - 1;

  let cumPortfolio = 1;
  let cumBenchmark = 1;
  let peakPortfolio = 1;
  let maxDrawdown = 0;
  const portfolioDailyReturns = [];

  const series = [
    {
      date: dates[0],
      portfolioCumPct: 0,
      benchmarkCumPct: 0,
      dailyReturnPct: 0,
      drawdownPct: 0,
      portfolioValue: Math.round(totalValue),
    },
  ];

  for (let i = 0; i < numReturnDays; i++) {
    let portDaily = 0;
    weightedHoldings.forEach((h) => {
      const r = dailyBySymbol[h.symbol]?.[i]?.dailyReturn ?? 0;
      portDaily += (h.weightPct / 100) * r;
    });

    const benchDaily = benchmarkDaily[i]?.dailyReturn ?? 0;
    portfolioDailyReturns.push(portDaily);

    cumPortfolio *= 1 + portDaily;
    cumBenchmark *= 1 + benchDaily;

    if (cumPortfolio > peakPortfolio) {
      peakPortfolio = cumPortfolio;
    }
    const drawdown = ((cumPortfolio - peakPortfolio) / peakPortfolio) * 100;
    if (drawdown < maxDrawdown) {
      maxDrawdown = drawdown;
    }

    series.push({
      date: dates[i + 1],
      portfolioCumPct: Number(((cumPortfolio - 1) * 100).toFixed(2)),
      benchmarkCumPct: Number(((cumBenchmark - 1) * 100).toFixed(2)),
      dailyReturnPct: Number((portDaily * 100).toFixed(2)),
      drawdownPct: Number(drawdown.toFixed(2)),
      portfolioValue: Math.round(totalValue * cumPortfolio),
    });
  }

  const lastDayReturnPct =
    portfolioDailyReturns.length > 0
      ? portfolioDailyReturns[portfolioDailyReturns.length - 1] * 100
      : 0;

  return {
    series,
    totalReturnPct: Number(((cumPortfolio - 1) * 100).toFixed(2)),
    benchmarkReturnPct: Number(((cumBenchmark - 1) * 100).toFixed(2)),
    lastDayReturnPct: Number(lastDayReturnPct.toFixed(2)),
    annualizedVolPct: Number(computeAnnualizedVolatility(portfolioDailyReturns).toFixed(2)),
    maxDrawdownPct: Number(maxDrawdown.toFixed(2)),
    sharpeRatio: Number(computeSharpeRatio(portfolioDailyReturns).toFixed(2)),
    riskFreeRatePct: RISK_FREE_RATE_ANNUAL * 100,
    dateRange: { start: dates[0], end: dates[dates.length - 1] },
    tradingDays: dates.length,
  };
}

/**
 * Computes hypothetical rebalancing plan (current vs. target weights, drift,
 * target dollar amounts, and simulated buy/sell/hold adjustments).
 */
export function computeRebalancingPlan(holdings, targetsMap = {}, totalValue = 0) {
  if (!Array.isArray(holdings) || holdings.length === 0 || totalValue <= 0) {
    return { rows: [], targetSum: 0, isBalanced: false };
  }

  const rows = holdings.map((h) => {
    const currentPct = Number(h.weightPct || 0);
    const rawTarget = targetsMap[h.symbol];
    const targetPct = rawTarget !== undefined ? Number(rawTarget) : currentPct;
    const safeTargetPct = Number.isFinite(targetPct) ? Math.max(0, Math.min(100, targetPct)) : currentPct;

    const diffPct = safeTargetPct - currentPct;
    const targetAmount = (safeTargetPct / 100) * totalValue;
    const adjustmentAmount = targetAmount - Number(h.amount || 0);

    let action = 'Hold';
    if (adjustmentAmount > 25) action = 'Buy (Sim)';
    else if (adjustmentAmount < -25) action = 'Sell (Sim)';

    return {
      ...h,
      currentPct: Number(currentPct.toFixed(1)),
      targetPct: Number(safeTargetPct.toFixed(1)),
      diffPct: Number(diffPct.toFixed(1)),
      targetAmount,
      adjustmentAmount,
      action,
    };
  });

  const targetSum = rows.reduce((sum, r) => sum + r.targetPct, 0);
  const isBalanced = Math.abs(targetSum - 100) < 0.15;

  return { rows, targetSum: Number(targetSum.toFixed(1)), isBalanced };
}
