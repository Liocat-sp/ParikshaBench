/**
 * Safe recursive-descent mathematical expression parser & evaluator.
 * ZERO use of eval() or new Function() — completely safe for untrusted
 * user expressions inside the Expression-Based Diagram Engine.
 */

type TokenType = 'NUMBER' | 'IDENT' | 'OP' | 'LPAREN' | 'RPAREN' | 'COMMA' | 'EOF';

interface Token {
  type: TokenType;
  value: string;
}

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
};

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sin: (x) => Math.sin(x),
  cos: (x) => Math.cos(x),
  tan: (x) => Math.tan(x),
  asin: (x) => Math.asin(x),
  acos: (x) => Math.acos(x),
  atan: (x) => Math.atan(x),
  sinh: (x) => Math.sinh(x),
  cosh: (x) => Math.cosh(x),
  tanh: (x) => Math.tanh(x),
  exp: (x) => Math.exp(x),
  ln: (x) => (x > 0 ? Math.log(x) : NaN),
  log: (x) => (x > 0 ? Math.log10(x) : NaN),
  log2: (x) => (x > 0 ? Math.log2(x) : NaN),
  sqrt: (x) => (x >= 0 ? Math.sqrt(x) : NaN),
  cbrt: (x) => Math.cbrt(x),
  abs: (x) => Math.abs(x),
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x),
  round: (x) => Math.round(x),
  sign: (x) => Math.sign(x),
  min: (...args) => Math.min(...args),
  max: (...args) => Math.max(...args),
  pow: (a, b) => Math.pow(a, b),
  sec: (x) => 1 / Math.cos(x),
  csc: (x) => 1 / Math.sin(x),
  cot: (x) => Math.cos(x) / Math.sin(x),
};

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const s = input.trim();

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotCount = 0;
      while (i < s.length && /[0-9.]/.test(s[i])) {
        if (s[i] === '.') {
          dotCount++;
          if (dotCount > 1) throw new Error(`Invalid number literal near "${numStr}"`);
        }
        numStr += s[i];
        i++;
      }
      if (numStr === '.') throw new Error('Standalone decimal point is not valid');
      tokens.push({ type: 'NUMBER', value: numStr });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < s.length && /[a-zA-Z0-9_]/.test(s[i])) {
        ident += s[i];
        i++;
      }
      tokens.push({ type: 'IDENT', value: ident.toLowerCase() });
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ type: 'OP', value: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'LPAREN', value: ch });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'RPAREN', value: ch });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'COMMA', value: ch });
      i++;
      continue;
    }
    throw new Error(`Unsupported character "${ch}" in expression`);
  }

  // Insert implicit multiplication (e.g. "2x", "2sin(x)", "(x+1)(x-1)", "x(x+1)")
  const out: Token[] = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const curr = tokens[idx];
    const prev = out[out.length - 1];
    if (prev) {
      const prevIsValue =
        prev.type === 'NUMBER' ||
        prev.type === 'RPAREN' ||
        (prev.type === 'IDENT' && !(prev.value in FUNCTIONS));
      const currStartsValue =
        curr.type === 'NUMBER' || curr.type === 'IDENT' || curr.type === 'LPAREN';
      if (prevIsValue && currStartsValue) {
        out.push({ type: 'OP', value: '*' });
      }
    }
    out.push(curr);
  }

  out.push({ type: 'EOF', value: '' });
  return out;
}

class Parser {
  private pos = 0;
  constructor(private readonly tokens: Token[], private readonly vars: Record<string, number>) {}

  private peek(): Token {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    return this.tokens[this.pos++];
  }

  parse(): number {
    const val = this.parseAddSub();
    if (this.peek().type !== 'EOF') {
      throw new Error(`Unexpected token "${this.peek().value}"`);
    }
    return val;
  }

