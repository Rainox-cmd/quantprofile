// ==========================================================================
// Pure-JavaScript K-Means Regime Clustering Inference
// ==========================================================================

import { scaleFeatures } from './isolationForest.js';

export function predictKMeans(xScaled, kmeansJson) {
  const centroids = kmeansJson.centroids_scaled || [];
  if (!centroids.length) {
    throw new Error('K-Means model contains no centroids.');
  }

  let bestCluster = 0;
  let bestDistSq = Infinity;
  const distances = [];

  for (let c = 0; c < centroids.length; c++) {
    const centroid = centroids[c];
    let distSq = 0;
    for (let j = 0; j < xScaled.length; j++) {
      const diff = xScaled[j] - centroid[j];
      distSq += diff * diff;
    }
    distances.push(Math.sqrt(distSq));
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestCluster = c;
    }
  }

  return { cluster: bestCluster, distances };
}

export function predictKMeansRaw(xRaw, kmeansJson, scalerJson) {
  const xScaled = scaleFeatures(xRaw, scalerJson);
  return predictKMeans(xScaled, kmeansJson);
}

/**
 * Generates neutral, data-driven descriptions of each K-Means cluster
 * from its unscaled centroid characteristics (never labels as "safe" or "dangerous").
 */
export function buildRegimeProfiles(kmeansJson, featureNames) {
  const centroids = kmeansJson.centroids_original || [];
  const volIdx = featureNames.indexOf('rolling_vol_20d');
  const ddIdx = featureNames.indexOf('drawdown_60d');
  const retIdx = featureNames.indexOf('spy_return');
  const corrIdx = featureNames.indexOf('avg_corr_20d');

  // Rank clusters by 20D volatility ascending so labels stay consistent
  const ranked = centroids
    .map((c, idx) => ({
      clusterId: idx,
      vol20dPct: Number(((c[volIdx] || 0) * 100).toFixed(2)),
      dd60dPct: Number(((c[ddIdx] || 0) * 100).toFixed(2)),
      dailyRetPct: Number(((c[retIdx] || 0) * 100).toFixed(3)),
      avgCorr: Number((c[corrIdx] || 0).toFixed(2)),
    }))
    .sort((a, b) => a.vol20dPct - b.vol20dPct);

  const profiles = {};
  ranked.forEach((item, rankIdx) => {
    let label = `Regime ${item.clusterId}`;
    if (ranked.length === 2) {
      label =
        rankIdx === 0
          ? `Regime ${item.clusterId}: Lower-Volatility / Mild Drawdown`
          : `Regime ${item.clusterId}: Elevated-Volatility / Deeper Drawdown`;
    } else {
      label =
        rankIdx === 0
          ? `Regime ${item.clusterId}: Lower-Volatility`
          : rankIdx === ranked.length - 1
          ? `Regime ${item.clusterId}: High-Volatility`
          : `Regime ${item.clusterId}: Moderate-Volatility`;
    }
    profiles[item.clusterId] = { ...item, label };
  });

  return profiles;
}
