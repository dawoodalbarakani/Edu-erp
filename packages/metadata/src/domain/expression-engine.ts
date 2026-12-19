import { MetadataSecurityError } from './domain-engine';

const MAX_TOKENS = 128;
const MAX_AST_DEPTH = 16;

const BLOCKED_IDENTIFIERS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'process',
  'global',
  'globalThis',
  'window',
  'document',
  'eval',
  'Function',
  'require',
  'import',
]);

type TokenType =
  | 'number'
  | 'string'
  | 'boolean'
  | 'null'
  | 'ident'
  | 'op'
  | 'lparen'
  | 'rparen'
  | 'lbracket'
  | 'rbracket'
  | 'comma';

interface Token {
  type: TokenType;
  value: string;
}

export type ExprAst =
  | { kind: 'literal'; value: unknown }
  | { kind: 'array'; items: ExprAst[] }
  | { kind: 'ident'; path: string[] }
  | { kind: 'unary'; op: '!' | '-'; arg: ExprAst }
  | { kind: 'binary'; op: string; left: ExprAst; right: ExprAst }
  | { kind: 'call'; name: string; args: ExprAst[] };

const SAFE_FUNCTIONS: Record<string, (...args: unknown[]) => unknown> = {
  coalesce: (...args) => args.find((a) => a !== null && a !== undefined && a !== ''),
  round: (val, digits = 2) => {
    const n = Number(val);
    const d = Math.max(0, Math.min(6, Number(digits) || 0));
    const factor = 10 ** d;
    return Number.isFinite(n) ? Math.round((n + Number.EPSILON) * factor) / factor : 0;
  },
  abs: (val) => Math.abs(Number(val) || 0),
  min: (...args) => Math.min(...args.map((a) => Number(a) || 0)),
  max: (...args) => Math.max(...args.map((a) => Number(a) || 0)),
  len: (val) => (Array.isArray(val) || typeof val === 'string' ? val.length : 0),
  lower: (val) => String(val ?? '').toLowerCase(),
  upper: (val) => String(val ?? '').toUpperCase(),
  concat: (...args) => args.map((a) => String(a ?? '')).join(''),
  daysBetween: (startIso, endIso) => {
    const a = Date.parse(String(startIso ?? ''));
    const b = Date.parse(String(endIso ?? ''));
    if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
    return Math.round((b - a) / 86_400_000);
  },
};

export function tokenizeExpression(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < source.length) {
    if (tokens.length >= MAX_TOKENS) {
      throw new MetadataSecurityError(`Expression exceeds maximum token limit (${MAX_TOKENS}).`);
    }
    const ch = source[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    const two = source.slice(i, i + 2);
    if (['==', '!=', '>=', '<=', '&&', '||'].includes(two)) {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }

    if ('+-*/%><!'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen', value: ch });
      i += 1;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ch });
      i += 1;
      continue;
    }
    if (ch === '[') {
      tokens.push({ type: 'lbracket', value: ch });
      i += 1;
      continue;
    }
    if (ch === ']') {
      tokens.push({ type: 'rbracket', value: ch });
      i += 1;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', value: ch });
      i += 1;
      continue;
    }

    if (ch === "'" || ch === '"') {
      const quote = ch;
      let j = i + 1;
      let buf = '';
      while (j < source.length && source[j] !== quote) {
        if (source[j] === '\\' && j + 1 < source.length) {
          buf += source[j + 1];
          j += 2;
        } else {
          buf += source[j];
          j += 1;
        }
      }
      if (j >= source.length) throw new MetadataSecurityError('Unterminated string literal in expression.');
      tokens.push({ type: 'string', value: buf });
      i = j + 1;
      continue;
    }

    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < source.length && /[0-9.]/.test(source[j])) j += 1;
      tokens.push({ type: 'number', value: source.slice(i, j) });
      i = j;
      continue;
    }

    if (/[a-zA-Z_]/.test(ch)) {
      let j = i;
      while (j < source.length && /[a-zA-Z0-9_.]/.test(source[j])) j += 1;
      const word = source.slice(i, j);
      for (const seg of word.split('.')) {
        if (BLOCKED_IDENTIFIERS.has(seg)) {
          throw new MetadataSecurityError(`Blocked identifier "${seg}" in expression.`);
        }
      }
      if (word === 'true' || word === 'false') {
        tokens.push({ type: 'boolean', value: word });
      } else if (word === 'null') {
        tokens.push({ type: 'null', value: word });
      } else if (word === 'in') {
        tokens.push({ type: 'op', value: 'in' });
      } else {
        tokens.push({ type: 'ident', value: word });
      }
      i = j;
      continue;
    }

    throw new MetadataSecurityError(`Unexpected character "${ch}" in expression.`);
  }

  return tokens;
}