  private parseAddSub(): number {
    let left = this.parseMulDiv();
    while (this.peek().type === 'OP' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.consume().value;
      const right = this.parseMulDiv();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  private parseMulDiv(): number {
    let left = this.parseUnary();
    while (this.peek().type === 'OP' && (this.peek().value === '*' || this.peek().value === '/')) {
      const op = this.consume().value;
      const right = this.parseUnary();
      left = op === '*' ? left * right : right === 0 ? NaN : left / right;
    }
    return left;
  }

  private parseUnary(): number {
    if (this.peek().type === 'OP' && this.peek().value === '-') {
      this.consume();
      return -this.parseUnary();
    }
    if (this.peek().type === 'OP' && this.peek().value === '+') {
      this.consume();
      return this.parseUnary();
    }
    return this.parsePower();
  }

  private parsePower(): number {
    const base = this.parsePrimary();
    if (this.peek().type === 'OP' && this.peek().value === '^') {
      this.consume();
      const exp = this.parseUnary(); // Right-associative: 2^3^2 = 2^(3^2), -x^2 = -(x^2)
      return Math.pow(base, exp);
    }
    return base;
  }

  private parsePrimary(): number {
    const tok = this.peek();

    if (tok.type === 'NUMBER') {
      this.consume();
      return Number(tok.value);
    }

    if (tok.type === 'LPAREN') {
      this.consume();
      const val = this.parseAddSub();
      if (this.peek().type !== 'RPAREN') {
        throw new Error('Missing closing parenthesis ")"');
      }
      this.consume();
      return val;
    }

    if (tok.type === 'IDENT') {
      this.consume();
      const name = tok.value;

      if (this.peek().type === 'LPAREN') {
        const fn = FUNCTIONS[name];
        if (!fn) {
          throw new Error(`Unknown function "${name}"`);
        }
        this.consume(); // '('
        const args: number[] = [];
        if (this.peek().type !== 'RPAREN') {
          args.push(this.parseAddSub());
          while (this.peek().type === 'COMMA') {
            this.consume();
            args.push(this.parseAddSub());
          }
        }
        if (this.peek().type !== 'RPAREN') {
          throw new Error(`Missing closing parenthesis for function "${name}"`);
        }
        this.consume(); // ')'
        return fn(...args);
      }

      if (Object.prototype.hasOwnProperty.call(this.vars, name)) {
        return this.vars[name];
      }
      if (Object.prototype.hasOwnProperty.call(CONSTANTS, name)) {
        return CONSTANTS[name];
      }
      throw new Error(`Unknown variable "${name}"`);
    }

    throw new Error(`Unexpected token "${tok.value || 'end of expression'}"`);
  }
}

export function evaluateExpression(expr: string, x: number, extraVars: Record<string, number> = {}): number {
  if (!expr || !expr.trim()) return NaN;
  const tokens = tokenize(expr);
  const parser = new Parser(tokens, { ...extraVars, x });
  return parser.parse();
}

export function validateExpression(expr: string): { valid: boolean; error?: string } {
  try {
    if (!expr.trim()) return { valid: false, error: 'Expression cannot be empty' };
    evaluateExpression(expr, 1);
    return { valid: true };
  } catch (err) {
    return { valid: false, error: err instanceof Error ? err.message : 'Invalid expression' };
  }
}

export interface SampledSegment {
  points: { x: number; y: number }[];
}

export function sampleFunctionSegments(
  expr: string,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  samples = 280,
): SampledSegment[] {
  const segments: SampledSegment[] = [];
  let current: { x: number; y: number }[] = [];
  const ySpan = Math.max(1, yMax - yMin);
  const jumpLimit = ySpan * 1.4;

  const dx = (xMax - xMin) / samples;
  for (let i = 0; i <= samples; i++) {
    const x = xMin + i * dx;
    let y: number;
    try {
      y = evaluateExpression(expr, x);
    } catch {
      return [];
    }

    if (!Number.isFinite(y) || Math.abs(y) > 1e6) {
      if (current.length > 1) segments.push({ points: current });
      current = [];
      continue;
    }

    // Break segment across vertical asymptotes (e.g., tan(x) or 1/x)
    if (current.length > 0) {
      const prev = current[current.length - 1];
      if (Math.abs(y - prev.y) > jumpLimit && Math.sign(y - yMin) !== Math.sign(prev.y - yMin)) {
        if (current.length > 1) segments.push({ points: current });
        current = [];
      } else if (Math.abs(y - prev.y) > jumpLimit * 1.5) {
        if (current.length > 1) segments.push({ points: current });
        current = [];
      }
    }

    current.push({ x, y });
  }

  if (current.length > 1) segments.push({ points: current });
  return segments;
}
