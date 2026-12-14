import { usePortfolios } from '../../context/PortfolioContext';
import { useTheme } from '../../context/ThemeContext';

export function PortfolioSelector({ label = 'Active Portfolio', value, onChange }) {
  const { portfolios, activePortfolioId, setActivePortfolioId } = usePortfolios();
  const currentId = value !== undefined ? value : activePortfolioId;
  const handleChange = onChange || setActivePortfolioId;

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      {label && (
        <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>
          {label}
        </span>
      )}
      <select
        className="select"
        value={currentId}
        onChange={(e) => handleChange(e.target.value)}
        aria-label={label}
      >
        {portfolios.map((pf) => (
          <option key={pf.id} value={pf.id}>
            {pf.name}
          </option>
        ))}
      </select>
    </div>
  );
}

export function SampleDataBadge() {
  const { prefs } = useTheme();
  if (!prefs.showSampleBadge) return null;

  return (
    <span
      className="badge badge-sample"
      title="Historical educational dataset (2015-11-10 to 2017-11-10). Not live market prices and does not predict future performance."
    >
      Historical Data (2015–2017)
    </span>
  );
}
