import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { INITIAL_PORTFOLIOS, RECENT_ACTIVITY } from '../data/mockData';
import { loadAllMarketData } from '../services/marketDataService';
import {
  createPortfolio as fsCreatePortfolio,
  updatePortfolio as fsUpdatePortfolio,
  deletePortfolio as fsDeletePortfolio,
  deleteAllUserPortfolios as fsDeleteAllUserPortfolios,
  getUserPortfolios,
} from '../services/portfolioService';
import { useAuth } from './AuthContext';
import { formatNetworkError } from '../utils/network';

const PortfolioContext = createContext(null);

export function PortfolioProvider({ children }) {
  const { user } = useAuth();
  const [portfolios, setPortfolios] = useState([]);
  const [portfoliosLoading, setPortfoliosLoading] = useState(false);
  const [portfoliosError, setPortfoliosError] = useState(null);
  const [activePortfolioId, setActivePortfolioId] = useState('');
  const [activity, setActivity] = useState(RECENT_ACTIVITY);

  const [marketData, setMarketData] = useState({
    loading: false,
    error: null,
    metadata: null,
    recordsMap: null,
  });

  const fetchMarketData = useCallback(async () => {
    if (!user?.uid) return null;
    setMarketData((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const { metadata, recordsMap } = await loadAllMarketData();
      setMarketData({
        loading: false,
        error: null,
        metadata,
        recordsMap,
      });
      return { metadata, recordsMap };
    } catch (err) {
      setMarketData({
        loading: false,
        error: formatNetworkError(err, 'Failed to load historical market CSV files.'),
        metadata: null,
        recordsMap: null,
      });
      return null;
    }
  }, [user?.uid]);

  const ensureMarketData = useCallback(() => {
    if (!user?.uid) return null;
    if (marketData.loading || marketData.recordsMap || marketData.error) return null;
    return fetchMarketData();
  }, [user?.uid, marketData.loading, marketData.recordsMap, marketData.error, fetchMarketData]);

  const refreshPortfolios = useCallback(async () => {
    if (!user?.uid) {
      setPortfolios([]);
      setActivePortfolioId('');
      setPortfoliosError(null);
      setActivity(RECENT_ACTIVITY);
      return;
    }

    setPortfoliosLoading(true);
    setPortfoliosError(null);
    try {
      const list = await getUserPortfolios(user.uid);
      setPortfolios(list);
      setActivePortfolioId((prevId) => {
        if (prevId && list.some((p) => p.id === prevId)) return prevId;
        return list[0]?.id || '';
      });
    } catch (err) {
      setPortfoliosError(
        formatNetworkError(err, 'Unable to load portfolios from Cloud Firestore.')
      );
    } finally {
      setPortfoliosLoading(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    refreshPortfolios();
  }, [refreshPortfolios]);

  const activePortfolio = useMemo(() => {
    return portfolios.find((p) => p.id === activePortfolioId) || portfolios[0] || null;
  }, [portfolios, activePortfolioId]);

  const logActivity = (action, detail, portfolioName) => {
    const today = new Date().toISOString().slice(0, 10);
    setActivity((prev) => [
      {
        id: `act-${Date.now()}`,
        date: today,
        action,
        detail,
        portfolio: portfolioName,
      },
      ...prev.slice(0, 11),
    ]);
  };

  const savePortfolio = async (portfolioInput) => {
    if (!user?.uid) {
      throw new Error('You must be signed in to save a portfolio.');
    }
    setPortfoliosError(null);

    const isExisting =
      Boolean(portfolioInput.id) && portfolios.some((p) => p.id === portfolioInput.id);

    let saved;
    try {
      saved = isExisting
        ? await fsUpdatePortfolio(user.uid, portfolioInput.id, portfolioInput)
        : await fsCreatePortfolio(user.uid, portfolioInput);
    } catch (err) {
      throw new Error(formatNetworkError(err, 'Unable to save portfolio to Cloud Firestore.'));
    }

    setPortfolios((prev) => {
      if (isExisting) {
        return prev.map((p) => (p.id === saved.id ? saved : p));
      }
      return [saved, ...prev];
    });

    setActivePortfolioId(saved.id);
    logActivity(
      isExisting ? 'Portfolio Updated' : 'Portfolio Created',
      `${saved.holdings.length} holdings saved to Firestore`,
      saved.name
    );
    return saved;
  };

  const deletePortfolio = async (id) => {
    if (!user?.uid) {
      throw new Error('You must be signed in to delete a portfolio.');
    }
    const target = portfolios.find((p) => p.id === id);
    try {
      await fsDeletePortfolio(user.uid, id);
    } catch (err) {
      throw new Error(formatNetworkError(err, 'Unable to delete portfolio from Cloud Firestore.'));
    }
    setPortfolios((prev) => prev.filter((p) => p.id !== id));
    if (activePortfolioId === id) {
      const next = portfolios.filter((p) => p.id !== id);
      setActivePortfolioId(next[0]?.id || '');
    }
    if (target) {
      logActivity('Portfolio Deleted', 'Removed from Cloud Firestore', target.name);
    }
  };

  const duplicatePortfolio = async (id) => {
    if (!user?.uid) return null;
    const source = portfolios.find((p) => p.id === id);
    if (!source) return null;
    let created;
    try {
      created = await fsCreatePortfolio(user.uid, {
        name: `${source.name} (Copy)`,
        description: source.description,
        benchmark: source.benchmark,
        isSample: false,
        holdings: source.holdings,
      });
    } catch (err) {
      throw new Error(formatNetworkError(err, 'Unable to duplicate portfolio in Cloud Firestore.'));
    }
    setPortfolios((prev) => [created, ...prev]);
    setActivePortfolioId(created.id);
    logActivity('Portfolio Duplicated', `Cloned from ${source.name}`, created.name);
    return created;
  };

  const loadStarterPortfolios = async () => {
    if (!user?.uid) return;
    setPortfoliosLoading(true);
    setPortfoliosError(null);
    try {
      const createdList = [];
      for (const preset of INITIAL_PORTFOLIOS) {
        const created = await fsCreatePortfolio(user.uid, {
          name: preset.name,
          description: preset.description,
          benchmark: preset.benchmark,
          isSample: true,
          holdings: preset.holdings,
        });
        createdList.push(created);
      }
      setPortfolios((prev) => [...createdList, ...prev]);
      if (createdList[0]) {
        setActivePortfolioId(createdList[0].id);
      }
      logActivity('Starter Portfolios Loaded', 'Saved 3 historical presets to Firestore', 'Workspace');
      return true;
    } catch (err) {
      setPortfoliosError(formatNetworkError(err, 'Unable to create starter portfolios.'));
      return false;
    } finally {
      setPortfoliosLoading(false);
    }
  };

  const deleteAllUserData = async () => {
    if (!user?.uid) {
      throw new Error('Authenticated user ID is required.');
    }
    const result = await fsDeleteAllUserPortfolios(user.uid);
    setPortfolios([]);
    setActivePortfolioId('');
    setPortfoliosError(null);
    setActivity(RECENT_ACTIVITY);
    return result;
  };

  return (
    <PortfolioContext.Provider
      value={{
        portfolios,
        portfoliosLoading,
        portfoliosError,
        refreshPortfolios,
        activePortfolio,
        activePortfolioId,
        setActivePortfolioId,
        savePortfolio,
        deletePortfolio,
        deleteAllUserData,
        duplicatePortfolio,
        loadStarterPortfolios,
        activity,
        logActivity,
        marketData,
        ensureMarketData,
        reloadMarketData: fetchMarketData,
      }}
    >
      {children}
    </PortfolioContext.Provider>
  );
}

export function usePortfolios() {
  const ctx = useContext(PortfolioContext);
  if (!ctx) {
    throw new Error('usePortfolios must be used within PortfolioProvider');
  }
  return ctx;
}

export function useEnsureMarketData() {
  const { ensureMarketData } = usePortfolios();
  useEffect(() => {
    ensureMarketData();
  }, [ensureMarketData]);
}
