/**
 * JSON parsing and formatting helpers.
 *
 * `JSON.parse` error messages differ between browsers and some (Safari) don't
 * include a position at all, so when parsing fails we run a small validating
 * scanner to produce a consistent, human-friendly message with an exact
 * line and column.
 */

export interface JsonError {
  message: string;
  /** Zero-based character offset into the source text. */
  offset: number;
  /** One-based line number. */
  line: number;
  /** One-based column number. */
  column: number;
}

export type ParseResult =
  | { status: 'ok'; value: unknown }
  | { status: 'empty' }
  | { status: 'error'; error: JsonError };

export type FormatResult =
  | { status: 'ok'; text: string }
  | { status: 'empty' }
  | { status: 'error'; error: JsonError };

export function parseJson(text: string): ParseResult {
  if (text.trim() === '') return { status: 'empty' };
  try {
    return { status: 'ok', value: JSON.parse(text) };
  } catch (e) {
    const found = findJsonError(text);
    const offset = found?.offset ?? 0;
    const message = found?.message ?? (e instanceof Error ? e.message : 'Invalid JSON');
    return { status: 'error', error: { message, offset, ...offsetToLineColumn(text, offset) } };
  }
}

/**
 * Pretty-prints valid JSON. The layout matches `JSON.stringify(value, null, indent)`,
 * but values are copied from the source, not re-serialised, so formatting never
 * changes data: large integers (`12345678901234567890`), number spelling (`1.50`),
 * string escapes (`é`) and duplicate keys stay exactly as written.
 */
export function formatJson(text: string, indent: number | string = 2): FormatResult {
  const parsed = parseJson(text);
  if (parsed.status !== 'ok') return parsed;
  return { status: 'ok', text: reindentJson(text, indent) };
}

const isWs = (c: string | undefined) => c === ' ' || c === '\t' || c === '\n' || c === '\r';

/** Re-lays out JSON that is already known to be valid. */
function reindentJson(text: string, indent: number | string): string {
  // Same clamping rules as JSON.stringify.
  const unit = typeof indent === 'number' ? ' '.repeat(Math.max(0, Math.min(10, Math.floor(indent)))) : indent.slice(0, 10);
  const parts: string[] = [];
  let depth = 0;
  const newline = () => (unit ? `\n${unit.repeat(depth)}` : '');
  const n = text.length;
  let i = 0;
  while (i < n) {
    const c = text[i];
    if (isWs(c)) {
      i++;
    } else if (c === '"') {
      const start = i++;
      while (text[i] !== '"') i += text[i] === '\\' ? 2 : 1;
      parts.push(text.slice(start, ++i));
    } else if (c === '{' || c === '[') {
      let j = i + 1;
      while (isWs(text[j])) j++;
      if (text[j] === (c === '{' ? '}' : ']')) {
        parts.push(c + text[j]);
        i = j + 1;
      } else {
        depth++;
        parts.push(c + newline());
        i++;
      }
    } else if (c === '}' || c === ']') {
      depth--;
      parts.push(newline() + c);
      i++;
    } else if (c === ',') {
      parts.push(`,${newline()}`);
      i++;
    } else if (c === ':') {
      parts.push(unit ? ': ' : ':');
      i++;
    } else {
      // Number or literal.
      const start = i;
      while (i < n && !isWs(text[i]) && text[i] !== ',' && text[i] !== ']' && text[i] !== '}') i++;
      parts.push(text.slice(start, i));
    }
  }
  return parts.join('');
}

export function offsetToLineColumn(text: string, offset: number): { line: number; column: number } {
  let line = 1;
  let lineStart = 0;
  const end = Math.min(offset, text.length);
  for (let i = 0; i < end; i++) {
    if (text.charCodeAt(i) === 10) {
      line++;
      lineStart = i + 1;
    }
  }
  return { line, column: end - lineStart + 1 };
}

/* ------------------------------------------------------------------------ */
/* Validating scanner                                                        */
/* ------------------------------------------------------------------------ */

class ScanError extends Error {
  constructor(
    message: string,
    readonly offset: number,
  ) {
    super(message);
  }
}

const NUMBER_RE = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;

