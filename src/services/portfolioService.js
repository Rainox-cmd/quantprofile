// ==========================================================================
// Cloud Firestore Portfolio Service
// Collection path: users/{userId}/portfolios/{portfolioId}
// Strictly scoped to the authenticated user's UID.
// Never stores bulk historical CSV datasets.
// ==========================================================================

import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { db, firebaseConfigError } from './firebase';

function ensureDbAndUid(userId) {
  if (!db) {
    throw new Error(firebaseConfigError || 'Cloud Firestore is not initialized.');
  }
  if (!userId || typeof userId !== 'string') {
    throw new Error('Authenticated user ID is required for portfolio operations.');
  }
  return db;
}

function portfoliosCollectionRef(firestore, userId) {
  return collection(firestore, 'users', userId, 'portfolios');
}

function formatTimestamp(ts) {
  if (!ts) return new Date().toISOString().slice(0, 10);
  if (typeof ts.toDate === 'function') {
    return ts.toDate().toISOString().slice(0, 10);
  }
  if (ts instanceof Date) {
    return ts.toISOString().slice(0, 10);
  }
  return String(ts).slice(0, 10);
}

function sanitizePortfolioPayload(portfolioData) {
  const name = String(portfolioData?.name || '').trim();
  if (!name) {
    throw new Error('Portfolio name is required.');
  }
  if (name.length > 100) {
    throw new Error('Portfolio name must be 100 characters or fewer.');
  }

  const rawHoldings = Array.isArray(portfolioData?.holdings) ? portfolioData.holdings : [];
  if (rawHoldings.length === 0) {
    throw new Error('Portfolio must contain at least one holding.');
  }
  if (rawHoldings.length > 20) {
    throw new Error('Portfolio cannot contain more than 20 holdings.');
  }

  const seenSymbols = new Set();
  const holdings = rawHoldings.map((h) => {
    if (!h || typeof h !== 'object') {
      throw new Error('Invalid holding object.');
    }
    const symbol = String(h.symbol || '').trim().toUpperCase();
    if (!/^[A-Z0-9.-]{1,10}$/.test(symbol)) {
      throw new Error(`Invalid asset symbol: ${symbol || 'unknown'}.`);
    }
    if (seenSymbols.has(symbol)) {
      throw new Error(`Duplicate holding symbol: ${symbol}.`);
    }
    seenSymbols.add(symbol);

    const amount = Math.round((Number(h.amount) + Number.EPSILON) * 100) / 100;
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000) {
      throw new Error(`Invalid holding amount for ${symbol}.`);
    }

    const rawTarget = h.targetPct === undefined || h.targetPct === null ? 0 : Number(h.targetPct);
    const targetPct = Number(rawTarget.toFixed(1));
    if (!Number.isFinite(targetPct) || targetPct < 0 || targetPct > 100) {
      throw new Error(`Invalid target allocation percentage for ${symbol}.`);
    }

    return { symbol, amount, targetPct };
  });

  return {
    name,
    description: String(portfolioData?.description || '').trim().slice(0, 300),
    benchmark: String(portfolioData?.benchmark || 'SPY (S&P 500 ETF)').trim().slice(0, 80),
    isSample: Boolean(portfolioData?.isSample),
    holdings,
  };
}

function mapDocToPortfolio(docSnap) {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    name: data.name || 'Untitled Portfolio',
    description: data.description || '',
    benchmark: data.benchmark || 'SPY (S&P 500 ETF)',
    isSample: Boolean(data.isSample),
    holdings: Array.isArray(data.holdings) ? data.holdings : [],
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

export async function getUserPortfolios(userId) {
  const firestore = ensureDbAndUid(userId);
  const q = query(portfoliosCollectionRef(firestore, userId), orderBy('updatedAt', 'desc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(mapDocToPortfolio);
}

export async function getPortfolioById(userId, portfolioId) {
  const firestore = ensureDbAndUid(userId);
  if (!portfolioId) throw new Error('Portfolio ID is required.');
  const ref = doc(firestore, 'users', userId, 'portfolios', portfolioId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error('Portfolio not found or access denied.');
  }
  return mapDocToPortfolio(snap);
}

export async function createPortfolio(userId, portfolioData) {
  const firestore = ensureDbAndUid(userId);
  const payload = sanitizePortfolioPayload(portfolioData);
  const docRef = await addDoc(portfoliosCollectionRef(firestore, userId), {
    ...payload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  const createdSnap = await getDoc(docRef);
  return createdSnap.exists()
    ? mapDocToPortfolio(createdSnap)
    : {
        id: docRef.id,
        ...payload,
        createdAt: new Date().toISOString().slice(0, 10),
        updatedAt: new Date().toISOString().slice(0, 10),
      };
}

export async function updatePortfolio(userId, portfolioId, portfolioData) {
  const firestore = ensureDbAndUid(userId);
  if (!portfolioId) throw new Error('Portfolio ID is required.');
  const payload = sanitizePortfolioPayload(portfolioData);
  const ref = doc(firestore, 'users', userId, 'portfolios', portfolioId);
  await updateDoc(ref, {
    ...payload,
    updatedAt: serverTimestamp(),
  });
  const updatedSnap = await getDoc(ref);
  return updatedSnap.exists()
    ? mapDocToPortfolio(updatedSnap)
    : {
        id: portfolioId,
        ...payload,
        updatedAt: new Date().toISOString().slice(0, 10),
      };
}

export async function deletePortfolio(userId, portfolioId) {
  const firestore = ensureDbAndUid(userId);
  if (!portfolioId) throw new Error('Portfolio ID is required.');
  const ref = doc(firestore, 'users', userId, 'portfolios', portfolioId);
  await deleteDoc(ref);
}

/**
 * Deletes every portfolio document under users/{userId}/portfolios.
 * Reports exact partial failures instead of silently leaving orphaned data.
 */
export async function deleteAllUserPortfolios(userId) {
  const firestore = ensureDbAndUid(userId);
  const snapshot = await getDocs(portfoliosCollectionRef(firestore, userId));
  let deletedCount = 0;
  const failedIds = [];

  for (const docSnap of snapshot.docs) {
    try {
      await deleteDoc(doc(firestore, 'users', userId, 'portfolios', docSnap.id));
      deletedCount++;
    } catch {
      failedIds.push(docSnap.id);
    }
  }

  if (failedIds.length > 0) {
    throw new Error(
      `Deleted ${deletedCount} portfolio(s), but ${failedIds.length} failed to delete. Account deletion was aborted to avoid orphaned data.`
    );
  }

  return { deletedCount, totalCount: snapshot.docs.length };
}
