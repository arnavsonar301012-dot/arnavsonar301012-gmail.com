// Safe deterministic recursive-descent math evaluator (never uses eval / Function)

type Token =
  | { type: 'num'; value: number }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '^' | '%' }
  | { type: 'ident'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' };

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const s = expr.trim();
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
        if (s[i] === '.') dotCount++;
        if (dotCount > 1) throw new Error('Invalid decimal number.');
        numStr += s[i++];
      }
      const parsed = Number(numStr);
      if (!Number.isFinite(parsed)) throw new Error('Invalid number.');
      tokens.push({ type: 'num', value: parsed });
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let ident = '';
      while (i < s.length && /[a-zA-Z0-9]/.test(s[i])) {
        ident += s[i++];
      }
      tokens.push({ type: 'ident', value: ident.toLowerCase() });
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^' || ch === '%') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    throw new Error(`Unsupported character "${ch}"`);
  }
  return tokens;
}

export function evaluateMathExpression(expr: string): number {
  const tokens = tokenize(expr);
  if (tokens.length === 0) throw new Error('Enter an expression.');
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpression(): number {
    let left = parseTerm();
    while (true) {
      const tok = peek();
      if (tok && tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        consume();
        const right = parseTerm();
        left = tok.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (true) {
      const tok = peek();
      if (tok && tok.type === 'op' && (tok.value === '*' || tok.value === '/' || tok.value === '%')) {
        consume();
        const right = parsePower();
        if ((tok.value === '/' || tok.value === '%') && right === 0) {
          throw new Error('Division by zero.');
        }
        left =
          tok.value === '*'
            ? left * right
            : tok.value === '/'
            ? left / right
            : left % right;
      } else {
        break;
      }
    }
    return left;
  }

  function parsePower(): number {
    const base = parseUnary();
    const tok = peek();
    if (tok && tok.type === 'op' && tok.value === '^') {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    const tok = peek();
    if (tok && tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      consume();
      const val = parseUnary();
      return tok.value === '-' ? -val : val;
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    const tok = consume();
    if (!tok) throw new Error('Unexpected end of expression.');
    if (tok.type === 'num') return tok.value;
    if (tok.type === 'lparen') {
      const val = parseExpression();
      const close = consume();
      if (!close || close.type !== 'rparen') {
        throw new Error('Missing closing parenthesis.');
      }
      return val;
    }
    if (tok.type === 'ident') {
      if (tok.value === 'pi') return Math.PI;
      if (tok.value === 'e') return Math.E;
      const next = peek();
      if (!next || next.type !== 'lparen') {
        throw new Error(`Expected "(" after function "${tok.value}".`);
      }
      consume(); // '('
      const arg = parseExpression();
      const close = consume();
      if (!close || close.type !== 'rparen') {
        throw new Error('Missing closing parenthesis.');
      }
      switch (tok.value) {
        case 'sqrt':
          if (arg < 0) throw new Error('Square root of negative number.');
          return Math.sqrt(arg);
        case 'abs':
          return Math.abs(arg);
        case 'sin':
          return Math.sin((arg * Math.PI) / 180);
        case 'cos':
          return Math.cos((arg * Math.PI) / 180);
        case 'tan':
          return Math.tan((arg * Math.PI) / 180);
        case 'log':
          if (arg <= 0) throw new Error('Logarithm requires positive input.');
          return Math.log10(arg);
        case 'ln':
          if (arg <= 0) throw new Error('Natural log requires positive input.');
          return Math.log(arg);
        default:
          throw new Error(`Unknown function "${tok.value}".`);
      }
    }
    throw new Error('Invalid syntax.');
  }

  const result = parseExpression();
  if (pos < tokens.length) {
    throw new Error('Unexpected trailing tokens.');
  }
  if (!Number.isFinite(result)) {
    throw new Error('Result is not finite.');
  }
  return Number(result.toPrecision(12));
}

export type UnitCategory = 'length' | 'weight' | 'temperature' | 'data' | 'speed' | 'time';

export interface UnitDefinition {
  id: string;
  label: string;
  toBase: (v: number) => number;
  fromBase: (v: number) => number;
}

export const UNIT_CATEGORIES: Record<UnitCategory, { label: string; units: UnitDefinition[] }> = {
  length: {
    label: 'Length',
    units: [
      { id: 'm', label: 'Meters (m)', toBase: (v) => v, fromBase: (v) => v },
      { id: 'km', label: 'Kilometers (km)', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
      { id: 'cm', label: 'Centimeters (cm)', toBase: (v) => v / 100, fromBase: (v) => v * 100 },
      { id: 'mi', label: 'Miles (mi)', toBase: (v) => v * 1609.344, fromBase: (v) => v / 1609.344 },
      { id: 'ft', label: 'Feet (ft)', toBase: (v) => v * 0.3048, fromBase: (v) => v / 0.3048 },
      { id: 'in', label: 'Inches (in)', toBase: (v) => v * 0.0254, fromBase: (v) => v / 0.0254 },
    ],
  },
  weight: {
    label: 'Weight / Mass',
    units: [
      { id: 'kg', label: 'Kilograms (kg)', toBase: (v) => v, fromBase: (v) => v },
      { id: 'g', label: 'Grams (g)', toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
      { id: 'lb', label: 'Pounds (lb)', toBase: (v) => v * 0.45359237, fromBase: (v) => v / 0.45359237 },
      { id: 'oz', label: 'Ounces (oz)', toBase: (v) => v * 0.0283495231, fromBase: (v) => v / 0.0283495231 },
    ],
  },
  temperature: {
    label: 'Temperature',
    units: [
      { id: 'c', label: 'Celsius (°C)', toBase: (v) => v, fromBase: (v) => v },
      { id: 'f', label: 'Fahrenheit (°F)', toBase: (v) => (v - 32) * (5 / 9), fromBase: (v) => v * (9 / 5) + 32 },
      { id: 'k', label: 'Kelvin (K)', toBase: (v) => v - 273.15, fromBase: (v) => v + 273.15 },
    ],
  },
  data: {
    label: 'Digital Storage',
    units: [
      { id: 'mb', label: 'Megabytes (MB)', toBase: (v) => v, fromBase: (v) => v },
      { id: 'kb', label: 'Kilobytes (KB)', toBase: (v) => v / 1024, fromBase: (v) => v * 1024 },
      { id: 'gb', label: 'Gigabytes (GB)', toBase: (v) => v * 1024, fromBase: (v) => v / 1024 },
      { id: 'tb', label: 'Terabytes (TB)', toBase: (v) => v * 1024 * 1024, fromBase: (v) => v / (1024 * 1024) },
    ],
  },
  speed: {
    label: 'Speed',
    units: [
      { id: 'kmh', label: 'km/h', toBase: (v) => v / 3.6, fromBase: (v) => v * 3.6 },
      { id: 'ms', label: 'm/s', toBase: (v) => v, fromBase: (v) => v },
      { id: 'mph', label: 'mph', toBase: (v) => v * 0.44704, fromBase: (v) => v / 0.44704 },
    ],
  },
  time: {
    label: 'Time',
    units: [
      { id: 's', label: 'Seconds (s)', toBase: (v) => v, fromBase: (v) => v },
      { id: 'min', label: 'Minutes (min)', toBase: (v) => v * 60, fromBase: (v) => v / 60 },
      { id: 'hr', label: 'Hours (hr)', toBase: (v) => v * 3600, fromBase: (v) => v / 3600 },
      { id: 'day', label: 'Days', toBase: (v) => v * 86400, fromBase: (v) => v / 86400 },
    ],
  },
};

export function convertUnitValue(
  category: UnitCategory,
  fromId: string,
  toId: string,
  value: number
): number {
  if (!Number.isFinite(value)) return 0;
  const cat = UNIT_CATEGORIES[category];
  const fromUnit = cat.units.find((u) => u.id === fromId) ?? cat.units[0];
  const toUnit = cat.units.find((u) => u.id === toId) ?? cat.units[0];
  const base = fromUnit.toBase(value);
  const converted = toUnit.fromBase(base);
  return Number(converted.toPrecision(10));
}
