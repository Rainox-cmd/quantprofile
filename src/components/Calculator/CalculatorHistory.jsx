import { useState } from 'react';
import { Copy, Check, Trash2, CornerDownLeft } from 'lucide-react';
import { useCalculator } from '../../context/CalculatorContext';

export default function CalculatorHistory() {
  const { history, clearHistory, loadHistoryExpression, insertAtCursor } = useCalculator();
  const [copiedId, setCopiedId] = useState(null);

  const handleCopy = async (item) => {
    try {
      await navigator.clipboard.writeText(String(item.result));
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  };

  if (history.length === 0) {
    return (
      <div
        className="surface-card-secondary"
        style={{ padding: '20px 12px', textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}
      >
        No calculations recorded yet. Evaluate an expression to save it to history.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span className="text-secondary" style={{ fontSize: 11.5, fontWeight: 500 }}>
          Recent Calculations ({history.length})
        </span>
        <button type="button" className="btn btn-danger-ghost btn-sm" onClick={clearHistory}>
          <Trash2 size={12} />
          Clear
        </button>
      </div>

      <div className="calc-history-list">
        {history.map((item) => (
          <div key={item.id} className="calc-history-item surface-card-secondary">
            <button
              type="button"
              onClick={() => loadHistoryExpression(item.expression)}
              style={{ textAlign: 'left', minWidth: 0, flex: 1 }}
              title="Click to edit expression"
            >
              <div
                className="mono text-secondary"
                style={{
                  fontSize: 11.5,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {item.expression}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="mono" style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent-primary)' }}>
                  = {item.formatted}
                </span>
                <span className="text-muted" style={{ fontSize: 10 }}>
                  {item.timestamp}
                </span>
              </div>
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
              <button
                type="button"
                className="calc-icon-btn"
                onClick={() => insertAtCursor(String(item.result))}
                title="Insert result into current expression"
                aria-label="Insert result"
              >
                <CornerDownLeft size={13} />
              </button>
              <button
                type="button"
                className="calc-icon-btn"
                onClick={() => handleCopy(item)}
                title="Copy result"
                aria-label="Copy result"
              >
                {copiedId === item.id ? (
                  <Check size={13} color="var(--color-positive)" />
                ) : (
                  <Copy size={13} />
                )}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
