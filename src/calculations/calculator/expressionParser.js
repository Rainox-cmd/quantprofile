// ==========================================================================
// Safe Mathematical Expression Parser & Evaluator (No eval / Function)
// Supports arithmetic, operator precedence, nested parentheses/brackets,
// implicit multiplication, postfix ! and %, constants, and named functions.
// ==========================================================================

import * as arith from './arithmetic.js';
import * as sci from './scientific.js';
import * as stats from './statistics.js';
import * as fin from './financial.js';
import { cleanFloat } from './formatting.js';

const TOKEN_TYPES = {
  NUMBER: 'NUMBER',
  IDENT: 'IDENT',
  OP: 'OP',
  LPAREN: 'LPAREN',
  RPAREN: 'RPAREN',
  COMMA: 'COMMA',
  POSTFIX: 'POSTFIX',
};

function tokenize(input) {
  const src = String(input || '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/\[/g, '(')
    .replace(/\]/g, ')');

  const tokens = [];
  let i = 0;

  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Number (supports decimals and scientific notation like 1.5e-3)
    if (/\d/.test(ch) || (ch === '.' && /\d/.test(src[i + 1] || ''))) {
      let numStr = '';
      let seenDot = false;
      while (i < src.length && (/\d/.test(src[i]) || (src[i] === '.' && !seenDot))) {
        if (src[i] === '.') seenDot = true;
        numStr += src[i++];
      }
      if ((src[i] === 'e' || src[i] === 'E') && /[\d+-]/.test(src[i + 1] || '')) {
        numStr += src[i++];
        if (src[i] === '+' || src[i] === '-') numStr += src[i++];
        if (!/\d/.test(src[i] || '')) {
          throw new Error('Invalid scientific notation in number.');
        }
        while (i < src.length && /\d/.test(src[i])) {
          numStr += src[i++];
        }
      }
      const val = Number(numStr);
      if (!Number.isFinite(val)) throw new Error(`Invalid number "${numStr}".`);
      tokens.push({ type: TOKEN_TYPES.NUMBER, value: val });
      continue;
    }

    // Identifier (function name or constant)
    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < src.length && /[a-zA-Z0-9_]/.test(src[i])) {
        ident += src[i++];
      }
      tokens.push({ type: TOKEN_TYPES.IDENT, value: ident.toLowerCase() });
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: TOKEN_TYPES.LPAREN, value: '(' });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: TOKEN_TYPES.RPAREN, value: ')' });
      i++;
      continue;
    }

    if (ch === ',') {
      tokens.push({ type: TOKEN_TYPES.COMMA, value: ',' });
      i++;
      continue;
    }

    if (ch === '!') {
      tokens.push({ type: TOKEN_TYPES.POSTFIX, value: '!' });
      i++;
      continue;
    }

    if (ch === '%') {
      // Disambiguate postfix percent vs binary modulo:
      // Postfix % if followed by end, ')', ',', binary op, or another postfix
      const prev = tokens[tokens.length - 1];
      let j = i + 1;
      while (j < src.length && /\s/.test(src[j])) j++;
      const nextCh = src[j] || '';
      const isPostfix =
        prev &&
        (prev.type === TOKEN_TYPES.NUMBER ||
          prev.type === TOKEN_TYPES.RPAREN ||
          prev.type === TOKEN_TYPES.IDENT) &&
        (nextCh === '' || ')+-*/^,!]'.includes(nextCh));

      if (isPostfix) {
        tokens.push({ type: TOKEN_TYPES.POSTFIX, value: '%' });
      } else {
        tokens.push({ type: TOKEN_TYPES.OP, value: '%' });
      }
      i++;
      continue;
    }

    if ('+-*/^'.includes(ch)) {
      tokens.push({ type: TOKEN_TYPES.OP, value: ch });
      i++;
      continue;
    }

    throw new Error(`Unexpected character "${ch}" in expression.`);
  }

  return tokens;
}

