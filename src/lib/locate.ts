import type { PathSegment } from './diff';

export interface ValueLocation {
  /** Start of the entry: the property key for object members, otherwise the value itself. */
  entryFrom: number;
  /** Start of the value. */
  from: number;
  /** End of the value (exclusive). */
  to: number;
}

export const pathKey = (path: PathSegment[]) => JSON.stringify(path);

/**
 * Maps every JSON path in `text` to its source range, so diff results can be
 * highlighted in the user's own text regardless of its formatting.
 * Expects valid JSON (call after a successful parse).
 */
export function locateValues(text: string): Map<string, ValueLocation> {
  const out = new Map<string, ValueLocation>();
  let i = 0;

  const ws = () => {
    while (i < text.length && /\s/.test(text[i])) i++;
  };

  const skipString = () => {
    i++;
    while (i < text.length && text[i] !== '"') i += text[i] === '\\' ? 2 : 1;
    i++;
  };

  const value = (path: PathSegment[], entryFrom: number | null) => {
    ws();
    const from = i;
    const c = text[i];
    if (c === '{') {
      i++;
      ws();
      if (text[i] === '}') i++;
      else {
        for (;;) {
          ws();
          const keyFrom = i;
          skipString();
          const key = JSON.parse(text.slice(keyFrom, i)) as string;
          ws();
          i++; // :
          value([...path, key], keyFrom);
          ws();
          if (text[i++] === '}') break;
        }
      }
    } else if (c === '[') {
      i++;
      ws();
      if (text[i] === ']') i++;
      else {
        for (let idx = 0; ; idx++) {
          value([...path, idx], null);
          ws();
          if (text[i++] === ']') break;
        }
      }
    } else if (c === '"') {
      skipString();
    } else {
      while (i < text.length && /[^\s,\]}]/.test(text[i])) i++;
    }
    out.set(pathKey(path), { entryFrom: entryFrom ?? from, from, to: i });
  };

  value([], null);
  return out;
}
