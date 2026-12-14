import { useEffect, useRef, useState } from 'react';
import { Calculator, Minus, Maximize2, Minimize2, X } from 'lucide-react';
import { useCalculator } from '../../context/CalculatorContext';
import CalculatorDisplay from './CalculatorDisplay';
import CalculatorCategories from './CalculatorCategories';
import CalculatorKeypad from './CalculatorKeypad';
import CalculatorHistory from './CalculatorHistory';
import './Calculator.css';

export default function CalculatorPanel() {
  const {
    isOpen,
    setIsOpen,
    isMinimized,
    setIsMinimized,
    isMaximized,
    setIsMaximized,
    activeCategory,
  } = useCalculator();

  const [showShortcuts, setShowShortcuts] = useState(false);
  const [pos, setPos] = useState({ right: 24, bottom: 24 });
  const dragRef = useRef(null);

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!dragRef.current) return;
      const dx = dragRef.current.startX - e.clientX;
      const dy = dragRef.current.startY - e.clientY;
      setPos({
        right: Math.max(8, Math.min(window.innerWidth - 320, dragRef.current.origRight + dx)),
        bottom: Math.max(8, Math.min(window.innerHeight - 120, dragRef.current.origBottom + dy)),
      });
    };
    const handleMouseUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  if (!isOpen) return null;

  const startDrag = (e) => {
    if (window.innerWidth <= 768) return;
    if (e.target.closest('button')) return;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origRight: pos.right,
      origBottom: pos.bottom,
    };
  };

  return (
    <aside
      className={`calc-floating-shell glass-panel ${isMaximized ? 'is-maximized' : ''} ${
        isMinimized ? 'is-minimized' : ''
      }`}
      style={{ right: pos.right, bottom: pos.bottom }}
      aria-label="Quantfolio Scientific and Financial Calculator"
    >
      <div className="calc-header" onMouseDown={startDrag}>
        <div className="calc-title-group">
          <Calculator size={15} color="var(--accent-primary)" />
          <span className="calc-title">Quantfolio Calculator</span>
        </div>

        <div className="calc-header-actions">
          <button
            type="button"
            className="calc-icon-btn"
            onClick={() => setIsMinimized((m) => !m)}
            title={isMinimized ? 'Restore' : 'Minimize'}
            aria-label={isMinimized ? 'Restore calculator' : 'Minimize calculator'}
          >
            <Minus size={14} />
          </button>
          <button
            type="button"
            className="calc-icon-btn"
            onClick={() => {
              setIsMinimized(false);
              setIsMaximized((m) => !m);
            }}
            title={isMaximized ? 'Compact size' : 'Maximize'}
            aria-label={isMaximized ? 'Restore calculator size' : 'Maximize calculator'}
          >
            {isMaximized ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </button>
          <button
            type="button"
            className="calc-icon-btn"
            onClick={() => setIsOpen(false)}
            title="Close calculator (Esc)"
            aria-label="Close calculator"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {!isMinimized && (
        <div className="calc-body">
          <CalculatorDisplay onClose={() => setIsOpen(false)} />

          <CalculatorCategories
            showShortcuts={showShortcuts}
            onToggleShortcuts={() => setShowShortcuts((s) => !s)}
          />

          {showShortcuts && (
            <div className="calc-subpanel surface-card-secondary" style={{ fontSize: 11 }}>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                Keyboard & Hybrid Shortcuts
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '4px 10px',
                  color: 'var(--text-secondary)',
                }}
              >
                <span><kbd className="mono">Enter / =</kbd> Evaluate</span>
                <span><kbd className="mono">Esc</kbd> Clear / Close</span>
                <span><kbd className="mono">Del</kbd> Clear all</span>
                <span><kbd className="mono">↑ / ↓</kbd> History</span>
                <span><kbd className="mono">Alt+S</kbd> sqrt()</span>
                <span><kbd className="mono">Alt+L</kbd> ln()</span>
                <span><kbd className="mono">Alt+G</kbd> log()</span>
                <span><kbd className="mono">Alt+P</kbd> π</span>
                <span><kbd className="mono">Alt+R</kbd> DEG/RAD</span>
                <span><kbd className="mono">Alt+M</kbd> Recall M</span>
              </div>
            </div>
          )}

          {activeCategory === 'history' ? <CalculatorHistory /> : <CalculatorKeypad />}
        </div>
      )}
    </aside>
  );
}
