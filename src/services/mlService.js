// ==========================================================================
// Cached ML Artifact Loader & Parity Verifier
// Loads trained JSON artifacts from public/ml_artifacts/ once per session.
// ==========================================================================

import { scoreIsolationForest } from '../ml/isolationForest.js';
import { predictKMeans } from '../ml/kmeansRegimes.js';
import { fetchWithTimeout } from '../utils/network.js';

let artifactsPromise = null;

async function fetchJson(path) {
  const res = await fetchWithTimeout(path, {}, { timeoutMs: 15000, retries: 2 });
  if (!res.ok) {
    throw new Error(`Failed to load ML artifact ${path} (HTTP ${res.status}).`);
  }
  return res.json();
}

export function verifyArtifactParity(artifacts) {
  const { isolationForest, kmeansModel, featureScaler, referencePredictions } = artifacts;
  let maxDiff = 0;

  for (const ref of referencePredictions) {
    const scaled = ref.features_raw.map((v, i) =>
      featureScaler.scale[i] > 0 ? (v - featureScaler.mean[i]) / featureScaler.scale[i] : 0
    );
    const ifRes = scoreIsolationForest(scaled, isolationForest);
    const diff = Math.abs(ifRes.decisionFunction - ref.iforest_decision_function);
    if (diff > maxDiff) maxDiff = diff;
    if (diff >= 1e-9 || ifRes.pred !== ref.iforest_pred) {
      return { passed: false, maxDiff, checkedCount: referencePredictions.length };
    }
    const kmRes = predictKMeans(scaled, kmeansModel);
    if (kmRes.cluster !== ref.kmeans_cluster) {
      return { passed: false, maxDiff, checkedCount: referencePredictions.length };
    }
  }

  return { passed: true, maxDiff, checkedCount: referencePredictions.length };
}

export function loadMLArtifacts() {
  if (!artifactsPromise) {
    artifactsPromise = Promise.all([
      fetchJson('/ml_artifacts/isolation_forest.json'),
      fetchJson('/ml_artifacts/kmeans_model.json'),
      fetchJson('/ml_artifacts/feature_scaler.json'),
      fetchJson('/ml_artifacts/feature_metadata.json'),
      fetchJson('/ml_artifacts/evaluation_metrics.json'),
      fetchJson('/ml_artifacts/reference_predictions.json'),
      fetchJson('/ml_artifacts/training_metadata.json'),
    ])
      .then(
        ([
          isolationForest,
          kmeansModel,
          featureScaler,
          featureMetadata,
          evaluationMetrics,
          referencePredictions,
          trainingMetadata,
        ]) => {
          const artifacts = {
            isolationForest,
            kmeansModel,
            featureScaler,
            featureMetadata,
            evaluationMetrics,
            referencePredictions,
            trainingMetadata,
          };
          const parity = verifyArtifactParity(artifacts);
          return { ...artifacts, parity };
        }
      )
      .catch((err) => {
        artifactsPromise = null;
        throw err;
      });
  }
  return artifactsPromise;
}
