import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { PortfolioProvider } from './context/PortfolioContext';
import { CalculatorProvider } from './context/CalculatorContext';
import ProtectedRoute from './components/Common/ProtectedRoute';
import ErrorBoundary from './components/Common/ErrorBoundary';
import { PortfolioLoadingState } from './components/Common/EmptyPortfolioState';
import MainLayout from './layouts/MainLayout';

function lazyWithRetry(importer) {
  return lazy(() =>
    importer().catch((err) => {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          importer().then(resolve).catch(() => reject(err));
        }, 250);
      });
    })
  );
}

const LoginPage = lazyWithRetry(() => import('./pages/Auth/LoginPage'));
const Dashboard = lazyWithRetry(() => import('./pages/Dashboard/Dashboard'));
const Portfolios = lazyWithRetry(() => import('./pages/Portfolios/Portfolios'));
const PortfolioBuilder = lazyWithRetry(() => import('./pages/PortfolioBuilder/PortfolioBuilder'));
const Performance = lazyWithRetry(() => import('./pages/Performance/Performance'));
const RiskAnalysis = lazyWithRetry(() => import('./pages/RiskAnalysis/RiskAnalysis'));
const Rebalancing = lazyWithRetry(() => import('./pages/Rebalancing/Rebalancing'));
const Comparison = lazyWithRetry(() => import('./pages/Comparison/Comparison'));
const Intelligence = lazyWithRetry(() => import('./pages/Intelligence/Intelligence'));
const Settings = lazyWithRetry(() => import('./pages/Settings/Settings'));

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <PortfolioProvider>
          <CalculatorProvider>
            <BrowserRouter>
              <ErrorBoundary>
                <Suspense fallback={<PortfolioLoadingState message="Loading Quantfolio view..." />}>
                  <Routes>
                    <Route path="/login" element={<LoginPage />} />
                    <Route element={<ProtectedRoute />}>
                      <Route element={<MainLayout />}>
                        <Route path="/" element={<Dashboard />} />
                        <Route path="/portfolios" element={<Portfolios />} />
                        <Route path="/builder" element={<PortfolioBuilder />} />
                        <Route path="/analytics" element={<Performance />} />
                        <Route path="/risk" element={<RiskAnalysis />} />
                        <Route path="/rebalancing" element={<Rebalancing />} />
                        <Route path="/comparison" element={<Comparison />} />
                        <Route path="/intelligence" element={<Intelligence />} />
                        <Route path="/settings" element={<Settings />} />
                        <Route path="*" element={<Navigate to="/" replace />} />
                      </Route>
                    </Route>
                  </Routes>
                </Suspense>
              </ErrorBoundary>
            </BrowserRouter>
          </CalculatorProvider>
        </PortfolioProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
