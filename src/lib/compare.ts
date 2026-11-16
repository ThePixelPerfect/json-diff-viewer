import { diffJson, type DiffResult } from './diff';
import { parseJson, type JsonError } from './json';

export type Side = 'original' | 'modified';

export interface SideError {
  side: Side;
  kind: 'empty' | 'invalid';
  message: string;
  error?: JsonError;
}

export type CompareOutcome =
  | { status: 'ok'; result: DiffResult }
  | { status: 'empty' }
  | { status: 'error'; errors: SideError[] };

export const SIDE_LABEL: Record<Side, string> = { original: 'Original', modified: 'Modified' };

/** Parses both documents and diffs them, reporting every problem instead of the first one. */
export function compareTexts(original: string, modified: string, indent = 2): CompareOutcome {
  const parsed = { original: parseJson(original), modified: parseJson(modified) };
  if (parsed.original.status === 'empty' && parsed.modified.status === 'empty') return { status: 'empty' };

  const errors: SideError[] = [];
  for (const side of ['original', 'modified'] as const) {
    const p = parsed[side];
    if (p.status === 'empty') {
      errors.push({ side, kind: 'empty', message: `${SIDE_LABEL[side]} is empty. Paste or type a JSON document to compare.` });
    } else if (p.status === 'error') {
      errors.push({ side, kind: 'invalid', message: p.error.message, error: p.error });
    }
  }
  if (errors.length > 0 || parsed.original.status !== 'ok' || parsed.modified.status !== 'ok') {
    return { status: 'error', errors };
  }
  return { status: 'ok', result: diffJson(parsed.original.value, parsed.modified.value, { indent }) };
}
