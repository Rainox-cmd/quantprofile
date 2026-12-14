import { useMemo } from 'react';
import { Delete } from 'lucide-react';
import { useCalculator } from '../../context/CalculatorContext';
import { usePortfolios } from '../../context/PortfolioContext';
import { formatCurrency, getPortfolioTotalValue } from '../../data/mockData';

export default function CalculatorKeypad() {
  const {
    activeCategory,
    insertAtCursor,
    backspaceAtCursor,
    clearAll,
    evaluateCurrent,
    memoryAction,
    result,
    portfolioContextOverride,
  } = useCalculator();

  const { activePortfolio } = usePortfolios();

  const portfolioCtx = useMemo(() => {
    if (portfolioContextOverride) return portfolioContextOverride;
    const total = getPortfolioTotalValue(activePortfolio);
    return {
      name: activePortfolio?.name || 'No Portfolio',
      totalBudget: total,
      allocatedAmount: total,
      remainingBudget: 0,
      holdingsCount: activePortfolio?.holdings?.length || 0,
    };
  }, [portfolioContextOverride, activePortfolio]);

  const memoryRow = (
    <div className="calc-memory-bar" role="group" aria-label="Memory controls">
      {[
        { op: 'MC', tip: 'Memory Clear' },
        { op: 'MR', tip: 'Memory Recall' },
        { op: 'M+', tip: 'Add to Memory' },
        { op: 'M-', tip: 'Subtract from Memory' },
        { op: 'MS', tip: 'Memory Store' },
      ].map((m) => (
        <button
          key={m.op}
          type="button"
          className="calc-key is-sm is-fn"
          onClick={() => memoryAction(m.op)}
          title={m.tip}
        >
          {m.op}
        </button>
      ))}
    </div>
  );

  if (activeCategory === 'basic') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {memoryRow}
        <div className="calc-keypad-grid">
          <button type="button" className="calc-key is-danger" onClick={clearAll} title="All Clear (Delete)">
            AC
          </button>
          <button type="button" className="calc-key" onClick={() => insertAtCursor('(')} title="Left parenthesis">
            (
          </button>
          <button type="button" className="calc-key" onClick={() => insertAtCursor(')')} title="Right parenthesis">
            )
          </button>
          <button type="button" className="calc-key is-op" onClick={backspaceAtCursor} title="Backspace" aria-label="Backspace">
            <Delete size={14} />
          </button>

          <button type="button" className="calc-key is-fn" onClick={() => insertAtCursor('^2')} title="Square">
            x²
          </button>
          <button type="button" className="calc-key is-fn" onClick={() => insertAtCursor('sqrt()', 1)} title="Square root (Alt+S)">
            √x
          </button>
          <button type="button" className="calc-key is-fn" onClick={() => insertAtCursor('%')} title="Percent">
            %
          </button>
          <button type="button" className="calc-key is-op" onClick={() => insertAtCursor(' / ')} title="Divide">
            ÷
          </button>

          <button type="button" className="calc-key" onClick={() => insertAtCursor('7')}>7</button>
          <button type="button" className="calc-key" onClick={() => insertAtCursor('8')}>8</button>
          <button type="button" className="calc-key" onClick={() => insertAtCursor('9')}>9</button>
          <button type="button" className="calc-key is-op" onClick={() => insertAtCursor(' * ')} title="Multiply">
            ×
          </button>

          <button type="button" className="calc-key" onClick={() => insertAtCursor('4')}>4</button>
          <button type="button" className="calc-key" onClick={() => insertAtCursor('5')}>5</button>
          <button type="button" className="calc-key" onClick={() => insertAtCursor('6')}>6</button>
          <button type="button" className="calc-key is-op" onClick={() => insertAtCursor(' - ')} title="Subtract">
            −
          </button>

          <button type="button" className="calc-key" onClick={() => insertAtCursor('1')}>1</button>
          <button type="button" className="calc-key" onClick={() => insertAtCursor('2')}>2</button>
          <button type="button" className="calc-key" onClick={() => insertAtCursor('3')}>3</button>
          <button type="button" className="calc-key is-op" onClick={() => insertAtCursor(' + ')} title="Add">
            +
          </button>

          <button type="button" className="calc-key" onClick={() => insertAtCursor('0')}>0</button>
          <button type="button" className="calc-key" onClick={() => insertAtCursor('.')}>.</button>
          <button
            type="button"
            className="calc-key is-fn"
            onClick={() => insertAtCursor(result !== null ? 'ans' : '0')}
            title="Insert previous result (ans)"
          >
            Ans
          </button>
          <button type="button" className="calc-key is-eq" onClick={evaluateCurrent} title="Evaluate (Enter)">
            =
          </button>
        </div>
      </div>
    );
  }

  if (activeCategory === 'scientific') {
    const sciKeys = [
      { label: 'sin', insert: 'sin()', back: 1, tip: 'Sine' },
      { label: 'cos', insert: 'cos()', back: 1, tip: 'Cosine' },
      { label: 'tan', insert: 'tan()', back: 1, tip: 'Tangent' },
      { label: 'ln', insert: 'ln()', back: 1, tip: 'Natural log (Alt+L)' },
      { label: 'log', insert: 'log()', back: 1, tip: 'Base-10 log (Alt+G)' },

      { label: 'asin', insert: 'asin()', back: 1, tip: 'Inverse sine' },
      { label: 'acos', insert: 'acos()', back: 1, tip: 'Inverse cosine' },
      { label: 'atan', insert: 'atan()', back: 1, tip: 'Inverse tangent' },
      { label: 'logb', insert: 'logb(,)', back: 2, tip: 'Custom base logb(x, base)' },
      { label: 'eˣ', insert: 'exp()', back: 1, tip: 'Exponential e^x' },

      { label: 'sinh', insert: 'sinh()', back: 1, tip: 'Hyperbolic sine' },
      { label: 'cosh', insert: 'cosh()', back: 1, tip: 'Hyperbolic cosine' },
      { label: 'tanh', insert: 'tanh()', back: 1, tip: 'Hyperbolic tangent' },
      { label: 'xʸ', insert: '^', back: 0, tip: 'Exponent' },
      { label: 'ⁿ√x', insert: 'nthrt(,)', back: 2, tip: 'nth root nthrt(x, n)' },

      { label: 'x³', insert: '^3', back: 0, tip: 'Cube' },
      { label: '1/x', insert: 'inv()', back: 1, tip: 'Reciprocal' },
      { label: '|x|', insert: 'abs()', back: 1, tip: 'Absolute value' },
      { label: 'n!', insert: '!', back: 0, tip: 'Factorial' },
      { label: 'mod', insert: ' % ', back: 0, tip: 'Modulo remainder' },

      { label: 'π', insert: 'pi', back: 0, tip: 'Pi constant (Alt+P)' },
      { label: 'e', insert: 'e', back: 0, tip: 'Euler constant' },
      { label: 'floor', insert: 'floor()', back: 1, tip: 'Floor' },
      { label: 'ceil', insert: 'ceil()', back: 1, tip: 'Ceiling' },
      { label: 'round', insert: 'round(,2)', back: 3, tip: 'Round(x, decimals)' },
    ];

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {memoryRow}
        <div className="calc-keypad-grid cols-5">
          {sciKeys.map((k) => (
            <button
              key={k.label}
              type="button"
              className="calc-key is-fn"
              onClick={() => insertAtCursor(k.insert, k.back)}
              title={k.tip}
            >
              {k.label}
            </button>
          ))}
        </div>
        <div className="calc-keypad-grid">
          <button type="button" className="calc-key is-danger" onClick={clearAll}>AC</button>
          <button type="button" className="calc-key" onClick={() => insertAtCursor(', ')}>,</button>
          <button type="button" className="calc-key is-op" onClick={backspaceAtCursor} aria-label="Backspace">
            <Delete size={14} />
          </button>
          <button type="button" className="calc-key is-eq" onClick={evaluateCurrent}>=</button>
        </div>
      </div>
    );
  }

  if (activeCategory === 'statistics') {
    const statKeys = [
      { label: 'mean', insert: 'mean(,)', back: 2, tip: 'Arithmetic mean(a,b,...)' },
      { label: 'gmean', insert: 'gmean(,)', back: 2, tip: 'Geometric mean(a,b,...)' },
      { label: 'median', insert: 'median(,)', back: 2, tip: 'Median(a,b,...)' },
      { label: 'sum', insert: 'sum(,)', back: 2, tip: 'Summation sum(a,b,...)' },

      { label: 'std', insert: 'std(,)', back: 2, tip: 'Sample std dev std(a,b,...)' },
      { label: 'var', insert: 'var(,)', back: 2, tip: 'Sample variance var(a,b,...)' },
      { label: 'min', insert: 'min(,)', back: 2, tip: 'Minimum min(a,b,...)' },
      { label: 'max', insert: 'max(,)', back: 2, tip: 'Maximum max(a,b,...)' },

      { label: 'gcd', insert: 'gcd(,)', back: 2, tip: 'Greatest common divisor' },
      { label: 'lcm', insert: 'lcm(,)', back: 2, tip: 'Least common multiple' },
      { label: 'nPr', insert: 'nPr(,)', back: 2, tip: 'Permutations nPr(n,r)' },
      { label: 'nCr', insert: 'nCr(,)', back: 2, tip: 'Combinations nCr(n,r)' },

      { label: '%Chg', insert: 'pctchg(,)', back: 2, tip: 'Percentage change pctchg(from, to)' },
      { label: '|Diff|', insert: 'absdiff(,)', back: 2, tip: 'Absolute difference' },
      { label: 'RelDiff', insert: 'reldiff(,)', back: 2, tip: 'Relative difference (%)' },
      { label: 'trunc', insert: 'trunc()', back: 1, tip: 'Truncate decimals' },
    ];

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="calc-keypad-grid">
          {statKeys.map((k) => (
            <button
              key={k.label}
              type="button"
              className="calc-key is-fn"
              onClick={() => insertAtCursor(k.insert, k.back)}
              title={k.tip}
            >
              {k.label}
            </button>
          ))}
        </div>
        <div className="calc-keypad-grid">
          <button type="button" className="calc-key is-danger" onClick={clearAll}>AC</button>
          <button type="button" className="calc-key" onClick={() => insertAtCursor(', ')}>,</button>
          <button type="button" className="calc-key is-op" onClick={backspaceAtCursor} aria-label="Backspace">
            <Delete size={14} />
          </button>
          <button type="button" className="calc-key is-eq" onClick={evaluateCurrent}>=</button>
        </div>
      </div>
    );
  }

  // Financial & Read-Only Portfolio Context
  const finKeys = [
    { label: 'Alloc %', insert: `allocpct(, ${portfolioCtx.totalBudget || 100000})`, back: String(portfolioCtx.totalBudget || 100000).length + 3, tip: 'allocpct(amount, budget)' },
    { label: 'Alloc $', insert: `allocamt(, ${portfolioCtx.totalBudget || 100000})`, back: String(portfolioCtx.totalBudget || 100000).length + 3, tip: 'allocamt(pct, budget)' },
    { label: 'Return %', insert: 'retpct(, )', back: 3, tip: 'retpct(initial, ending)' },
    { label: 'CAGR %', insert: 'cagr(, , )', back: 5, tip: 'cagr(initial, ending, years)' },
    { label: 'Sharpe', insert: 'sharpe(, 1, )', back: 5, tip: 'sharpe(annRetPct, rfPct, annVolPct)' },
    { label: '% Of', insert: 'pctof(, )', back: 3, tip: 'pctof(value, pct)' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="calc-subpanel surface-card-secondary">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>
            Portfolio Context (Read-Only): {portfolioCtx.name}
          </span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          <button
            type="button"
            className="calc-key is-sm"
            onClick={() => insertAtCursor(String(portfolioCtx.totalBudget || 0))}
            title="Insert portfolio budget"
          >
            Budget: {formatCurrency(portfolioCtx.totalBudget || 0)}
          </button>
          <button
            type="button"
            className="calc-key is-sm"
            onClick={() => insertAtCursor(String(portfolioCtx.allocatedAmount || 0))}
            title="Insert allocated amount"
          >
            Allocated: {formatCurrency(portfolioCtx.allocatedAmount || 0)}
          </button>
          <button
            type="button"
            className="calc-key is-sm"
            onClick={() => insertAtCursor(String(portfolioCtx.remainingBudget || 0))}
            title="Insert remaining unallocated budget"
          >
            Remaining: {formatCurrency(portfolioCtx.remainingBudget || 0)}
          </button>
        </div>
      </div>

      <div className="calc-keypad-grid cols-3">
        {finKeys.map((k) => (
          <button
            key={k.label}
            type="button"
            className="calc-key is-fn"
            onClick={() => insertAtCursor(k.insert, k.back)}
            title={k.tip}
          >
            {k.label}
          </button>
        ))}
      </div>

      <div className="calc-keypad-grid">
        <button type="button" className="calc-key is-danger" onClick={clearAll}>AC</button>
        <button type="button" className="calc-key" onClick={() => insertAtCursor(', ')}>,</button>
        <button type="button" className="calc-key is-op" onClick={backspaceAtCursor} aria-label="Backspace">
          <Delete size={14} />
        </button>
        <button type="button" className="calc-key is-eq" onClick={evaluateCurrent}>=</button>
      </div>
    </div>
  );
}
