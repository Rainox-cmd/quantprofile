// ==========================================================================
// Quantfolio Historical Asset Metadata & Initial Portfolios
// Historical dataset: 2005-02-25 to 2017-11-10 (from public/data/*.csv)
// NOTE: Historical educational simulation only — not live market prices.
// ==========================================================================

import { computePortfolioTotalValue } from '../calculations/portfolio.js';

export const ASSET_UNIVERSE = [
  { symbol: 'AAPL', name: 'Apple Inc.', assetClass: 'US Equity', sector: 'Technology' },
  { symbol: 'MSFT', name: 'Microsoft Corporation', assetClass: 'US Equity', sector: 'Technology' },
  { symbol: 'GOOGL', name: 'Alphabet Inc. (Class A)', assetClass: 'US Equity', sector: 'Technology' },
  { symbol: 'NVDA', name: 'NVIDIA Corporation', assetClass: 'US Equity', sector: 'Technology' },
  { symbol: 'INTC', name: 'Intel Corporation', assetClass: 'US Equity', sector: 'Technology' },
  { symbol: 'AMZN', name: 'Amazon.com, Inc.', assetClass: 'US Equity', sector: 'Consumer' },
  { symbol: 'WMT', name: 'Walmart Inc.', assetClass: 'US Equity', sector: 'Consumer' },
  { symbol: 'PG', name: 'Procter & Gamble Co.', assetClass: 'US Equity', sector: 'Consumer' },
  { symbol: 'KO', name: 'Coca-Cola Company', assetClass: 'US Equity', sector: 'Consumer' },
  { symbol: 'JPM', name: 'JPMorgan Chase & Co.', assetClass: 'US Equity', sector: 'Finance' },
  { symbol: 'BAC', name: 'Bank of America Corp.', assetClass: 'US Equity', sector: 'Finance' },
  { symbol: 'GS', name: 'Goldman Sachs Group, Inc.', assetClass: 'US Equity', sector: 'Finance' },
  { symbol: 'JNJ', name: 'Johnson & Johnson', assetClass: 'US Equity', sector: 'Healthcare' },
  { symbol: 'PFE', name: 'Pfizer Inc.', assetClass: 'US Equity', sector: 'Healthcare' },
  { symbol: 'UNH', name: 'UnitedHealth Group Inc.', assetClass: 'US Equity', sector: 'Healthcare' },
  { symbol: 'CAT', name: 'Caterpillar Inc.', assetClass: 'US Equity', sector: 'Industrial' },
  { symbol: 'BA', name: 'Boeing Company', assetClass: 'US Equity', sector: 'Industrial' },
  { symbol: 'XOM', name: 'Exxon Mobil Corporation', assetClass: 'US Equity', sector: 'Energy' },
  { symbol: 'CVX', name: 'Chevron Corporation', assetClass: 'US Equity', sector: 'Energy' },
  { symbol: 'SPY', name: 'SPDR S&P 500 ETF Trust', assetClass: 'Broad Market ETF', sector: 'Index Benchmark' },
  { symbol: 'QQQ', name: 'Invesco QQQ Trust', assetClass: 'Technology ETF', sector: 'Nasdaq-100' },
  { symbol: 'IWM', name: 'iShares Russell 2000 ETF', assetClass: 'Broad Market ETF', sector: 'Small Cap' },
  { symbol: 'XLK', name: 'Technology Select Sector SPDR', assetClass: 'Technology ETF', sector: 'Sector ETF' },
];

export const DATE_RANGES = [
  { id: '3M', label: '3M', months: 3 },
  { id: '6M', label: '6M', months: 6 },
  { id: '1Y', label: '1Y', months: 12 },
  { id: '2Y', label: '2Y', months: 24 },
  { id: 'ALL', label: '2005–17', months: null },
];

