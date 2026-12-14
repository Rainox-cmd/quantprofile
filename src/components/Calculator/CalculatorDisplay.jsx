import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { useCalculator } from '../../context/CalculatorContext';
import { formatCalculatorResult } from '../../calculations/calculator/formatting';

export default function CalculatorDisplay({ onClose }) {
  const {
    expression,
    setExpression,
    result,
    error,
    angleMode,
    toggleAngleMode,
    memory,
    inputRef,
    syncSelectionFromInput,
    evaluateCurrent,
    clearAll,
    navigateHistory,
    insertAtCursor,
    setError,
  } = useCalculator();

  const [copied, setCopied] = useState(false);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === '=') {
      e.preventDefault();
      evaluateCurrent();
      return;
    }
    if (e.key === 'Delete') {
      e.preventDefault();
      clearAll();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      if (expression.trim()) {
        clearAll();
      } else if (onClose) {
        onClose();
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      navigateHistory('up');
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      navigateHistory('down');
      return;
    }

    // Scientific & memory Alt shortcuts
    if (e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 's') {
        e.preventDefault();
        insertAtCursor('sqrt()', 1);
      } else if (k === 'l') {
        e.preventDefault();
        insertAtCursor('ln()', 1);
      } else if (k === 'g') {
        e.preventDefault();
        insertAtCursor('log()', 1);
      } else if (k === 'p') {
        e.preventDefault();
        insertAtCursor('pi');
      } else if (k === 'r') {
        e.preventDefault();
        toggleAngleMode();
      } else if (k === 'm') {
        e.preventDefault();
        insertAtCursor(String(memory));
      }
    }
  };

  const handleCopyResult = async () => {
    if (result === null || result === undefined) return;
    try {
      await navigator.clipboard.writeText(String(result));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="calc-display">
      <div className="calc-display-meta">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className="badge badge-sample"
            onClick={toggleAngleMode}
            title="Toggle Degrees / Radians (Alt+R)"
          >
            {angleMode}
          </button>
          {memory !== 0 && (
            <span className="badge badge-neutral mono" title={`Memory: ${memory}`}>
              M: {formatCalculatorResult(memory)}
            </span>
          )}
        </div>
        <span className="text-muted" style={{ fontSize: 10.5 }}>
          Enter to evaluate · ↑↓ history
        </span>
      </div>

      <input
        ref={inputRef}
        type="text"
        className="calc-expr-input"
        value={expression}
        onChange={(e) => {
          setError('');
          setExpression(e.target.value);
          syncSelectionFromInput();
        }}
        onSelect={syncSelectionFromInput}
        onClick={syncSelectionFromInput}
        onKeyUp={syncSelectionFromInput}
        onKeyDown={handleKeyDown}
        placeholder="Type expression (e.g. 100000 * 25%, sqrt(144), cagr(100,140,2))..."
        aria-label="Calculator expression"
      />

      {error ? (
        <div className="calc-error-msg" role="alert">
          {error}
        </div>
      ) : (
        <div className="calc-result-row">
          <span className="text-muted" style={{ fontSize: 11.5 }}>
            =
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <span className="calc-result-value num" aria-live="polite">
              {result !== null ? formatCalculatorResult(result) : '0'}
            </span>
            {result !== null && (
              <button
                type="button"
                className="calc-icon-btn"
                onClick={handleCopyResult}
                title="Copy full-precision result"
                aria-label="Copy calculation result"
              >
                {copied ? <Check size={13} color="var(--color-positive)" /> : <Copy size={13} />}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
