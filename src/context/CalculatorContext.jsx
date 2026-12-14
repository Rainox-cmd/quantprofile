import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { evaluateExpression } from '../calculations/calculator/expressionParser';
import { formatCalculatorResult } from '../calculations/calculator/formatting';

const CalculatorContext = createContext(null);

const OPEN_KEY = 'quantfolio-calc-open';
const HISTORY_KEY = 'quantfolio-calc-history';
const ANGLE_KEY = 'quantfolio-calc-angle';
const MEMORY_KEY = 'quantfolio-calc-memory';

export function CalculatorProvider({ children }) {
  const [isOpen, setIsOpen] = useState(() => {
    try {
      return localStorage.getItem(OPEN_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [activeCategory, setActiveCategory] = useState('basic'); // 'basic' | 'scientific' | 'statistics' | 'financial' | 'history'
  const [angleMode, setAngleMode] = useState(() => {
    try {
      return localStorage.getItem(ANGLE_KEY) === 'RAD' ? 'RAD' : 'DEG';
    } catch {
      return 'DEG';
    }
  });

  const [expression, setExpression] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [memory, setMemory] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(MEMORY_KEY));
      return Number.isFinite(saved) ? saved : 0;
    } catch {
      return 0;
    }
  });
  const [history, setHistory] = useState(() => {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [portfolioContextOverride, setPortfolioContextOverride] = useState(null);

  const inputRef = useRef(null);
  const selectionRef = useRef({ start: 0, end: 0 });

  useEffect(() => {
    try {
      localStorage.setItem(OPEN_KEY, String(isOpen));
    } catch {
      // ignore
    }
  }, [isOpen]);

  useEffect(() => {
    try {
      localStorage.setItem(ANGLE_KEY, angleMode);
    } catch {
      // ignore
    }
  }, [angleMode]);

  useEffect(() => {
    try {
      localStorage.setItem(MEMORY_KEY, String(memory));
    } catch {
      // ignore
    }
  }, [memory]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 40)));
    } catch {
      // ignore
    }
  }, [history]);

  const syncSelectionFromInput = useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    selectionRef.current = {
      start: el.selectionStart ?? expression.length,
      end: el.selectionEnd ?? expression.length,
    };
  }, [expression.length]);

  const focusWithCursor = useCallback((cursorPos) => {
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      const pos = Math.max(0, Math.min(cursorPos, el.value.length));
      el.setSelectionRange(pos, pos);
      selectionRef.current = { start: pos, end: pos };
    });
  }, []);

  /**
   * Hybrid insert: inserts text at the exact cursor/selection position in the
   * expression input so keyboard and mouse work seamlessly together.
   */
  const insertAtCursor = useCallback(
    (text, cursorBackOffset = 0) => {
      setError('');
      setExpression((prev) => {
        const el = inputRef.current;
        const start =
          el && document.activeElement === el
            ? el.selectionStart ?? prev.length
            : selectionRef.current.start ?? prev.length;
        const end =
          el && document.activeElement === el
            ? el.selectionEnd ?? prev.length
            : selectionRef.current.end ?? prev.length;

        const safeStart = Math.max(0, Math.min(start, prev.length));
        const safeEnd = Math.max(safeStart, Math.min(end, prev.length));
        const next = prev.slice(0, safeStart) + text + prev.slice(safeEnd);
        const nextPos = safeStart + text.length - cursorBackOffset;
        focusWithCursor(nextPos);
        return next;
      });
    },
    [focusWithCursor]
  );

  const backspaceAtCursor = useCallback(() => {
    setError('');
    setExpression((prev) => {
      if (!prev) return '';
      const el = inputRef.current;
      const start =
        el && document.activeElement === el
          ? el.selectionStart ?? prev.length
          : selectionRef.current.start ?? prev.length;
      const end =
        el && document.activeElement === el
          ? el.selectionEnd ?? prev.length
          : selectionRef.current.end ?? prev.length;

      if (start !== end) {
        const next = prev.slice(0, start) + prev.slice(end);
        focusWithCursor(start);
        return next;
      }
      if (start <= 0) return prev;
      const next = prev.slice(0, start - 1) + prev.slice(start);
      focusWithCursor(start - 1);
      return next;
    });
  }, [focusWithCursor]);

  const clearAll = useCallback(() => {
    setExpression('');
    setResult(null);
    setError('');
    setHistoryIndex(-1);
    focusWithCursor(0);
  }, [focusWithCursor]);

  const evaluateCurrent = useCallback(() => {
    setError('');
    try {
      const val = evaluateExpression(expression, {
        angleMode,
        ans: result ?? 0,
        memory,
      });
      setResult(val);
      setHistoryIndex(-1);
      setHistory((prev) => [
        {
          id: `calc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          expression: expression.trim(),
          result: val,
          formatted: formatCalculatorResult(val),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          category: activeCategory,
        },
        ...prev.slice(0, 39),
      ]);
      return val;
    } catch (err) {
      setError(err?.message || 'Invalid expression.');
      return null;
    }
  }, [expression, angleMode, result, memory, activeCategory]);

  const memoryAction = useCallback(
    (op) => {
      setError('');
      if (op === 'MC') {
        setMemory(0);
        return;
      }
      if (op === 'MR') {
        insertAtCursor(String(memory));
        return;
      }
      // For MS, M+, M-: use current result or evaluate current expression
      let targetVal = result;
      if (expression.trim()) {
        try {
          targetVal = evaluateExpression(expression, {
            angleMode,
            ans: result ?? 0,
            memory,
          });
          setResult(targetVal);
        } catch (err) {
          setError(err?.message || 'Cannot store invalid expression in memory.');
          return;
        }
      }
      if (typeof targetVal !== 'number' || !Number.isFinite(targetVal)) return;
      if (op === 'MS') setMemory(targetVal);
      if (op === 'M+') setMemory((m) => m + targetVal);
      if (op === 'M-') setMemory((m) => m - targetVal);
    },
    [memory, result, expression, angleMode, insertAtCursor]
  );

  const loadHistoryExpression = useCallback(
    (expr) => {
      setError('');
      setExpression(expr);
      focusWithCursor(expr.length);
    },
    [focusWithCursor]
  );

  const navigateHistory = useCallback(
    (direction) => {
      if (!history.length) return;
      setHistoryIndex((prevIdx) => {
        const nextIdx =
          direction === 'up'
            ? Math.min(history.length - 1, prevIdx + 1)
            : Math.max(-1, prevIdx - 1);
        if (nextIdx === -1) {
          setExpression('');
          focusWithCursor(0);
        } else {
          const item = history[nextIdx];
          setExpression(item.expression);
          focusWithCursor(item.expression.length);
        }
        return nextIdx;
      });
    },
    [history, focusWithCursor]
  );

  const openCalculator = useCallback((category = null, contextData = null) => {
    setIsOpen(true);
    setIsMinimized(false);
    if (category) setActiveCategory(category);
    if (contextData) setPortfolioContextOverride(contextData);
    requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  const toggleCalculator = useCallback(() => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        setIsMinimized(false);
        requestAnimationFrame(() => inputRef.current?.focus());
      }
      return next;
    });
  }, []);

  return (
    <CalculatorContext.Provider
      value={{
        isOpen,
        setIsOpen,
        isMinimized,
        setIsMinimized,
        isMaximized,
        setIsMaximized,
        activeCategory,
        setActiveCategory,
        angleMode,
        setAngleMode,
        toggleAngleMode: () => setAngleMode((m) => (m === 'DEG' ? 'RAD' : 'DEG')),
        expression,
        setExpression,
        result,
        setResult,
        error,
        setError,
        memory,
        memoryAction,
        history,
        clearHistory: () => setHistory([]),
        loadHistoryExpression,
        navigateHistory,
        inputRef,
        syncSelectionFromInput,
        insertAtCursor,
        backspaceAtCursor,
        clearAll,
        evaluateCurrent,
        openCalculator,
        toggleCalculator,
        portfolioContextOverride,
        setPortfolioContextOverride,
      }}
    >
      {children}
    </CalculatorContext.Provider>
  );
}

export function useCalculator() {
  const ctx = useContext(CalculatorContext);
  if (!ctx) {
    throw new Error('useCalculator must be used within CalculatorProvider');
  }
  return ctx;
}
