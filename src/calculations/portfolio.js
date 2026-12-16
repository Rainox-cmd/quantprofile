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

export const MAX_HOLDINGS_COUNT = 20;
export const MAX_HOLDING_AMOUNT = 1000000000;
export const SYMBOL_REGEX = /^[A-Z0-9.-]{1,10}$/;

export function toMinorUnits(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100);
}

export function fromMinorUnits(minorUnits) {
  return Number((minorUnits / 100).toFixed(2));
}

export function round2(num) {
  return fromMinorUnits(toMinorUnits(num));
}

export function computePortfolioTotalValue(holdings) {
  if (!Array.isArray(holdings) || holdings.length === 0) return 0;
  const totalMinor = holdings.reduce(
    (sum, h) => sum + Math.max(0, toMinorUnits(h?.amount || 0)),
    0
  );
  return fromMinorUnits(totalMinor);
}

export function computePortfolioWeights(holdings) {
  const totalMinor = Array.isArray(holdings)
    ? holdings.reduce((sum, h) => sum + Math.max(0, toMinorUnits(h?.amount || 0)), 0)
    : 0;
  return (holdings || []).map((h) => {
    const minor = Math.max(0, toMinorUnits(h?.amount || 0));
    const amount = fromMinorUnits(minor);
    const weightPct = totalMinor > 0 ? (minor / totalMinor) * 100 : 0;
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
      hasHistoricalData: false,
      coveredWeightPct: 0,
      excludedSymbols: weightedHoldings.map((h) => h.symbol),
    };
  }

  const historicalHoldings = weightedHoldings.filter(
    (h) => Array.isArray(recordsMap[h.symbol]) && recordsMap[h.symbol].length >= 2
  );
  const excludedSymbols = weightedHoldings
    .filter((h) => !Array.isArray(recordsMap[h.symbol]) || recordsMap[h.symbol].length < 2)
    .map((h) => h.symbol);
  const historicalWeightSum = historicalHoldings.reduce((s, h) => s + h.weightPct, 0);
  const coveredWeightPct = round2(historicalWeightSum);

  if (!historicalHoldings.length || historicalWeightSum <= 0) {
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
      hasHistoricalData: false,
      coveredWeightPct: 0,
      excludedSymbols,
    };
  }

  const normalizedHistHoldings = historicalHoldings.map((h) => ({
    ...h,
    normWeight: h.weightPct / historicalWeightSum,
  }));

  const holdingSymbols = normalizedHistHoldings.map((h) => h.symbol);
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
      hasHistoricalData: false,
      coveredWeightPct: 0,
      excludedSymbols,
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
    normalizedHistHoldings.forEach((h) => {
      const r = dailyBySymbol[h.symbol]?.[i]?.dailyReturn ?? 0;
      portDaily += h.normWeight * r;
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
    hasHistoricalData: true,
    coveredWeightPct,
    excludedSymbols,
  };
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
 * Validates and adds a holding (built-in or custom) without altering existing holdings
 * or changing totalBudget. Defaults initial investment to 0 unless explicitly supplied.
 */
export function addHoldingToDraft(holdings, rawSymbol, rawInitialAmount = 0) {
  const list = Array.isArray(holdings) ? holdings : [];
  const symbol = String(rawSymbol || '').trim().toUpperCase();
  if (!SYMBOL_REGEX.test(symbol)) {
    return {
      holdings: list,
      error: 'Ticker symbol must be 1–10 characters using A–Z, 0–9, "." or "-".',
      added: false,
    };
  }
  if (list.some((h) => String(h.symbol || '').toUpperCase() === symbol)) {
    return {
      holdings: list,
      error: `${symbol} is already in this portfolio.`,
      added: false,
    };
  }
  if (list.length >= MAX_HOLDINGS_COUNT) {
    return {
      holdings: list,
      error: `A portfolio can hold at most ${MAX_HOLDINGS_COUNT} assets.`,
      added: false,
    };
  }

  const parsedAmt = Number(rawInitialAmount);
  if (rawInitialAmount !== '' && rawInitialAmount !== null && rawInitialAmount !== undefined) {
    if (!Number.isFinite(parsedAmt) || parsedAmt < 0 || parsedAmt > MAX_HOLDING_AMOUNT) {
      return {
        holdings: list,
        error: `Initial investment for ${symbol} must be between 0 and ${MAX_HOLDING_AMOUNT.toLocaleString()}.`,
        added: false,
      };
    }
  }

  const amount = Math.max(0, round2(Number.isFinite(parsedAmt) ? parsedAmt : 0));
  return {
    holdings: [...list, { symbol, amount }],
    error: null,
    added: true,
    symbol,
    amount,
  };
}

/**
 * Removes a holding without modifying remaining holdings or totalBudget.
 */
export function removeHoldingFromDraft(holdings, symbol) {
  const target = String(symbol || '').trim().toUpperCase();
  return (Array.isArray(holdings) ? holdings : []).filter(
    (h) => String(h.symbol || '').trim().toUpperCase() !== target
  );
}

/**
 * Computes portfolio budget summary & per-asset budget capacity using integer minor units.
 * Formula: allocationPct = assetInvestment / totalBudget * 100
 */
export function computePortfolioBudgetSummary(holdings, totalBudget = 0) {
  const budgetMinor = Math.max(0, toMinorUnits(totalBudget));
  const budget = fromMinorUnits(budgetMinor);
  const list = Array.isArray(holdings) ? holdings : [];

  const holdingMinors = list.map((h) => Math.max(0, toMinorUnits(h?.amount || 0)));
  const allocatedMinor = holdingMinors.reduce((sum, m) => sum + m, 0);
  const remainingMinor = budgetMinor - allocatedMinor;

  const allocatedAmount = fromMinorUnits(allocatedMinor);
  const remainingBudget = fromMinorUnits(remainingMinor);
  const isOverBudget = allocatedMinor > budgetMinor;
  const isComplete = budgetMinor > 0 && remainingMinor === 0;
  const hasZeroHoldings = holdingMinors.some((m) => m === 0);

  const allocatedPct = isComplete
    ? 100
    : budgetMinor > 0
    ? round2((allocatedMinor / budgetMinor) * 100)
    : 0;
  const availablePct = isComplete || isOverBudget ? 0 : round2(Math.max(0, 100 - allocatedPct));

  const rawAmounts = holdingMinors.map((m) => fromMinorUnits(m));
  const normalizedPcts =
    isComplete && allocatedMinor > 0 ? normalizePercentagesLargestRemainder(rawAmounts, 2) : null;

  const items = list.map((h, idx) => {
    const amount = rawAmounts[idx];
    const allocationPct = normalizedPcts
      ? normalizedPcts[idx]
      : budgetMinor > 0
      ? round2((holdingMinors[idx] / budgetMinor) * 100)
      : 0;
    const maxAdditionalMinor = Math.max(0, remainingMinor);
    const maxAdditional = fromMinorUnits(maxAdditionalMinor);
    const maxAllowedAmount = fromMinorUnits(holdingMinors[idx] + maxAdditionalMinor);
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
    hasZeroHoldings,
    items,
  };
}

/**
 * Authoritative draft validation for Portfolio Builder based on underlying monetary
 * minor units, never rounded display percentages.
 */
export function validatePortfolioDraft({ name, holdings, totalBudget }) {
  const summary = computePortfolioBudgetSummary(holdings, totalBudget);
  const list = Array.isArray(holdings) ? holdings : [];
  const errors = [];
  const warnings = [];

  if (!String(name || '').trim()) {
    errors.push('Portfolio name is required.');
  } else if (String(name || '').trim().length > 100) {
    errors.push('Portfolio name must be 100 characters or fewer.');
  }

  if (summary.totalBudget <= 0) {
    errors.push('Total portfolio budget must be greater than $0.');
  }

  if (list.length === 0) {
    errors.push('Add at least one asset to save the portfolio.');
  } else if (list.length > MAX_HOLDINGS_COUNT) {
    errors.push(`Portfolio cannot contain more than ${MAX_HOLDINGS_COUNT} holdings.`);
  }

  const seen = new Set();
  list.forEach((h) => {
    const sym = String(h?.symbol || '').trim().toUpperCase();
    if (!SYMBOL_REGEX.test(sym)) {
      errors.push(`Invalid ticker symbol: ${sym || 'unknown'}.`);
    } else if (seen.has(sym)) {
      errors.push(`Duplicate holding symbol: ${sym}.`);
    }
    seen.add(sym);

    const amt = Number(h?.amount);
    if (!Number.isFinite(amt) || amt < 0 || amt > MAX_HOLDING_AMOUNT) {
      errors.push(`Invalid investment amount for ${sym || 'holding'}.`);
    }
  });

  if (summary.isOverBudget) {
    errors.push(
      `Total allocated investment exceeds your portfolio budget by ${fromMinorUnits(
        toMinorUnits(summary.allocatedAmount) - toMinorUnits(summary.totalBudget)
      ).toLocaleString()}. Reduce holding amounts or increase your budget.`
    );
  }

  if (summary.hasZeroHoldings) {
    errors.push(
      'One or more holdings currently have a $0 investment amount. Assign an amount, click Equal Weight (100%), or remove $0 holdings before saving.'
    );
  }

  if (!summary.isOverBudget && summary.remainingBudget > 0 && list.length > 0) {
    warnings.push(
      `${summary.availablePct.toFixed(2)}% of your portfolio budget remains unallocated.`
    );
  }

  return {
    budgetSummary: summary,
    errors,
    warnings,
    canSave: errors.length === 0,
  };
}

/**
 * Builds the normalized payload for Cloud Firestore persistence from validated draft state.
 */
export function buildSaveablePortfolioPayload({ id, name, description, holdings }) {
  const list = Array.isArray(holdings) ? holdings : [];
  const cleanHoldings = list.map((h) => ({
    symbol: String(h.symbol || '').trim().toUpperCase(),
    amount: round2(h.amount),
  }));
  const targetPcts = normalizePercentagesLargestRemainder(
    cleanHoldings.map((h) => h.amount),
    1
  );
  return {
    id,
    name: String(name || '').trim(),
    description: String(description || '').trim(),
    isSample: false,
    holdings: cleanHoldings.map((h, idx) => ({
      symbol: h.symbol,
      amount: h.amount,
      targetPct: targetPcts[idx],
    })),
  };
}

/**
 * Updates a single asset by investment amount without modifying any other asset.
 * Prevents total allocated amount from exceeding totalBudget.
 */
export function updateHoldingByAmount(holdings, symbol, rawAmount, totalBudget) {
  const budgetMinor = Math.max(0, toMinorUnits(totalBudget));
  const budget = fromMinorUnits(budgetMinor);
  const parsed = Number(rawAmount);
  const cleanMinor = Math.max(
    0,
    toMinorUnits(Number.isFinite(parsed) ? Math.min(parsed, MAX_HOLDING_AMOUNT) : 0)
  );

  const otherMinor = (holdings || [])
    .filter((h) => h.symbol !== symbol)
    .reduce((sum, h) => sum + Math.max(0, toMinorUnits(h?.amount || 0)), 0);
  const maxMinor = Math.max(0, budgetMinor - otherMinor);
  const exceedsBudget = cleanMinor > maxMinor;
  const excessAmount = exceedsBudget ? fromMinorUnits(cleanMinor - maxMinor) : 0;
  const appliedAmount = fromMinorUnits(exceedsBudget ? maxMinor : cleanMinor);

  const nextHoldings = (holdings || []).map((h) =>
    h.symbol === symbol ? { ...h, amount: appliedAmount } : h
  );

  return {
    holdings: nextHoldings,
    budgetSummary: computePortfolioBudgetSummary(nextHoldings, budget),
    exceedsBudget,
    excessAmount,
    maxForAsset: fromMinorUnits(maxMinor),
  };
}

/**
 * Updates a single asset by target allocation percentage without modifying other assets.
 * Formula: assetInvestment = totalBudget * targetPct / 100
 */
export function updateHoldingByTargetPct(holdings, symbol, rawPct, totalBudget) {
  const budgetMinor = Math.max(0, toMinorUnits(totalBudget));
  const budget = fromMinorUnits(budgetMinor);
  const parsedPct = Number(rawPct);
  const cleanPct = Math.max(0, Number.isFinite(parsedPct) ? parsedPct : 0);

  const otherMinor = (holdings || [])
    .filter((h) => h.symbol !== symbol)
    .reduce((sum, h) => sum + Math.max(0, toMinorUnits(h?.amount || 0)), 0);
  const maxMinor = Math.max(0, budgetMinor - otherMinor);
  const maxForAsset = fromMinorUnits(maxMinor);
  const maxPctForAsset = budgetMinor > 0 ? round2((maxMinor / budgetMinor) * 100) : 0;

  const requestedMinor = Math.round((budgetMinor * cleanPct) / 100);
  const exceedsBudget = cleanPct > 100 + 0.001 || requestedMinor > maxMinor;
  const excessAmount = exceedsBudget ? fromMinorUnits(requestedMinor - maxMinor) : 0;
  const appliedAmount = fromMinorUnits(exceedsBudget ? maxMinor : requestedMinor);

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