function insertImplicitMultiplication(tokens) {
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const curr = tokens[i];
    const prev = out[out.length - 1];
    if (prev) {
      const prevEndsValue =
        prev.type === TOKEN_TYPES.NUMBER ||
        prev.type === TOKEN_TYPES.RPAREN ||
        prev.type === TOKEN_TYPES.POSTFIX ||
        (prev.type === TOKEN_TYPES.IDENT && curr.type !== TOKEN_TYPES.LPAREN);

      const currStartsValue =
        curr.type === TOKEN_TYPES.NUMBER ||
        curr.type === TOKEN_TYPES.LPAREN ||
        curr.type === TOKEN_TYPES.IDENT;

      // Do not insert '*' between function name and '('
      const isFuncCall = prev.type === TOKEN_TYPES.IDENT && curr.type === TOKEN_TYPES.LPAREN;
      // Known constants can multiply '(' like pi(2)
      const isConstant =
        prev.type === TOKEN_TYPES.IDENT &&
        ['pi', 'e', 'ans', 'mem'].includes(prev.value);

      if (prevEndsValue && currStartsValue && (!isFuncCall || isConstant)) {
        out.push({ type: TOKEN_TYPES.OP, value: '*' });
      }
    }
    out.push(curr);
  }
  return out;
}

function callFunction(name, args, angleMode) {
  const requireArity = (expected, label = name) => {
    if (args.length !== expected) {
      throw new Error(`${label}() requires ${expected} argument(s), got ${args.length}.`);
    }
  };

  switch (name) {
    // Scientific
    case 'sqrt': requireArity(1); return sci.sqrt(args[0]);
    case 'cbrt': requireArity(1); return sci.cbrt(args[0]);
    case 'nthrt':
    case 'nthroot': requireArity(2); return sci.nthRoot(args[0], args[1]);
    case 'exp': requireArity(1); return sci.exp(args[0]);
    case 'ln': requireArity(1); return sci.ln(args[0]);
    case 'log':
    case 'log10': requireArity(1); return sci.log10(args[0]);
    case 'logb':
    case 'logbase': requireArity(2); return sci.logBase(args[0], args[1]);
    case 'sin': requireArity(1); return sci.sin(args[0], angleMode);
    case 'cos': requireArity(1); return sci.cos(args[0], angleMode);
    case 'tan': requireArity(1); return sci.tan(args[0], angleMode);
    case 'asin': requireArity(1); return sci.asin(args[0], angleMode);
    case 'acos': requireArity(1); return sci.acos(args[0], angleMode);
    case 'atan': requireArity(1); return sci.atan(args[0], angleMode);
    case 'sinh': requireArity(1); return sci.sinh(args[0]);
    case 'cosh': requireArity(1); return sci.cosh(args[0]);
    case 'tanh': requireArity(1); return sci.tanh(args[0]);
    case 'abs': requireArity(1); return arith.abs(args[0]);
    case 'floor': requireArity(1); return sci.floor(args[0]);
    case 'ceil': requireArity(1); return sci.ceil(args[0]);
    case 'trunc': requireArity(1); return sci.trunc(args[0]);
    case 'round':
      if (args.length < 1 || args.length > 2) throw new Error('round() takes 1 or 2 arguments.');
      return sci.round(args[0], args[1] ?? 0);
    case 'fact': requireArity(1); return arith.factorial(args[0]);
    case 'inv': requireArity(1); return arith.reciprocal(args[0]);
    case 'sq': requireArity(1); return arith.square(args[0]);
    case 'cube': requireArity(1); return arith.cube(args[0]);

    // Statistics & Discrete
    case 'gcd': requireArity(2); return stats.gcd(args[0], args[1]);
    case 'lcm': requireArity(2); return stats.lcm(args[0], args[1]);
    case 'npr': requireArity(2); return stats.permutations(args[0], args[1]);
    case 'ncr': requireArity(2); return stats.combinations(args[0], args[1]);
    case 'min': return stats.min(args);
    case 'max': return stats.max(args);
    case 'sum': return stats.sum(args);
    case 'avg':
    case 'mean': return stats.mean(args);
    case 'gmean': return stats.geometricMean(args);
    case 'median': return stats.median(args);
    case 'var': return stats.variance(args, true);
    case 'std':
    case 'stddev': return stats.stdDev(args, true);
    case 'pctchg': requireArity(2); return stats.pctChange(args[0], args[1]);
    case 'absdiff': requireArity(2); return stats.absDiff(args[0], args[1]);
    case 'reldiff': requireArity(2); return stats.relDiff(args[0], args[1]);

    // Financial
    case 'pctof': requireArity(2); return arith.percentOf(args[0], args[1]);
    case 'allocpct': requireArity(2); return fin.amountToAllocationPct(args[0], args[1]);
    case 'allocamt': requireArity(2); return fin.allocationPctToAmount(args[0], args[1]);
    case 'retpct': requireArity(2); return fin.percentageReturn(args[0], args[1]);
    case 'cagr': requireArity(3); return fin.cagr(args[0], args[1], args[2]);
    case 'sharpe': requireArity(3); return fin.sharpeFromSummary(args[0], args[1], args[2]);

    default:
      throw new Error(`Unknown function "${name}()".`);
  }
}

