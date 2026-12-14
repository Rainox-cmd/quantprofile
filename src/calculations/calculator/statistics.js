// ==========================================================================
// Statistical & Combinatorial Functions
// Validates sufficient inputs and domain constraints before computing.
// ==========================================================================

import { factorial } from './arithmetic.js';
import { cleanFloat } from './formatting.js';

function ensureSeries(values, minLen = 1, label = 'dataset') {
  if (!Array.isArray(values) || values.length < minLen) {
    throw new Error(`At least ${minLen} numeric value(s) required for ${label}.`);
  }
  const nums = values.map(Number);
  if (nums.some((n) => !Number.isFinite(n))) {
    throw new Error(`All values in ${label} must be finite numbers.`);
  }
  return nums;
}

export function sum(values) {
  const arr = ensureSeries(values, 1, 'sum');
  return cleanFloat(arr.reduce((s, v) => s + v, 0));
}

export function min(values) {
  const arr = ensureSeries(values, 1, 'minimum');
  return Math.min(...arr);
}

export function max(values) {
  const arr = ensureSeries(values, 1, 'maximum');
  return Math.max(...arr);
}

export function mean(values) {
  const arr = ensureSeries(values, 1, 'arithmetic mean');
  return cleanFloat(arr.reduce((s, v) => s + v, 0) / arr.length);
}

export function geometricMean(values) {
  const arr = ensureSeries(values, 1, 'geometric mean');
  if (arr.some((v) => v <= 0)) {
    throw new Error('Geometric mean requires all values to be positive (> 0).');
  }
  const logSum = arr.reduce((s, v) => s + Math.log(v), 0);
  return cleanFloat(Math.exp(logSum / arr.length));
}

export function median(values) {
  const arr = [...ensureSeries(values, 1, 'median')].sort((a, b) => a - b);
  const mid = Math.floor(arr.length / 2);
  if (arr.length % 2 === 1) return arr[mid];
  return cleanFloat((arr[mid - 1] + arr[mid]) / 2);
}

export function quartiles(values) {
  const arr = [...ensureSeries(values, 2, 'quartiles')].sort((a, b) => a - b);
  const mid = Math.floor(arr.length / 2);
  const lower = arr.slice(0, mid);
  const upper = arr.length % 2 === 0 ? arr.slice(mid) : arr.slice(mid + 1);
  return {
    q1: median(lower),
    median: median(arr),
    q3: median(upper),
  };
}

export function variance(values, sample = true) {
  const minLen = sample ? 2 : 1;
  const arr = ensureSeries(values, minLen, sample ? 'sample variance' : 'population variance');
  const m = mean(arr);
  const sq = arr.reduce((s, v) => s + Math.pow(v - m, 2), 0);
  const denom = sample ? arr.length - 1 : arr.length;
  return cleanFloat(sq / denom);
}

export function stdDev(values, sample = true) {
  return cleanFloat(Math.sqrt(variance(values, sample)));
}

export function covariance(xValues, yValues, sample = true) {
  const x = ensureSeries(xValues, 2, 'X series');
  const y = ensureSeries(yValues, 2, 'Y series');
  if (x.length !== y.length) {
    throw new Error('Covariance requires X and Y series of equal length.');
  }
  const mx = mean(x);
  const my = mean(y);
  let total = 0;
  for (let i = 0; i < x.length; i++) {
    total += (x[i] - mx) * (y[i] - my);
  }
  const denom = sample ? x.length - 1 : x.length;
  return cleanFloat(total / denom);
}

export function correlation(xValues, yValues) {
  const cov = covariance(xValues, yValues, true);
  const sx = stdDev(xValues, true);
  const sy = stdDev(yValues, true);
  if (sx === 0 || sy === 0) {
    throw new Error('Correlation is undefined when a series has zero standard deviation.');
  }
  return cleanFloat(cov / (sx * sy));
}

export function gcd(a, b) {
  if (!Number.isInteger(a) || !Number.isInteger(b)) {
    throw new Error('GCD requires integer arguments.');
  }
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

export function lcm(a, b) {
  if (!Number.isInteger(a) || !Number.isInteger(b)) {
    throw new Error('LCM requires integer arguments.');
  }
  if (a === 0 || b === 0) return 0;
  return Math.abs((a / gcd(a, b)) * b);
}

export function permutations(n, r) {
  if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n) {
    throw new Error('Permutations require integers with 0 <= r <= n.');
  }
  return cleanFloat(factorial(n) / factorial(n - r));
}

export function combinations(n, r) {
  if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n) {
    throw new Error('Combinations require integers with 0 <= r <= n.');
  }
  return cleanFloat(factorial(n) / (factorial(r) * factorial(n - r)));
}

export function pctChange(fromVal, toVal) {
  if (fromVal === 0) throw new Error('Percentage change from zero is undefined.');
  return cleanFloat(((toVal - fromVal) / Math.abs(fromVal)) * 100);
}

export function absDiff(a, b) {
  return cleanFloat(Math.abs(a - b));
}

export function relDiff(a, b) {
  const denom = (Math.abs(a) + Math.abs(b)) / 2;
  if (denom === 0) return 0;
  return cleanFloat((Math.abs(a - b) / denom) * 100);
}
