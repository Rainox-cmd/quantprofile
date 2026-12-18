import { Link } from 'react-router-dom';
import { usePortfolios } from '../../context/PortfolioContext';

export function PortfolioLoadingState({ message = 'Loading your Cloud Firestore portfolios...' }) {
  return (
    <div className="surface-card card-pad" style={{ textAlign: 'center', padding: 48 }} role="status">
      <p className="text-secondary">{message}</p>
    </div>
  );
}

export function EmptyPortfolioState({
  title = 'No Saved Portfolios Yet',
  description = 'Create a hypothetical portfolio in the Portfolio Builder or load the 3 historical starter presets.',
}) {
  const { portfoliosError, portfoliosLoading, loadStarterPortfolios } = usePortfolios();

  return (
    <div className="surface-card card-pad" style={{ textAlign: 'center', padding: 48 }}>
      <h2 style={{ marginBottom: 8 }}>{title}</h2>
      <p className="text-secondary" style={{ marginBottom: 18 }}>
        {portfoliosError || description}
      </p>
      <div style={{ display: 'inline-flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
        <Link to="/builder?new=1" className="btn btn-primary">
          Open Portfolio Builder
        </Link>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={loadStarterPortfolios}
          disabled={portfoliosLoading}
        >
          {portfoliosLoading ? 'Loading...' : 'Load Starter Portfolios'}
        </button>
      </div>
    </div>
  );
}
