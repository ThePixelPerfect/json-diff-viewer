export type TokenType = 'key' | 'string' | 'number' | 'boolean' | 'null' | 'punct' | 'plain';

export interface Token {
  type: TokenType;
  text: string;
  start: number;
}

const TOKEN_RE =
  /("(?:[^"\\]|\\.)*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false)\b|\b(null)\b|([{}[\],:])/g;

/** Lightweight single-line JSON tokenizer used for syntax colouring in the diff view. */
export function tokenizeLine(line: string): Token[] {
  const tokens: Token[] = [];
  let last = 0;
  const push = (type: TokenType, text: string, start: number) => {
    if (text) tokens.push({ type, text, start });
  };
  for (const m of line.matchAll(TOKEN_RE)) {
    const start = m.index ?? 0;
    push('plain', line.slice(last, start), last);
    if (m[1] !== undefined) {
      push(m[2] !== undefined ? 'key' : 'string', m[1], start);
      if (m[2] !== undefined) push('punct', m[2], start + m[1].length);
    } else if (m[3] !== undefined) push('number', m[3], start);
    else if (m[4] !== undefined) push('boolean', m[4], start);
    else if (m[5] !== undefined) push('null', m[5], start);
    else push('punct', m[6], start);
    last = start + m[0].length;
  }
  push('plain', line.slice(last), last);
  return tokens;
}
