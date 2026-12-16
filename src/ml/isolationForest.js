// ==========================================================================
// Pure-JavaScript Isolation Forest Inference (scikit-learn compatible)
// ==========================================================================

const EULER_GAMMA = 0.5772156649015329;

export function avgPathLength(n) {
  if (n <= 1) return 0;
  if (n === 2) return 1;
  return 2 * (Math.log(n - 1) + EULER_GAMMA) - (2 * (n - 1)) / n;
}

export function scaleFeatures(xRaw, scalerJson) {
  const { mean, scale } = scalerJson;
  return xRaw.map((v, i) => (scale[i] > 0 ? (v - mean[i]) / scale[i] : 0));
}

export function scoreIsolationForest(xScaled, modelJson) {
  const trees = modelJson.trees || [];
  if (!trees.length) {
    throw new Error('Isolation Forest model contains no trees.');
  }

  let depthSum = 0;
  for (let t = 0; t < trees.length; t++) {
    const tree = trees[t];
    let node = 0;
    let d = 0;
    while (tree.children_left[node] !== -1) {
      const featIdx = tree.feature[node];
      node =
        xScaled[featIdx] <= tree.threshold[node]
          ? tree.children_left[node]
          : tree.children_right[node];
      d++;
    }
    d += avgPathLength(tree.n_node_samples[node]);
    depthSum += d;
  }

  const meanDepth = depthSum / trees.length;
  const cMax = avgPathLength(modelJson.max_samples);
  const scoreSamples = -(2 ** (-meanDepth / cMax));
  const decisionFunction = scoreSamples - modelJson.offset_;

  return {
    scoreSamples,
    decisionFunction,
    pred: decisionFunction < 0 ? -1 : 1,
    isAnomaly: decisionFunction < 0,
  };
}

export function scoreIsolationForestRaw(xRaw, modelJson, scalerJson) {
  const xScaled = scaleFeatures(xRaw, scalerJson);
  return scoreIsolationForest(xScaled, modelJson);
}
