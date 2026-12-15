// ==========================================================================
// Cached Market Data Service
// Prevents repeated network fetches and CSV parsing across components.
// ==========================================================================

import { fetchAssetCSV, fetchMetadata } from '../utils/dataLoader.js';

const assetCache = new Map();
let metadataPromise = null;
let allMarketDataPromise = null;

export const AVAILABLE_SYMBOLS = [
  'AAPL', 'MSFT', 'GOOGL', 'NVDA', 'INTC',
  'AMZN', 'WMT', 'PG', 'KO',
  'JPM', 'BAC', 'GS',
  'JNJ', 'PFE', 'UNH',
  'CAT', 'BA',
  'XOM', 'CVX',
  'SPY', 'QQQ', 'IWM', 'XLK',
];
export const BENCHMARK_SYMBOL = 'SPY';

export function loadMetadata() {
  if (!metadataPromise) {
    metadataPromise = fetchMetadata().catch((err) => {
      metadataPromise = null;
      throw err;
    });
  }
  return metadataPromise;
}

export function loadAssetHistory(symbol) {
  const key = String(symbol || '').trim().toUpperCase();
  if (!assetCache.has(key)) {
    const promise = fetchAssetCSV(key).catch((err) => {
      assetCache.delete(key);
      throw err;
    });
    assetCache.set(key, promise);
  }
  return assetCache.get(key);
}

export async function loadMultipleAssets(symbols) {
  const unique = Array.from(new Set(symbols.map((s) => String(s).trim().toUpperCase()).filter(Boolean)));
  const entries = await Promise.all(
    unique.map(async (sym) => {
      const records = await loadAssetHistory(sym);
      return [sym, records];
    })
  );
  return Object.fromEntries(entries);
}

export function loadAllMarketData() {
  if (!allMarketDataPromise) {
    allMarketDataPromise = Promise.all([
      loadMetadata(),
      loadMultipleAssets(AVAILABLE_SYMBOLS),
    ])
      .then(([metadata, recordsMap]) => ({ metadata, recordsMap }))
      .catch((err) => {
        allMarketDataPromise = null;
        throw err;
      });
  }
  return allMarketDataPromise;
}