class Parser {
  private pos = 0;

  constructor(private readonly tokens: Token[]) {}

  parse(depth = 0): ExprAst {
    const ast = this.parseOr(depth);
    if (this.pos < this.tokens.length) {
      throw new MetadataSecurityError(`Unexpected token "${this.tokens[this.pos].value}" in expression.`);
    }
    return ast;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    const t = this.tokens[this.pos];
    this.pos += 1;
    return t;
  }

  private assertDepth(depth: number) {
    if (depth > MAX_AST_DEPTH) {
      throw new MetadataSecurityError(`Expression AST depth exceeds ${MAX_AST_DEPTH}.`);
    }
  }

  private parseOr(depth: number): ExprAst {
    this.assertDepth(depth);
    let left = this.parseAnd(depth);
    while (this.peek()?.type === 'op' && this.peek()?.value === '||') {
      const op = this.consume().value;
      left = { kind: 'binary', op, left, right: this.parseAnd(depth) };
    }
    return left;
  }

  private parseAnd(depth: number): ExprAst {
    let left = this.parseEquality(depth);
    while (this.peek()?.type === 'op' && this.peek()?.value === '&&') {
      const op = this.consume().value;
      left = { kind: 'binary', op, left, right: this.parseEquality(depth) };
    }
    return left;
  }

  private parseEquality(depth: number): ExprAst {
    let left = this.parseRelational(depth);
    while (this.peek()?.type === 'op' && ['==', '!=', 'in'].includes(this.peek()!.value)) {
      const op = this.consume().value;
      left = { kind: 'binary', op, left, right: this.parseRelational(depth) };
    }
    return left;
  }

  private parseRelational(depth: number): ExprAst {
    let left = this.parseAdditive(depth);
    while (this.peek()?.type === 'op' && ['<', '<=', '>', '>='].includes(this.peek()!.value)) {
      const op = this.consume().value;
      left = { kind: 'binary', op, left, right: this.parseAdditive(depth) };
    }
    return left;
  }

  private parseAdditive(depth: number): ExprAst {
    let left = this.parseMultiplicative(depth);
    while (this.peek()?.type === 'op' && ['+', '-'].includes(this.peek()!.value)) {
      const op = this.consume().value;
      left = { kind: 'binary', op, left, right: this.parseMultiplicative(depth) };
    }
    return left;
  }

  private parseMultiplicative(depth: number): ExprAst {
    let left = this.parseUnary(depth);
    while (this.peek()?.type === 'op' && ['*', '/', '%'].includes(this.peek()!.value)) {
      const op = this.consume().value;
      left = { kind: 'binary', op, left, right: this.parseUnary(depth) };
    }
    return left;
  }

  private parseUnary(depth: number): ExprAst {
    this.assertDepth(depth);
    if (this.peek()?.type === 'op' && (this.peek()!.value === '!' || this.peek()!.value === '-')) {
      const op = this.consume().value as '!' | '-';
      return { kind: 'unary', op, arg: this.parseUnary(depth + 1) };
    }
    return this.parsePrimary(depth);
  }