export function evaluateExpression(
  expression,
  { angleMode = 'DEG', ans = 0, memory = 0 } = {}
) {
  const trimmed = String(expression || '').trim();
  if (!trimmed) {
    throw new Error('Enter a mathematical expression.');
  }

  const rawTokens = tokenize(trimmed);
  if (rawTokens.length === 0) {
    throw new Error('Enter a mathematical expression.');
  }

  const tokens = insertImplicitMultiplication(rawTokens);
  let pos = 0;

  const peek = () => tokens[pos] || null;
  const consume = () => tokens[pos++];

  function parseExpression() {
    let left = parseTerm();
    while (peek() && peek().type === TOKEN_TYPES.OP && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseTerm();
      left = op === '+' ? arith.add(left, right) : arith.subtract(left, right);
    }
    return left;
  }

  function parseTerm() {
    let left = parsePower();
    while (
      peek() &&
      peek().type === TOKEN_TYPES.OP &&
      (peek().value === '*' || peek().value === '/' || peek().value === '%')
    ) {
      const op = consume().value;
      const right = parsePower();
      if (op === '*') left = arith.multiply(left, right);
      else if (op === '/') left = arith.divide(left, right);
      else left = arith.modulo(left, right);
    }
    return left;
  }

  function parsePower() {
    const base = parseUnary();
    if (peek() && peek().type === TOKEN_TYPES.OP && peek().value === '^') {
      consume();
      const exp = parsePower(); // right-associative
      return arith.power(base, exp);
    }
    return base;
  }

  function parseUnary() {
    if (peek() && peek().type === TOKEN_TYPES.OP && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const val = parseUnary();
      return op === '-' ? arith.negate(val) : val;
    }
    return parsePostfix();
  }

  function parsePostfix() {
    let val = parsePrimary();
    while (peek() && peek().type === TOKEN_TYPES.POSTFIX) {
      const op = consume().value;
      if (op === '!') val = arith.factorial(val);
      else if (op === '%') val = cleanFloat(val / 100);
    }
    return val;
  }

  function parsePrimary() {
    const tok = peek();
    if (!tok) {
      throw new Error('Unexpected end of expression.');
    }

    if (tok.type === TOKEN_TYPES.NUMBER) {
      consume();
      return tok.value;
    }

    if (tok.type === TOKEN_TYPES.IDENT) {
      consume();
      if (peek() && peek().type === TOKEN_TYPES.LPAREN) {
        consume(); // '('
        const args = [];
        if (peek() && peek().type !== TOKEN_TYPES.RPAREN) {
          args.push(parseExpression());
          while (peek() && peek().type === TOKEN_TYPES.COMMA) {
            consume();
            args.push(parseExpression());
          }
        }
        if (!peek() || peek().type !== TOKEN_TYPES.RPAREN) {
          throw new Error(`Missing closing parenthesis ")" for ${tok.value}().`);
        }
        consume(); // ')'
        return callFunction(tok.value, args, angleMode);
      }

      if (tok.value === 'pi') return sci.CONSTANTS.PI;
      if (tok.value === 'e') return sci.CONSTANTS.E;
      if (tok.value === 'ans') return Number(ans || 0);
      if (tok.value === 'mem' || tok.value === 'm') return Number(memory || 0);
      throw new Error(`Unknown identifier "${tok.value}".`);
    }

    if (tok.type === TOKEN_TYPES.LPAREN) {
      consume();
      if (peek() && peek().type === TOKEN_TYPES.RPAREN) {
        throw new Error('Empty parentheses "()" are not valid.');
      }
      const val = parseExpression();
      if (!peek() || peek().type !== TOKEN_TYPES.RPAREN) {
        throw new Error('Mismatched parentheses: missing ")".');
      }
      consume();
      return val;
    }

    throw new Error(`Unexpected token "${tok.value}".`);
  }

  const result = parseExpression();
  if (pos < tokens.length) {
    throw new Error(`Unexpected token "${tokens[pos].value}" in expression.`);
  }
  if (!Number.isFinite(result)) {
    throw new Error('Calculation resulted in an invalid or infinite number.');
  }
  return cleanFloat(result);
}
