// ==========================================================================
// Calculator Formatting Utilities
// Separates internal floating-point precision from display formatting.
// ==========================================================================

export function cleanFloat(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return value;
  if (Object.is(value, -0) || Math.abs(value) < 1e-14) return 0;
  return Number(value.toPrecision(12));
}

export function formatCalculatorResult(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'Error';

  const cleaned = cleanFloat(value);
  if (cleaned === 0) return '0';

  const abs = Math.abs(cleaned);
  if (abs >= 1e12 || (abs > 0 && abs < 1e-7)) {
    return cleaned.toExponential(6).replace(/\.?0+e/, 'e');
  }

  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 10,
  }).format(cleaned);
}
