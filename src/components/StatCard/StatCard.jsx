import './StatCard.css';

export default function StatCard({
  label,
  value,
  subValue,
  tone = 'neutral',
  icon: Icon,
  highlight = false,
}) {
  return (
    <div className={`stat-card ${highlight ? 'glass-panel' : 'surface-card'}`}>
      <div className="stat-card-top">
        <span className="stat-label">{label}</span>
        {Icon && (
          <span className="stat-icon">
            <Icon size={14} />
          </span>
        )}
      </div>
      <div className={`stat-value num ${tone !== 'neutral' ? `text-${tone}` : ''}`}>
        {value}
      </div>
      {subValue && <div className="stat-sub num">{subValue}</div>}
    </div>
  );
}
