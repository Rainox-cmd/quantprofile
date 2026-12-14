// ==========================================================================
// Financial & Portfolio Calculator Functions
// Reuses existing portfolio & risk calculation modules where applicable.
// ==========================================================================

import {
  computePortfolioBudgetSummary,
  computePortfolioTotalValue,
  computeRebalancingPlan,
} from '../portfolio.js';
import {
  computeAnnualizedVolatility,
  computeMaxDrawdown,
  computeSharpeRatio,
} from '../risk.js';
import { cleanFloat } from './formatting.js';

// Re-export existing portfolio/risk helpers so calculator & UI share one source of truth
export {
  computePortfolioBudgetSummary,
  computePortfolioTotalValue,
  computeRebalancingPlan,
  computeAnnualizedVolatility,
  computeMaxDrawdown,
  computeSharpeRatio,
};

// --- Allocation Calculations ---

export function amountToAllocationPct(amount, totalBudget) {
  if (totalBudget <= 0) throw new Error('Total budget must be greater than 0.');
  return cleanFloat((amount / totalBudget) * 100);
}

export function allocationPctToAmount(targetPct, totalBudget) {
  if (totalBudget < 0) throw new Error('Total budget cannot be negative.');
  return cleanFloat((totalBudget * targetPct) / 100);
}

export function remainingBudget(totalBudget, allocatedAmount) {
  return cleanFloat(totalBudget - allocatedAmount);
}

export function unallocatedPct(totalBudget, allocatedAmount) {
  if (totalBudget <= 0) throw new Error('Total budget must be greater than 0.');
  return cleanFloat(Math.max(0, 100 - (allocatedAmount / totalBudget) * 100));
}

export function allocationDifference(actualPct, targetPct) {
  return cleanFloat(actualPct - targetPct);
}

export function redistributePercentages(weights, targetTotal = 100) {
  if (!Array.isArray(weights) || weights.length === 0) {
    throw new Error('At least one weight is required for redistribution.');
  }
  const sumWeights = weights.reduce((s, w) => s + Math.max(0, Number(w || 0)), 0);
  if (sumWeights <= 0) throw new Error('Sum of weights must be greater than 0.');
  return weights.map((w) => cleanFloat((Math.max(0, Number(w || 0)) / sumWeights) * targetTotal));
}

// --- Return Calculations ---

export function absoluteReturn(initialValue, endingValue) {
  return cleanFloat(endingValue - initialValue);
}

export function percentageReturn(initialValue, endingValue) {
  if (initialValue === 0) throw new Error('Initial value cannot be zero for percentage return.');
  return cleanFloat(((endingValue - initialValue) / initialValue) * 100);
}

export function cumulativeReturnPct(periodReturnsPct) {
  if (!Array.isArray(periodReturnsPct) || periodReturnsPct.length === 0) {
    throw new Error('At least one period return (%) is required.');
  }
  let factor = 1;
  for (const r of periodReturnsPct) {
    factor *= 1 + Number(r) / 100;
  }
  return cleanFloat((factor - 1) * 100);
}

/**
 * Compound Annual Growth Rate (CAGR).
 * Assumption: `years` represents exact compounding years (e.g., tradingDays / 252 or calendarYears).
 */
export function cagr(initialValue, endingValue, years) {
  if (initialValue <= 0) throw new Error('CAGR requires initial value > 0.');
  if (endingValue < 0) throw new Error('CAGR requires ending value >= 0.');
  if (years <= 0) throw new Error('CAGR requires years > 0.');
  return cleanFloat((Math.pow(endingValue / initialValue, 1 / years) - 1) * 100);
}

// --- Portfolio & Risk Summary Calculations ---

export function weightedAverageReturn(weightsPct, returnsPct) {
  if (
    !Array.isArray(weightsPct) ||
    !Array.isArray(returnsPct) ||
    weightsPct.length === 0 ||
    weightsPct.length !== returnsPct.length
  ) {
    throw new Error('Weights and returns must be non-empty arrays of equal length.');
  }
  let total = 0;
  for (let i = 0; i < weightsPct.length; i++) {
    total += (Number(weightsPct[i]) / 100) * Number(returnsPct[i]);
  }
  return cleanFloat(total);
}

export function assetContribution(weightPct, assetReturnPct) {
  return cleanFloat((weightPct / 100) * assetReturnPct);
}

/**
 * Sharpe Ratio from compatible annualized return (%), risk-free rate (%), and annualized volatility (%).
 */
export function sharpeFromSummary(annualizedReturnPct, riskFreeRatePct, annualizedVolPct) {
  if (annualizedVolPct <= 0) {
    throw new Error('Sharpe ratio requires annualized volatility > 0.');
  }
  return cleanFloat((annualizedReturnPct - riskFreeRatePct) / annualizedVolPct);
}
