import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { PortfolioProvider } from './context/PortfolioContext';
import { CalculatorProvider } from './context/CalculatorContext';
import ProtectedRoute from './components/Common/ProtectedRoute';
import { PortfolioLoadingState } from './components/Common/EmptyPortfolioState';
import MainLayout from './layouts/MainLayout';

const LoginPage = lazy(() => import('./pages/Auth/LoginPage'));
const Dashboard = lazy(() => import('./pages/Dashboard/Dashboard'));
const Portfolios = lazy(() => import('./pages/Portfolios/Portfolios'));
const PortfolioBuilder = lazy(() => import('./pages/PortfolioBuilder/PortfolioBuilder'));
const Analytics = lazy(() => import('./pages/Analytics/Analytics'));
const RiskAnalysis = lazy(() => import('./pages/RiskAnalysis/RiskAnalysis'));
const Rebalancing = lazy(() => import('./pages/Rebalancing/Rebalancing'));
const Comparison = lazy(() => import('./pages/Comparison/Comparison'));
const Intelligence = lazy(() => import('./pages/Intelligence/Intelligence'));
const Settings = lazy(() => import('./pages/Settings/Settings'));

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <PortfolioProvider>
          <CalculatorProvider>
            <BrowserRouter>
              <Suspense fallback={<PortfolioLoadingState message="Loading Quantfolio view..." />}>
                <Routes>
                  <Route path="/login" element={<LoginPage />} />
                  <Route element={<ProtectedRoute />}>
                    <Route element={<MainLayout />}>
                      <Route path="/" element={<Dashboard />} />
                      <Route path="/portfolios" element={<Portfolios />} />
                      <Route path="/builder" element={<PortfolioBuilder />} />
                      <Route path="/analytics" element={<Analytics />} />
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
            </BrowserRouter>
          </CalculatorProvider>
        </PortfolioProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
