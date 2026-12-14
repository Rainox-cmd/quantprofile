// ==========================================================================
// Return & Date-Alignment Calculations
// ==========================================================================

/**
 * Computes simple daily returns from consecutive valid closing prices.
 * Returns array of { date, close, dailyReturn } (starting at index 1).
 */
export function computeDailyReturns(records) {
  if (!Array.isArray(records) || records.length < 2) return [];
  const out = [];
  for (let i = 1; i < records.length; i++) {
    const prev = records[i - 1];
    const curr = records[i];
    if (prev.close > 0 && curr.close > 0) {
      out.push({
        date: curr.date,
        close: curr.close,
        dailyReturn: (curr.close - prev.close) / prev.close,
      });
    }
  }
  return out;
}

/**
 * Filters records to the trailing N months relative to the latest date in the dataset.
 */
export function sliceRecordsByMonths(records, monthsCount) {
  if (!Array.isArray(records) || records.length === 0) return [];
  if (!monthsCount || monthsCount >= 24) return records;

  const lastDateStr = records[records.length - 1].date;
  const lastDate = new Date(`${lastDateStr}T00:00:00Z`);
  const cutoff = new Date(lastDate);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - monthsCount);
  const cutoffStr = cutoff.toISOString().slice(0, 10);

  return records.filter((r) => r.date >= cutoffStr);
}

/**
 * Aligns multiple asset record arrays onto their common intersecting trading dates.
 * Ensures missing dates in one asset never introduce zero-price distortions.
 */
export function alignAssetDates(recordsMap, symbols) {
  const validSymbols = symbols.filter((s) => Array.isArray(recordsMap[s]) && recordsMap[s].length > 0);
  if (validSymbols.length === 0) return { dates: [], bySymbol: {} };

  const dateSets = validSymbols.map((sym) => new Set(recordsMap[sym].map((r) => r.date)));
  const firstRecords = recordsMap[validSymbols[0]];

  const commonDates = firstRecords
    .map((r) => r.date)
    .filter((d) => dateSets.every((set) => set.has(d)));

  const commonSet = new Set(commonDates);
  const bySymbol = {};
  validSymbols.forEach((sym) => {
    const map = new Map();
    recordsMap[sym].forEach((r) => {
      if (commonSet.has(r.date)) map.set(r.date, r);
    });
    bySymbol[sym] = commonDates.map((d) => map.get(d));
  });

  return { dates: commonDates, bySymbol };
}

/**
 * Computes cumulative return (%) for a single asset over a trailing month window.
 */
export function computeAssetCumulativeReturn(records, monthsCount) {
  const sliced = sliceRecordsByMonths(records, monthsCount);
  if (sliced.length < 2) return { cumReturnPct: 0, lastDayPct: 0, startPrice: 0, endPrice: 0 };

  const startPrice = sliced[0].close;
  const endPrice = sliced[sliced.length - 1].close;
  const prevPrice = sliced[sliced.length - 2].close;

  const cumReturnPct = startPrice > 0 ? ((endPrice - startPrice) / startPrice) * 100 : 0;
  const lastDayPct = prevPrice > 0 ? ((endPrice - prevPrice) / prevPrice) * 100 : 0;

  return {
    cumReturnPct: Number(cumReturnPct.toFixed(2)),
    lastDayPct: Number(lastDayPct.toFixed(2)),
    startPrice,
    endPrice,
  };
}
