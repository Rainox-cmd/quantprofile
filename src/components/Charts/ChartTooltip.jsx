export default function ChartTooltip({ active, payload, label, suffix = '%', formatter }) {
  if (!active || !payload || !payload.length) return null;

  return (
    <div
      className="glass-panel"
      style={{
        padding: '8px 11px',
        minWidth: 155,
        fontSize: 12,
      }}
    >
      {label && (
        <div
          className="mono"
          style={{
            fontSize: 11,
            color: 'var(--text-muted)',
            marginBottom: 5,
            borderBottom: '1px solid var(--border-subtle)',
            paddingBottom: 4,
          }}
        >
          {label}
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {payload.map((entry) => {
          const val = formatter ? formatter(entry.value, entry) : `${entry.value > 0 && suffix === '%' ? '+' : ''}${entry.value}${suffix}`;
          return (
            <div
              key={entry.dataKey}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)' }}>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    backgroundColor: entry.color,
                    display: 'inline-block',
                  }}
                />
                {entry.name}
              </span>
              <span className="num" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                {val}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
