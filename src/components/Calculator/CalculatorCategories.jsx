import { HelpCircle } from 'lucide-react';
import { useCalculator } from '../../context/CalculatorContext';

const CATEGORIES = [
  { id: 'basic', label: 'Basic' },
  { id: 'scientific', label: 'Scientific' },
  { id: 'statistics', label: 'Stats' },
  { id: 'financial', label: 'Financial' },
  { id: 'history', label: 'History' },
];

export default function CalculatorCategories({ showShortcuts, onToggleShortcuts }) {
  const { activeCategory, setActiveCategory } = useCalculator();

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
      <div
        className="segmented-control"
        role="tablist"
        aria-label="Calculator categories"
        style={{ flex: 1, justifyContent: 'space-between' }}
      >
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={activeCategory === cat.id}
            className={`segmented-btn ${activeCategory === cat.id ? 'active' : ''}`}
            style={{ padding: '4px 7px', fontSize: 11.5 }}
            onClick={() => setActiveCategory(cat.id)}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <button
        type="button"
        className={`calc-icon-btn ${showShortcuts ? 'is-active' : ''}`}
        onClick={onToggleShortcuts}
        title="Keyboard shortcuts reference"
        aria-label="Toggle keyboard shortcuts reference"
        aria-expanded={showShortcuts}
      >
        <HelpCircle size={15} />
      </button>
    </div>
  );
}
