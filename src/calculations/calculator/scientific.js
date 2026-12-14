// ==========================================================================
// Scientific Mathematical Functions (DEG / RAD aware)
// ==========================================================================

import { cleanFloat } from './formatting.js';

export const CONSTANTS = {
  PI: Math.PI,
  E: Math.E,
};

function toRadians(angle, mode = 'RAD') {
  return mode === 'DEG' ? (angle * Math.PI) / 180 : angle;
}

function fromRadians(rad, mode = 'RAD') {
  return mode === 'DEG' ? (rad * 180) / Math.PI : rad;
}

export function sqrt(x) {
  if (x < 0) throw new Error('Square root of a negative number is not real.');
  return cleanFloat(Math.sqrt(x));
}

export function cbrt(x) {
  return cleanFloat(Math.cbrt(x));
}

export function nthRoot(x, n) {
  if (n === 0) throw new Error('Root degree cannot be zero.');
  if (x < 0) {
    if (Number.isInteger(n) && Math.abs(n) % 2 === 1) {
      return cleanFloat(-Math.pow(-x, 1 / n));
    }
    throw new Error('Even root of a negative number is not real.');
  }
  return cleanFloat(Math.pow(x, 1 / n));
}

export function exp(x) {
  const res = Math.exp(x);
  if (!Number.isFinite(res)) throw new Error('Exponential overflow.');
  return cleanFloat(res);
}

export function ln(x) {
  if (x <= 0) throw new Error('Natural logarithm requires a positive number.');
  return cleanFloat(Math.log(x));
}

export function log10(x) {
  if (x <= 0) throw new Error('Common logarithm requires a positive number.');
  return cleanFloat(Math.log10(x));
}

export function logBase(x, base) {
  if (x <= 0) throw new Error('Logarithm argument must be positive.');
  if (base <= 0 || base === 1) throw new Error('Logarithm base must be positive and not equal to 1.');
  return cleanFloat(Math.log(x) / Math.log(base));
}

export function sin(x, mode = 'RAD') {
  return cleanFloat(Math.sin(toRadians(x, mode)));
}

export function cos(x, mode = 'RAD') {
  return cleanFloat(Math.cos(toRadians(x, mode)));
}

export function tan(x, mode = 'RAD') {
  const rad = toRadians(x, mode);
  if (Math.abs(Math.cos(rad)) < 1e-12) {
    throw new Error('Tangent is undefined at this angle.');
  }
  return cleanFloat(Math.tan(rad));
}

export function asin(x, mode = 'RAD') {
  if (x < -1 || x > 1) throw new Error('arcsin domain is [-1, 1].');
  return cleanFloat(fromRadians(Math.asin(x), mode));
}

export function acos(x, mode = 'RAD') {
  if (x < -1 || x > 1) throw new Error('arccos domain is [-1, 1].');
  return cleanFloat(fromRadians(Math.acos(x), mode));
}

export function atan(x, mode = 'RAD') {
  return cleanFloat(fromRadians(Math.atan(x), mode));
}

export function sinh(x) {
  const res = Math.sinh(x);
  if (!Number.isFinite(res)) throw new Error('Hyperbolic sine overflow.');
  return cleanFloat(res);
}

export function cosh(x) {
  const res = Math.cosh(x);
  if (!Number.isFinite(res)) throw new Error('Hyperbolic cosine overflow.');
  return cleanFloat(res);
}

export function tanh(x) {
  return cleanFloat(Math.tanh(x));
}

export function floor(x) {
  return Math.floor(x);
}

export function ceil(x) {
  return Math.ceil(x);
}

export function round(x, decimals = 0) {
  const factor = Math.pow(10, Math.trunc(decimals));
  if (!Number.isFinite(factor) || factor === 0) return Math.round(x);
  return cleanFloat(Math.round(x * factor) / factor);
}

export function trunc(x) {
  return Math.trunc(x);
}
