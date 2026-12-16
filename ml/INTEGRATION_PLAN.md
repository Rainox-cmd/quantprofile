# Quantfolio — ML Model Export & React Integration Plan

This document defines the Phase 5–7 export specification and React integration architecture. **No ML dashboard or untrained model integration has been added yet**; implementation begins only after you execute `ml/quantfolio_ml_training.ipynb` in Google Colab and place the exported artifacts into `public/ml_artifacts/`.

---

## 1. Expected Artifact Directory (`ml_artifacts/` → `public/ml_artifacts/`)

Once trained in Google Colab, download `ml_artifacts.zip` and extract its 7 JSON files into `public/ml_artifacts/`:

| File | Contents | Estimated Size |
|---|---|---|
| `isolation_forest.json` | 100 trees (`children_left`, `children_right`, `feature`, `threshold`, `n_node_samples`), `max_samples`, `offset_`, `contamination` | ~180–350 KB |
| `kmeans_model.json` | `n_clusters`, `centroids_scaled`, `centroids_original`, `cluster_profiles`, `silhouette_score` | ~2–4 KB |
| `feature_scaler.json` | `StandardScaler` `mean` and `scale` arrays + `feature_names` | ~1 KB |
| `feature_metadata.json` | Feature descriptions, rolling windows, leakage rules | ~2 KB |
| `evaluation_metrics.json` | Train/test split dates, anomaly rates, silhouette sweep (`k=2..6`) | ~2 KB |
| `reference_predictions.json` | 25 fixed test vectors with Python `score_samples`, `decision_function`, `pred`, `kmeans_cluster` | ~8–15 KB |
| `training_metadata.json` | 23 symbols, date coverage (`2005-02-25`–`2017-11-10`), `scikit-learn` version, assumptions | ~2 KB |

**Total expected artifact size:** ~200–400 KB (lightweight enough for instant browser loading, zero Python backend).

---

## 2. Python-to-JavaScript Inference Compatibility

Pure JavaScript inference will reproduce `scikit-learn` outputs to `< 1e-9` numerical tolerance:

1. **StandardScaler**:
   $$x_{\text{scaled}}[j] = \frac{x[j] - \text{mean}[j]}{\text{scale}[j]}$$
2. **Isolation Forest**:
   - Traverse each exported tree `t` from node `0`: if `x_scaled[feature[node]] <= threshold[node]` go to `children_left[node]`, else `children_right[node]`, incrementing `depth`.
   - At leaf (`children_left[node] === -1`), add average path length `c(n_node_samples[node])`, where:
     - `c(n) = 0` (`n <= 1`), `1` (`n == 2`), `2 * (ln(n - 1) + 0.5772156649015329) - 2 * (n - 1) / n` (`n > 2`).
   - `meanDepth = sum(treeDepths) / n_estimators`
   - `scoreSamples = -(2 ** (-meanDepth / c(max_samples)))`
   - `decisionFunction = scoreSamples - offset_`
   - `isAnomaly = decisionFunction < 0` (`-1` in scikit-learn)
3. **K-Means Clustering**:
   - Compute squared Euclidean distance from `x_scaled` to each `centroids_scaled[k]`; assign `argmin(distance)`.

Before enabling ML UI in Stage 2, a Node.js verification test will run JS inference on `reference_predictions.json` and assert `maxAbsDiff < 1e-9`.

---

## 3. Planned React Integration Architecture (Stage 2)

```text
public/ml_artifacts/*.json
        │
        ▼ (fetched & cached once)
src/services/mlService.js
        │
        ▼ (pure JS inference, zero side effects)
src/ml/
  ├── featureBuilder.js      (computes aligned rolling features from historical CSVs)
  ├── isolationForest.js     (pure JS tree traversal & anomaly scoring)
  └── kmeansRegimes.js       (pure JS centroid distance & regime assignment)
        │
        ▼ (read-only hooks/views; never mutates saved portfolios)
Existing Analytics / Risk Analysis + Stage 2 Intelligence Views
```

- **Strict Boundaries**:
  - ML inference lives in `src/ml/` (separate from `src/calculations/` and React components).
  - Model JSONs are loaded once and cached in `mlService.js` (no repeated parsing).
  - ML outputs are strictly **read-only analytical annotations** (never modify saved Firestore portfolios).
  - Zero Python backend, Docker, Cloud Functions, or paid APIs.
