// ==========================================================================
// Lightweight CSV & Metadata Loader for public/data/
// ==========================================================================

import { fetchWithTimeout } from './network.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses a cleaned OHLCV CSV string into chronologically sorted, validated records.
 * Expects header: Date,Open,High,Low,Close,Volume
 */
export function parseCSV(csvText) {
  if (!csvText || typeof csvText !== 'string') {
    throw new Error('CSV content is empty or invalid.');
  }

  const lines = csvText.trim().split(/\r?\n/);
  if (lines.length < 2) {
    throw new Error('CSV file contains no historical data rows.');
  }

  const header = lines[0].split(',').map((h) => h.trim());
  const dateIdx = header.indexOf('Date');
  const openIdx = header.indexOf('Open');
  const highIdx = header.indexOf('High');
  const lowIdx = header.indexOf('Low');
  const closeIdx = header.indexOf('Close');
  const volIdx = header.indexOf('Volume');

  if ([dateIdx, openIdx, highIdx, lowIdx, closeIdx, volIdx].some((i) => i === -1)) {
    throw new Error(`Invalid CSV header. Expected Date,Open,High,Low,Close,Volume.`);
  }

  const seenDates = new Set();
  const records = [];

  for (let i = 1; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw) continue;
    const cols = raw.split(',');
    if (cols.length < 6) continue;

    const date = cols[dateIdx].trim();
    if (!DATE_RE.test(date) || seenDates.has(date)) continue;

    const open = Number(cols[openIdx]);
    const high = Number(cols[highIdx]);
    const low = Number(cols[lowIdx]);
    const close = Number(cols[closeIdx]);
    const volume = Number(cols[volIdx]);

    if (
      !Number.isFinite(open) || open <= 0 ||
      !Number.isFinite(high) || high <= 0 ||
      !Number.isFinite(low) || low <= 0 ||
      !Number.isFinite(close) || close <= 0 ||
      !Number.isFinite(volume) || volume < 0
    ) {
      continue;
    }

    seenDates.add(date);
    records.push({ date, open, high, low, close, volume });
  }

  records.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return records;
}

export async function fetchAssetCSV(symbol) {
  const cleanSymbol = String(symbol || '').trim().toUpperCase();
  if (!cleanSymbol) {
    throw new Error('Asset symbol is required.');
  }

  const url = `/data/${encodeURIComponent(cleanSymbol)}.csv`;
  const response = await fetchWithTimeout(url, {}, { timeoutMs: 12000, retries: 2 });
  if (!response.ok) {
    throw new Error(`Unable to load historical data for ${cleanSymbol} (HTTP ${response.status}).`);
  }

  const text = await response.text();
  const trimmedLower = text.trimStart().toLowerCase();
  if (trimmedLower.startsWith('<!doctype') || trimmedLower.startsWith('<html')) {
    throw new Error(`Historical CSV file for ${cleanSymbol} was not found.`);
  }

  return parseCSV(text);
}

export async function fetchMetadata() {
  const response = await fetchWithTimeout('/data/metadata.json', {}, { timeoutMs: 10000, retries: 2 });
  if (!response.ok) {
    throw new Error(`Unable to load dataset metadata (HTTP ${response.status}).`);
  }
  return response.json();
}
