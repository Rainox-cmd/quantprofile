// ==========================================================================
// Portfolio Aggregation & Historical Simulation Calculations
// Weighting assumption: Weights are derived from hypothetical investment
// amounts and applied as constant daily weights over the selected period.
// ==========================================================================

import {
  alignAssetDates,
  computeAssetCumulativeReturn,
  computeDailyReturns,
  sliceRecordsByMonths,
} from './returns.js';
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

function round2(num) {
  return Math.round((Number(num || 0) + Number.EPSILON) * 100) / 100;
}

/**
 * Distributes a monetary total across weights using the Largest-Remainder
 * (Hamilton) method in integer minor units (cents/paise), guaranteeing that
 * the returned amounts sum exactly to round2(totalAmount).
 */
export function distributeAmountLargestRemainder(totalAmount, weights) {
  const list = Array.isArray(weights) ? weights : [];
  if (list.length === 0) return [];
  const totalMinor = Math.max(0, Math.round((Number(totalAmount || 0) + Number.EPSILON) * 100));
  const cleanWeights = list.map((w) => Math.max(0, Number(w || 0)));
  const weightSum = cleanWeights.reduce((s, w) => s + w, 0);
  if (totalMinor === 0 || weightSum <= 0) {
    return cleanWeights.map(() => 0);
  }

  const exact = cleanWeights.map((w) => (totalMinor * w) / weightSum);
  const floors = exact.map((val) => Math.floor(val));
  let remainder = totalMinor - floors.reduce((s, v) => s + v, 0);

  const order = exact
    .map((val, idx) => ({ idx, frac: val - floors[idx] }))
    .sort((a, b) => b.frac - a.frac || a.idx - b.idx);

  for (let i = 0; i < remainder; i++) {
    floors[order[i % order.length].idx] += 1;
  }

  return floors.map((m) => m / 100);
}

/**
 * Normalizes positive values into percentages rounded to `decimals` places
 * using the Largest-Remainder method so the sum equals exactly 100.0%.
 */
export function normalizePercentagesLargestRemainder(values, decimals = 1) {
  const list = Array.isArray(values) ? values : [];
  if (list.length === 0) return [];
  const factor = Math.pow(10, decimals);
  const totalUnits = 100 * factor;
  const clean = list.map((v) => Math.max(0, Number(v || 0)));
  const sum = clean.reduce((s, v) => s + v, 0);
  if (sum <= 0) return clean.map(() => 0);

  const exact = clean.map((v) => (totalUnits * v) / sum);
  const floors = exact.map((val) => Math.floor(val));
  let remainder = totalUnits - floors.reduce((s, v) => s + v, 0);

  const order = exact
    .map((val, idx) => ({ idx, frac: val - floors[idx] }))
    .sort((a, b) => b.frac - a.frac || a.idx - b.idx);

  for (let i = 0; i < remainder; i++) {
    floors[order[i % order.length].idx] += 1;
  }

  return floors.map((u) => u / factor);
}

/**
 * Equalizes all holdings across totalBudget using exact minor-unit
 * largest-remainder distribution so sum(amounts) === round2(totalBudget).
 */
export function equalizeHoldingsToBudget(holdings, totalBudget) {
  const list = Array.isArray(holdings) ? holdings : [];
  if (list.length === 0) return [];
  const amounts = distributeAmountLargestRemainder(
    totalBudget,
    list.map(() => 1)
  );
  return list.map((h, idx) => ({ ...h, amount: amounts[idx] }));
}

/**
 * Computes portfolio budget summary & per-asset budget capacity.
 * Formula: allocationPct = assetInvestment / totalBudget * 100
 */