export const INITIAL_PORTFOLIOS = [
  {
    id: 'pf-core-megacap',
    name: 'Core Mega-Cap & Index',
    description: 'Balanced allocation across large-cap technology leaders and S&P 500 ETF (SPY).',
    benchmark: 'SPY (S&P 500 ETF)',
    updatedAt: '2017-11-10',
    isSample: true,
    holdings: [
      { symbol: 'SPY', amount: 30000, targetPct: 30 },
      { symbol: 'AAPL', amount: 25000, targetPct: 25 },
      { symbol: 'MSFT', amount: 25000, targetPct: 25 },
      { symbol: 'GOOGL', amount: 20000, targetPct: 20 },
    ],
  },
  {
    id: 'pf-tech-growth',
    name: 'High-Growth Tech Sleeve',
    description: 'Concentrated historical growth portfolio across semiconductor, cloud, and e-commerce leaders.',
    benchmark: 'SPY (S&P 500 ETF)',
    updatedAt: '2017-11-10',
    isSample: true,
    holdings: [
      { symbol: 'AMZN', amount: 36000, targetPct: 30 },
      { symbol: 'NVDA', amount: 30000, targetPct: 25 },
      { symbol: 'AAPL', amount: 30000, targetPct: 25 },
      { symbol: 'MSFT', amount: 24000, targetPct: 20 },
    ],
  },
  {
    id: 'pf-index-tilt',
    name: 'S&P 500 + Tech Tilt',
    description: 'Broad S&P 500 ETF core with selective overweight in mega-cap software and hardware.',
    benchmark: 'SPY (S&P 500 ETF)',
    updatedAt: '2017-11-10',
    isSample: true,
    holdings: [
      { symbol: 'SPY', amount: 90000, targetPct: 60 },
      { symbol: 'MSFT', amount: 22500, targetPct: 15 },
      { symbol: 'AAPL', amount: 22500, targetPct: 15 },
      { symbol: 'GOOGL', amount: 15000, targetPct: 10 },
    ],
  },
];

export const RECENT_ACTIVITY = [
  { id: 'act-1', date: '2017-11-10', action: 'Dataset Loaded', detail: 'Aligned 3,201 trading days (2005–2017)', portfolio: 'All Portfolios' },
  { id: 'act-2', date: '2017-11-10', action: 'Benchmark Ready', detail: 'SPY aligned as S&P 500 benchmark', portfolio: 'Core Mega-Cap & Index' },
  { id: 'act-3', date: '2017-11-10', action: 'Risk Model Ready', detail: 'Daily volatility, drawdown & correlations', portfolio: 'High-Growth Tech Sleeve' },
];

export function getAssetBySymbol(symbol) {
  return ASSET_UNIVERSE.find((a) => a.symbol === symbol) || null;
}

export function getPortfolioTotalValue(portfolio) {
  return computePortfolioTotalValue(portfolio?.holdings || []);
}

export function getEnrichedHoldings(portfolio, recordsMap = null) {
  const total = getPortfolioTotalValue(portfolio);
  return (portfolio?.holdings || []).map((h) => {
    const asset = getAssetBySymbol(h.symbol);
    const records = recordsMap?.[h.symbol] || [];
    const lastRec = records.length > 0 ? records[records.length - 1] : null;
    const prevRec = records.length > 1 ? records[records.length - 2] : null;
    const lastClose = lastRec ? lastRec.close : 0;
    const lastDate = lastRec ? lastRec.date : '2017-11-10';
    const dailyChangePct =
      lastRec && prevRec && prevRec.close > 0
        ? Number((((lastRec.close - prevRec.close) / prevRec.close) * 100).toFixed(2))
        : 0;
    const weightPct = total > 0 ? (h.amount / total) * 100 : 0;

    return {
      ...h,
      name: asset?.name || h.symbol,
      assetClass: asset?.assetClass || 'Equity',
      sector: asset?.sector || '—',
      historicalClose: lastClose,
      lastDate,
      dailyChangePct,
      weightPct,
    };
  });
}

export function formatCurrency(value, compact = false) {
  const num = Number(value || 0);
  if (compact && Math.abs(num) >= 1000000) {
    return `$${(num / 1000000).toFixed(2)}M`;
  }
  if (compact && Math.abs(num) >= 10000) {
    return `$${(num / 1000).toFixed(1)}k`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: Math.abs(num % 1) > 0.001 || Math.abs(num) < 1000 ? 2 : 0,
  }).format(num);
}

export function formatSignedPct(value) {
  const num = Number(value || 0);
  const sign = num > 0 ? '+' : '';
  return `${sign}${num.toFixed(2)}%`;
}