/** Returns the first syntax error in `s`, or `null` if `s` is valid JSON. */
export function findJsonError(s: string): { message: string; offset: number } | null {
  let i = 0;
  const n = s.length;

  const fail = (message: string, at = i): never => {
    throw new ScanError(message, at);
  };

  const describe = (at = i): string => {
    if (at >= n) return 'end of input';
    const ch = s[at];
    if (ch === '\n') return 'line break';
    return `'${ch}'`;
  };

  const ws = () => {
    while (i < n) {
      const c = s[i];
      if (c === ' ' || c === '\t' || c === '\n' || c === '\r') i++;
      else if (c === '/' && (s[i + 1] === '/' || s[i + 1] === '*')) fail('Comments are not allowed in JSON');
      else break;
    }
  };

  const unexpectedValue = (): never => {
    const ch = s[i];
    if (i >= n) return fail('Unexpected end of input, expected a value');
    if (ch === "'") return fail('Strings must use double quotes');
    if (/[A-Za-z_$]/.test(ch)) {
      const word = /[A-Za-z_$][\w$]*/y;
      word.lastIndex = i;
      const m = word.exec(s)?.[0] ?? ch;
      if (m === 'undefined' || m === 'NaN' || m === 'Infinity') return fail(`'${m}' is not a valid JSON value`);
      return fail(`Unexpected '${m}', expected a value (strings need double quotes)`);
    }
    return fail(`Unexpected ${describe()}, expected a value`);
  };

  const string = () => {
    const start = i;
    i++; // opening quote
    for (;;) {
      if (i >= n) fail('Unterminated string', start);
      const c = s[i];
      if (c === '"') {
        i++;
        return;
      }
      if (c === '\\') {
        const next = s[i + 1];
        if (next !== undefined && '"\\/bfnrt'.includes(next)) i += 2;
        else if (next === 'u') {
          if (!/^[0-9a-fA-F]{4}$/.test(s.slice(i + 2, i + 6))) fail('Invalid unicode escape sequence');
          i += 6;
        } else fail('Invalid escape sequence in string');
      } else if (c.charCodeAt(0) < 0x20) {
        fail(c === '\n' ? 'Unterminated string (line breaks must be escaped as \\n)' : 'Unescaped control character in string');
      } else i++;
    }
  };

  const number = () => {
    NUMBER_RE.lastIndex = i;
    const m = NUMBER_RE.exec(s);
    if (!m || m[0] === '-' || m[0] === '') fail('Invalid number');
    i += m![0].length;
    if (i < n && /[\d.eE]/.test(s[i])) fail('Invalid number');
  };

  const literal = (word: string) => {
    if (s.startsWith(word, i)) i += word.length;
    else unexpectedValue();
  };

  const object = () => {
    i++; // {
    ws();
    if (s[i] === '}') {
      i++;
      return;
    }
    for (;;) {
      ws();
      if (s[i] !== '"') {
        if (s[i] === '}') fail("Trailing comma before '}'");
        if (s[i] === "'") fail('Property names must use double quotes');
        if (i < n && /[A-Za-z_$]/.test(s[i])) fail('Property names must be wrapped in double quotes');
        fail(i >= n ? "Unexpected end of input, missing '}'" : `Expected a property name, found ${describe()}`);
      }
      string();
      ws();
      if (s[i] !== ':') fail(`Expected ':' after property name, found ${describe()}`);
      i++;
      value();
      ws();
      if (s[i] === ',') {
        i++;
        continue;
      }
      if (s[i] === '}') {
        i++;
        return;
      }
      if (i >= n) fail("Unexpected end of input, missing '}'");
      fail(s[i] === '"' ? "Missing ',' between properties" : `Expected ',' or '}', found ${describe()}`);
    }
  };

  const array = () => {
    i++; // [
    ws();
    if (s[i] === ']') {
      i++;
      return;
    }
    for (;;) {
      ws();
      if (s[i] === ']') fail("Trailing comma before ']'");
      value();
      ws();
      if (s[i] === ',') {
        i++;
        continue;
      }
      if (s[i] === ']') {
        i++;
        return;
      }
      if (i >= n) fail("Unexpected end of input, missing ']'");
      fail(`Expected ',' or ']', found ${describe()}`);
    }
  };

  function value() {
    ws();
    const c = s[i];
    if (c === '{') object();
    else if (c === '[') array();
    else if (c === '"') string();
    else if (c === '-' || (c >= '0' && c <= '9')) number();
    else if (c === 't') literal('true');
    else if (c === 'f') literal('false');
    else if (c === 'n') literal('null');
    else unexpectedValue();
  }

  try {
    value();
    ws();
    if (i < n) fail(`Unexpected ${describe()} after the end of the JSON value`);
    return null;
  } catch (e) {
    if (e instanceof ScanError) return { message: e.message, offset: e.offset };
    throw e;
  }
}
