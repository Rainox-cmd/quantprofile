// ==========================================================================
// Basic Arithmetic Operations
// ==========================================================================

import { cleanFloat } from './formatting.js';

export function add(a, b) {
  return cleanFloat(a + b);
}

export function subtract(a, b) {
  return cleanFloat(a - b);
}

export function multiply(a, b) {
  return cleanFloat(a * b);
}

export function divide(a, b) {
  if (b === 0) throw new Error('Division by zero is undefined.');
  return cleanFloat(a / b);
}

export function modulo(a, b) {
  if (b === 0) throw new Error('Modulo by zero is undefined.');
  return cleanFloat(a % b);
}

export function power(base, exp) {
  const res = Math.pow(base, exp);
  if (!Number.isFinite(res)) throw new Error('Result is undefined or overflows.');
  return cleanFloat(res);
}

export function square(x) {
  return power(x, 2);
}

export function cube(x) {
  return power(x, 3);
}

export function reciprocal(x) {
  if (x === 0) throw new Error('Reciprocal of zero is undefined.');
  return cleanFloat(1 / x);
}

export function abs(x) {
  return Math.abs(x);
}

export function negate(x) {
  return cleanFloat(-x);
}

export function factorial(n) {
  if (!Number.isInteger(n) || n < 0) {
    throw new Error('Factorial requires a non-negative integer.');
  }
  if (n > 170) {
    throw new Error('Factorial overflow (maximum supported n is 170).');
  }
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

export function percentOf(value, pct) {
  return cleanFloat((value * pct) / 100);
}

export function decimalToFraction(value, maxDenominator = 1000) {
  if (!Number.isFinite(value)) throw new Error('Invalid number for fraction conversion.');
  if (Number.isInteger(value)) return `${value}/1`;

  const sign = value < 0 ? '-' : '';
  const x = Math.abs(value);
  let bestNum = 1;
  let bestDen = 1;
  let bestErr = Math.abs(x - 1);

  for (let den = 1; den <= maxDenominator; den++) {
    const num = Math.round(x * den);
    const err = Math.abs(x - num / den);
    if (err < bestErr) {
      bestErr = err;
      bestNum = num;
      bestDen = den;
      if (err < 1e-10) break;
    }
  }
  return `${sign}${bestNum}/${bestDen}`;
}
