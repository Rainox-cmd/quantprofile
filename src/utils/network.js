// ==========================================================================
// Network Resilience Helpers: Timeouts, Retries, Offline & Error Formatting
// ==========================================================================

const RETRYABLE_HTTP_STATUS = new Set([408, 429, 500, 502, 503, 504]);

export function isNavigatorOffline() {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true }
    );
  });
}

/**
 * Fetches a URL with per-attempt timeout and exponential-backoff retries
 * for poor/unstable network connections.
 */
export async function fetchWithTimeout(
  url,
  options = {},
  { timeoutMs = 12000, retries = 2, retryDelayMs = 600 } = {}
) {
  if (isNavigatorOffline()) {
    throw new Error('You appear to be offline. Check your internet connection and retry.');
  }

  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const externalSignal = options.signal;
    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) controller.abort();
      else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timer);
      if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);

      if (!response.ok && RETRYABLE_HTTP_STATUS.has(response.status) && attempt < retries) {
        await sleep(retryDelayMs * Math.pow(2, attempt), externalSignal);
        continue;
      }
      return response;
    } catch (err) {
      clearTimeout(timer);
      if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
      lastErr = err;

      if (externalSignal?.aborted) {
        throw err;
      }

      if (isNavigatorOffline()) {
        throw new Error('Connection lost while loading data. Please reconnect and retry.');
      }

      if (attempt < retries) {
        await sleep(retryDelayMs * Math.pow(2, attempt), externalSignal);
        continue;
      }
    }
  }

  if (lastErr?.name === 'AbortError') {
    throw new Error('Request timed out due to a slow or unstable network connection.');
  }
  throw lastErr || new Error('Network request failed.');
}

/**
 * Maps Firebase, AbortError, and fetch errors into clear, user-facing messages.
 */
export function formatNetworkError(err, fallback = 'A network error occurred. Please try again.') {
  if (isNavigatorOffline()) {
    return 'You are currently offline. Reconnect to the internet and try again.';
  }

  const code = err?.code || '';
  switch (code) {
    case 'unavailable':
    case 'firestore/unavailable':
      return 'Cloud Firestore is temporarily unreachable. Check your connection and retry.';
    case 'deadline-exceeded':
    case 'firestore/deadline-exceeded':
      return 'The request timed out due to a slow connection. Please try again.';
    case 'permission-denied':
    case 'firestore/permission-denied':
      return 'Permission denied while accessing Cloud Firestore.';
    case 'unauthenticated':
    case 'firestore/unauthenticated':
      return 'Your session expired. Please sign in again.';
    case 'resource-exhausted':
      return 'Request quota exceeded. Please wait a moment and try again.';
    default:
      break;
  }

  if (err?.name === 'AbortError') {
    return 'Request timed out due to a slow or unstable network connection.';
  }

  const msg = err?.message || '';
  if (/failed to fetch|networkerror|network request failed|load failed/i.test(msg)) {
    return 'Network connection failed. Please check your internet connection and retry.';
  }
  return msg || fallback;
}