  private parsePrimary(depth: number): ExprAst {
    this.assertDepth(depth);
    const tok = this.peek();
    if (!tok) throw new MetadataSecurityError('Unexpected end of expression.');

    if (tok.type === 'number') {
      this.consume();
      const num = Number(tok.value);
      if (!Number.isFinite(num)) throw new MetadataSecurityError('Invalid number literal.');
      return { kind: 'literal', value: num };
    }
    if (tok.type === 'string') {
      this.consume();
      return { kind: 'literal', value: tok.value };
    }
    if (tok.type === 'boolean') {
      this.consume();
      return { kind: 'literal', value: tok.value === 'true' };
    }
    if (tok.type === 'null') {
      this.consume();
      return { kind: 'literal', value: null };
    }
    if (tok.type === 'lparen') {
      this.consume();
      const inner = this.parseOr(depth + 1);
      if (this.peek()?.type !== 'rparen') throw new MetadataSecurityError('Expected closing ")".');
      this.consume();
      return inner;
    }
    if (tok.type === 'lbracket') {
      this.consume();
      const items: ExprAst[] = [];
      while (this.peek() && this.peek()!.type !== 'rbracket') {
        items.push(this.parseOr(depth + 1));
        if (this.peek()?.type === 'comma') this.consume();
      }
      if (this.peek()?.type !== 'rbracket') throw new MetadataSecurityError('Expected closing "]".');
      this.consume();
      return { kind: 'array', items };
    }
    if (tok.type === 'ident') {
      this.consume();
      if (this.peek()?.type === 'lparen') {
        if (!Object.prototype.hasOwnProperty.call(SAFE_FUNCTIONS, tok.value)) {
          throw new MetadataSecurityError(`Function "${tok.value}" is not allowlisted.`);
        }
        this.consume();
        const args: ExprAst[] = [];
        while (this.peek() && this.peek()!.type !== 'rparen') {
          args.push(this.parseOr(depth + 1));
          if (this.peek()?.type === 'comma') this.consume();
        }
        if (this.peek()?.type !== 'rparen') throw new MetadataSecurityError('Expected ")" after function args.');
        this.consume();
        return { kind: 'call', name: tok.value, args };
      }
      return { kind: 'ident', path: tok.value.split('.') };
    }

    throw new MetadataSecurityError(`Unexpected token "${tok.value}".`);
  }
}

export function parseExpression(source: string): ExprAst {
  const tokens = tokenizeExpression(source);
  return new Parser(tokens).parse();
}

function evalAst(ast: ExprAst, scope: Record<string, unknown>): unknown {
  switch (ast.kind) {
    case 'literal':
      return ast.value;
    case 'array':
      return ast.items.map((item) => evalAst(item, scope));
    case 'ident': {
      let cur: unknown = scope;
      for (const seg of ast.path) {
        if (BLOCKED_IDENTIFIERS.has(seg)) return undefined;
        if (cur && typeof cur === 'object' && Object.prototype.hasOwnProperty.call(cur, seg)) {
          cur = (cur as Record<string, unknown>)[seg];
        } else {
          return undefined;
        }
      }
      return cur;
    }
    case 'unary': {
      const val = evalAst(ast.arg, scope);
      return ast.op === '!' ? !Boolean(val) : -(Number(val) || 0);
    }
    case 'call': {
      const fn = SAFE_FUNCTIONS[ast.name];
      if (!fn) throw new MetadataSecurityError(`Disallowed function "${ast.name}".`);
      return fn(...ast.args.map((arg) => evalAst(arg, scope)));
    }
    case 'binary': {
      if (ast.op === '&&') return Boolean(evalAst(ast.left, scope)) && Boolean(evalAst(ast.right, scope));
      if (ast.op === '||') return Boolean(evalAst(ast.left, scope)) || Boolean(evalAst(ast.right, scope));
      const l = evalAst(ast.left, scope);
      const r = evalAst(ast.right, scope);
      switch (ast.op) {
        case '+':
          return typeof l === 'string' || typeof r === 'string' ? `${String(l ?? '')}${String(r ?? '')}` : Number(l) + Number(r);
        case '-':
          return Number(l) - Number(r);
        case '*':
          return Number(l) * Number(r);
        case '/':
          return Number(r) === 0 ? 0 : Number(l) / Number(r);
        case '%':
          return Number(r) === 0 ? 0 : Number(l) % Number(r);
        case '==':
          return l === r;
        case '!=':
          return l !== r;
        case '>':
          return Number(l) > Number(r);
        case '>=':
          return Number(l) >= Number(r);
        case '<':
          return Number(l) < Number(r);
        case '<=':
          return Number(l) <= Number(r);
        case 'in':
          return Array.isArray(r) && r.includes(l);
      }
    }
  }
}

export function evaluateSafeExpression(source: string, scope: Record<string, unknown>): unknown {
  const ast = parseExpression(source);
  return evalAst(ast, scope);
}