export function computePortfolioBudgetSummary(holdings, totalBudget = 0) {
  const budget = Math.max(0, round2(totalBudget));
  const list = Array.isArray(holdings) ? holdings : [];
  const allocatedAmount = round2(
    list.reduce((sum, h) => sum + Math.max(0, Number(h.amount || 0)), 0)
  );
  const rawRemaining = round2(budget - allocatedAmount);
  const remainingBudget = Math.abs(rawRemaining) < 0.005 ? 0 : rawRemaining;
  const isOverBudget = allocatedAmount > budget + 0.01;
  const isComplete = budget > 0 && Math.abs(remainingBudget) <= 0.01;

  const allocatedPct = isComplete
    ? 100
    : budget > 0
    ? round2((allocatedAmount / budget) * 100)
    : 0;
  const availablePct = isComplete ? 0 : round2(Math.max(0, 100 - allocatedPct));

  const rawAmounts = list.map((h) => Math.max(0, round2(h.amount)));
  const normalizedPcts = isComplete
    ? normalizePercentagesLargestRemainder(rawAmounts, 2)
    : null;

  const items = list.map((h, idx) => {
    const amount = rawAmounts[idx];
    const allocationPct = normalizedPcts
      ? normalizedPcts[idx]
      : budget > 0
      ? round2((amount / budget) * 100)
      : 0;
    const maxAdditional = round2(Math.max(0, remainingBudget));
    const maxAllowedAmount = round2(amount + maxAdditional);
    return {
      ...h,
      amount,
      allocationPct,
      maxAdditional,
      maxAllowedAmount,
    };
  });

  return {
    totalBudget: budget,
    allocatedAmount,
    remainingBudget,
    allocatedPct,
    availablePct,
    isOverBudget,
    isComplete,
    items,
  };
}

/**
 * Updates a single asset by investment amount without modifying any other asset.
 * Prevents total allocated amount from exceeding totalBudget.
 */
export function updateHoldingByAmount(holdings, symbol, rawAmount, totalBudget) {
  const budget = Math.max(0, round2(totalBudget));
  const cleanAmount = Math.max(0, round2(Number.isFinite(Number(rawAmount)) ? Number(rawAmount) : 0));

  const otherAllocated = round2(
    (holdings || [])
      .filter((h) => h.symbol !== symbol)
      .reduce((sum, h) => sum + Math.max(0, Number(h.amount || 0)), 0)
  );
  const maxForAsset = round2(Math.max(0, budget - otherAllocated));
  const exceedsBudget = cleanAmount > maxForAsset + 0.01;
  const excessAmount = exceedsBudget ? round2(cleanAmount - maxForAsset) : 0;
  const appliedAmount = exceedsBudget ? maxForAsset : cleanAmount;

  const nextHoldings = (holdings || []).map((h) =>
    h.symbol === symbol ? { ...h, amount: appliedAmount } : h
  );

  return {
    holdings: nextHoldings,
    budgetSummary: computePortfolioBudgetSummary(nextHoldings, budget),
    exceedsBudget,
    excessAmount,
    maxForAsset,
  };
}

/**
 * Updates a single asset by target allocation percentage without modifying other assets.
 * Formula: assetInvestment = totalBudget * targetPct / 100
 */
export function updateHoldingByTargetPct(holdings, symbol, rawPct, totalBudget) {
  const budget = Math.max(0, round2(totalBudget));
  const cleanPct = Math.max(0, round2(Number.isFinite(Number(rawPct)) ? Number(rawPct) : 0));

  const otherAllocated = round2(
    (holdings || [])
      .filter((h) => h.symbol !== symbol)
      .reduce((sum, h) => sum + Math.max(0, Number(h.amount || 0)), 0)
  );
  const maxForAsset = round2(Math.max(0, budget - otherAllocated));
  const maxPctForAsset = budget > 0 ? round2((maxForAsset / budget) * 100) : 0;

  const requestedAmount = round2((budget * cleanPct) / 100);
  const exceedsBudget = cleanPct > 100 + 0.01 || requestedAmount > maxForAsset + 0.01;
  const excessAmount = exceedsBudget ? round2(requestedAmount - maxForAsset) : 0;
  const appliedAmount = exceedsBudget ? maxForAsset : requestedAmount;

  const nextHoldings = (holdings || []).map((h) =>
    h.symbol === symbol ? { ...h, amount: appliedAmount } : h
  );

  return {
    holdings: nextHoldings,
    budgetSummary: computePortfolioBudgetSummary(nextHoldings, budget),
    exceedsBudget,
    excessAmount,
    maxForAsset,
    maxPctForAsset,
  };
}

