// ==========================================================================
// Strictly Causal Feature Builder (Matches Google Colab Pipeline)
// Computes the 8 market-level & SPY features from aligned 23-asset CSVs.
// ==========================================================================

import { alignAssetDates, computeDailyReturns } from '../calculations/returns.js';

function sampleStd(arr) {
  const n = arr.length;
  if (n < 2) return 0;
  const mean = arr.reduce((s, v) => s + v, 0) / n;
  let sq = 0;
  for (let i = 0; i < n; i++) sq += (arr[i] - mean) ** 2;
  return Math.sqrt(sq / (n - 1));
}

function meanArr(arr) {
  return arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 0;
}

function meanOffDiagCorrelation(matrixRows, start, end) {
  const nAssets = matrixRows[0].length;
  const len = end - start + 1;
  if (len < 2 || nAssets < 2) return 0;

  const means = new Array(nAssets).fill(0);
  for (let i = start; i <= end; i++) {
    for (let j = 0; j < nAssets; j++) means[j] += matrixRows[i][j];
  }
  for (let j = 0; j < nAssets; j++) means[j] /= len;

  const stds = new Array(nAssets).fill(0);
  for (let i = start; i <= end; i++) {
    for (let j = 0; j < nAssets; j++) {
      const d = matrixRows[i][j] - means[j];
      stds[j] += d * d;
    }
  }
  for (let j = 0; j < nAssets; j++) stds[j] = Math.sqrt(stds[j]);

  let corrSum = 0;
  let pairCount = 0;
  for (let a = 0; a < nAssets; a++) {
    for (let b = a + 1; b < nAssets; b++) {
      if (stds[a] === 0 || stds[b] === 0) continue;
      let num = 0;
      for (let i = start; i <= end; i++) {
        num += (matrixRows[i][a] - means[a]) * (matrixRows[i][b] - means[b]);
      }
      corrSum += num / (stds[a] * stds[b]);
      pairCount++;
    }
  }
  return pairCount > 0 ? corrSum / pairCount : 0;
}

/**
 * Builds chronological feature vectors matching `feature_metadata.json`:
 * [spy_return, abs_spy_return, rolling_vol_20d, rolling_vol_60d,
 *  drawdown_60d, return_zscore_20d, market_dispersion_20d, avg_corr_20d]
 */
export function buildMarketFeatureSeries(recordsMap, symbols) {
  if (!recordsMap || !symbols?.length || !Array.isArray(recordsMap.SPY)) return [];

  const validSymbols = symbols.filter(
    (sym) => Array.isArray(recordsMap[sym]) && recordsMap[sym].length >= 2
  );
  if (!validSymbols.includes('SPY')) return [];

  const { dates, bySymbol } = alignAssetDates(recordsMap, validSymbols);
  if (dates.length < 62 || !bySymbol.SPY) return [];

  const dailyBySymbol = {};
  validSymbols.forEach((sym) => {
    dailyBySymbol[sym] = computeDailyReturns(bySymbol[sym]);
  });

  const numReturnDays = dates.length - 1;
  const spyCloses = bySymbol.SPY.map((r) => r.close);

  // Matrix of daily returns: [dayIdx][assetIdx]
  const retMatrix = [];
  const crossStdPerDay = [];
  for (let i = 0; i < numReturnDays; i++) {
    const row = validSymbols.map((sym) => dailyBySymbol[sym]?.[i]?.dailyReturn ?? 0);
    retMatrix.push(row);
    crossStdPerDay.push(sampleStd(row));
  }

  const spyIdx = validSymbols.indexOf('SPY');
  const spyReturns = retMatrix.map((row) => row[spyIdx]);

  const series = [];
  // Need 60 prior return days (indices 0..59 -> first valid at i = 59)
  for (let i = 59; i < numReturnDays; i++) {
    const spyRet = spyReturns[i];
    const absSpyRet = Math.abs(spyRet);

    const win20 = spyReturns.slice(i - 19, i + 1);
    const win60 = spyReturns.slice(i - 59, i + 1);
    const vol20 = sampleStd(win20) * Math.sqrt(252);
    const vol60 = sampleStd(win60) * Math.sqrt(252);

    const mean20 = meanArr(win20);
    const std20 = sampleStd(win20);
    const zscore20 = std20 > 0 ? (spyRet - mean20) / std20 : 0;

    // 60D rolling drawdown of SPY close (close index is i + 1)
    const closeIdx = i + 1;
    let peak60 = 0;
    for (let k = closeIdx - 59; k <= closeIdx; k++) {
      if (spyCloses[k] > peak60) peak60 = spyCloses[k];
    }
    const dd60 = peak60 > 0 ? (spyCloses[closeIdx] - peak60) / peak60 : 0;

    const disp20 = meanArr(crossStdPerDay.slice(i - 19, i + 1));
    const avgCorr20 = meanOffDiagCorrelation(retMatrix, i - 19, i);

    series.push({
      date: dates[closeIdx],
      spyClose: spyCloses[closeIdx],
      featuresRaw: [
        spyRet,
        absSpyRet,
        vol20,
        vol60,
        dd60,
        zscore20,
        disp20,
        avgCorr20,
      ],
    });
  }

  return series;
}