/**
 * Computes current simulated market values per holding based on historical cumulative return
 * over the selected window, preserving initial investment amounts separately.
 */
export function computeSimulatedHoldingValues(holdings, recordsMap, monthsCount = 12) {
  if (!Array.isArray(holdings) || holdings.length === 0) {
    return { valuesMap: {}, totalCurrentValue: 0 };
  }

  const valuesMap = {};
  let totalCurrentValue = 0;

  holdings.forEach((h) => {
    const initial = Math.max(0, Number(h.amount || 0));
    const recs = recordsMap?.[h.symbol];
    let currentValue = initial;
    let periodReturnPct = 0;

    if (Array.isArray(recs) && recs.length >= 2) {
      const res = computeAssetCumulativeReturn(recs, monthsCount);
      periodReturnPct = res.cumReturnPct;
      currentValue = round2(initial * (1 + periodReturnPct / 100));
    }

    valuesMap[h.symbol] = {
      initialAmount: initial,
      currentValue,
      periodReturnPct,
    };
    totalCurrentValue += currentValue;
  });

  return { valuesMap, totalCurrentValue: round2(totalCurrentValue) };
}

/**
 * Computes hypothetical rebalancing plan comparing Actual Allocation (from current
 * simulated values) against Target Allocation, returning drift and simulated adjustments.
 */
export function computeRebalancingPlan(
  holdings,
  targetsMap = {},
  totalValue = 0,
  simulatedValuesMap = null
) {
  if (!Array.isArray(holdings) || holdings.length === 0 || totalValue <= 0) {
    return { rows: [], targetSum: 0, isBalanced: false, hasDrift: false };
  }

  const rows = holdings.map((h) => {
    const sim = simulatedValuesMap?.[h.symbol];
    const currentValue = sim ? Number(sim.currentValue) : Number(h.amount || 0);
    const actualPct = totalValue > 0 ? (currentValue / totalValue) * 100 : Number(h.weightPct || 0);

    const rawTarget = targetsMap[h.symbol];
    const targetPct = rawTarget !== undefined ? Number(rawTarget) : actualPct;
    const safeTargetPct = Number.isFinite(targetPct)
      ? Math.max(0, Math.min(100, targetPct))
      : actualPct;

    // Drift = Actual Allocation - Target Allocation
    const driftPct = actualPct - safeTargetPct;
    const targetAmount = (safeTargetPct / 100) * totalValue;
    const adjustmentAmount = targetAmount - currentValue;

    let action = 'On Target';
    let directionText = 'No adjustment needed';
    if (adjustmentAmount > 25) {
      action = 'Add (Sim)';
      directionText = 'Hypothetical addition';
    } else if (adjustmentAmount < -25) {
      action = 'Reduce (Sim)';
      directionText = 'Hypothetical reduction';
    }

    return {
      ...h,
      initialAmount: Number(h.amount || 0),
      currentValue: round2(currentValue),
      currentPct: Number(actualPct.toFixed(1)),
      targetPct: Number(safeTargetPct.toFixed(1)),
      diffPct: Number(driftPct.toFixed(1)),
      targetAmount: round2(targetAmount),
      adjustmentAmount: round2(adjustmentAmount),
      action,
      directionText,
    };
  });

  const targetSum = rows.reduce((sum, r) => sum + r.targetPct, 0);
  const isBalanced = Math.abs(targetSum - 100) < 0.15;
  const hasDrift = rows.some((r) => Math.abs(r.diffPct) >= 0.2);

  return {
    rows,
    targetSum: Number(targetSum.toFixed(1)),
    isBalanced,
    hasDrift,
  };
}
