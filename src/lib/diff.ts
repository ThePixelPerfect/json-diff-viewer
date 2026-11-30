/**
 * Structural JSON comparison.
 *
 * `jsondiffpatch` computes a delta between the two values. We then walk both
 * values together, guided by that delta, and produce:
 *   - a list of changes (added / deleted / modified) with their JSON paths
 *   - aligned display rows for side-by-side and unified rendering
 *
 * Rendering is derived from the structure rather than from a text diff, so
 * differences are reported at the correct path regardless of whitespace or
 * formatting in the source documents.
 */
import { create, type Delta } from 'jsondiffpatch';

export type ChangeKind = 'added' | 'deleted' | 'modified';
export type RowKind = 'equal' | ChangeKind;
export type PathSegment = string | number;

export interface Change {
  id: number;
  kind: ChangeKind;
  /** Display path: the location in the modified document (or the original, for deletions). */
  path: PathSegment[];
  pathText: string;
  /** Location in the original document (absent for additions). */
  leftPath?: PathSegment[];
  /** Location in the modified document (absent for deletions). */
  rightPath?: PathSegment[];
  oldValue?: unknown;
  newValue?: unknown;
  /** Index of the first display row belonging to this change. */
  rowIndex: number;
}

export interface Cell {
  lineNo: number;
  text: string;
  /** Character range [start, end) of the changed value inside `text`. */
  mark?: [number, number];
}

export interface DiffRow {
  kind: RowKind;
  left: Cell | null;
  right: Cell | null;
  changeId?: number;
}

export interface DiffStats {
  added: number;
  deleted: number;
  modified: number;
}

/** A value present in both documents, in display order. Used to align the two editors. */
export interface PathPair {
  left: PathSegment[];
  right: PathSegment[];
}

export interface DiffResult {
  identical: boolean;
  changes: Change[];
  pairs: PathPair[];
  rows: DiffRow[];
  stats: DiffStats;
}

export interface UnifiedLine {
  sign: ' ' | '+' | '-';
  kind: RowKind;
  text: string;
  oldLineNo: number | null;
  newLineNo: number | null;
  mark?: [number, number];
  changeId?: number;
}

export interface DiffOptions {
  /** Indentation used when rendering rows. */
  indent?: number;
}

const ID_KEYS = ['id', '_id', 'uuid', 'key'];

/**
 * Lets the array diff recognise the same object after items are inserted or
 * removed before it. Objects with an id-like field match on that field;
 * other objects match only when identical. Unmatched neighbours are paired
 * again by position in `alignArray`, so edited objects still read as edits.
 */
function objectHash(item: object): string {
  if (!Array.isArray(item)) {
    for (const k of ID_KEYS) {
      if (!Object.prototype.hasOwnProperty.call(item, k)) continue;
      const v = (item as Record<string, unknown>)[k];
      if (typeof v === 'string' || typeof v === 'number') return `${k}:${typeof v}:${v}`;
    }
  }
  return JSON.stringify(item);
}

const differ = create({
  objectHash,
  arrays: { detectMove: false },
  cloneDiffValues: false,
});

/** Computes the raw jsondiffpatch delta. Exposed for advanced consumers. */
export function computeDelta(left: unknown, right: unknown): Delta {
  return differ.diff(left, right);
}

type Json = unknown;
type JsonObject = Record<string, Json>;

const isObject = (v: Json): v is JsonObject => typeof v === 'object' && v !== null && !Array.isArray(v);
const hasOwn = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
const kindOf = (v: Json) => (Array.isArray(v) ? 'array' : isObject(v) ? 'object' : 'primitive');

const IDENT_RE = /^[A-Za-z_$][\w$]*$/;

export function formatPath(path: PathSegment[]): string {
  let out = '$';
  for (const seg of path) {
    if (typeof seg === 'number') out += `[${seg}]`;
    else if (IDENT_RE.test(seg)) out += `.${seg}`;
    else out += `[${JSON.stringify(seg)}]`;
  }
  return out;
}

/** Orders object keys: follows the modified document, keeping deleted keys near their original position. */
function mergeKeys(leftKeys: string[], rightKeys: string[]): string[] {
  const rightSet = new Set(rightKeys);
  const leftSet = new Set(leftKeys);
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (k: string) => {
    if (!seen.has(k)) {
      seen.add(k);
      out.push(k);
    }
  };
  let li = 0;
  for (const k of rightKeys) {
    if (leftSet.has(k) && leftKeys.indexOf(k, li) !== -1) {
      while (leftKeys[li] !== k) {
        if (!rightSet.has(leftKeys[li])) push(leftKeys[li]);
        li++;
      }
      li++;
      push(k);
      // Deleted keys that directly followed `k` in the original stay next to it.
      while (li < leftKeys.length && !rightSet.has(leftKeys[li])) push(leftKeys[li++]);
    } else {
      push(k);
    }
  }
  for (; li < leftKeys.length; li++) if (!rightSet.has(leftKeys[li])) push(leftKeys[li]);
  // Any remaining left-only keys skipped due to reordering.
  for (const k of leftKeys) if (!rightSet.has(k)) push(k);
  return out;
}

interface Paths {
  left: PathSegment[];
  right: PathSegment[];
}

type ArrayStep =
  | { type: 'pair'; i: number; j: number; delta: Delta }
  | { type: 'del'; i: number }
  | { type: 'add'; j: number };

class RowBuilder {
  rows: DiffRow[] = [];
  changes: Change[] = [];
  pairs: PathPair[] = [];
  private leftNo = 0;
  private rightNo = 0;
  private readonly unit: string;

  constructor(indent: number) {
    this.unit = ' '.repeat(indent);
  }

  private pad(level: number) {
    return this.unit.repeat(level);
  }

  private lines(value: Json, level: number, prefix: string, comma: string): string[] {
    const pad = this.pad(level);
    const body = JSON.stringify(value, null, this.unit.length).split('\n');
    return body.map((line, idx) => {
      let text = pad + (idx === 0 ? prefix : '') + line;
      if (idx === body.length - 1) text += comma;
      return text;
    });
  }

  private cell(side: 'left' | 'right', text: string, mark?: [number, number]): Cell {
    const lineNo = side === 'left' ? ++this.leftNo : ++this.rightNo;
    return mark ? { lineNo, text, mark } : { lineNo, text };
  }

  private addChange(kind: ChangeKind, paths: Paths, oldValue?: Json, newValue?: Json): number {
    const id = this.changes.length;
    const path = kind === 'deleted' ? paths.left : paths.right;
    const change: Change = { id, kind, path, pathText: formatPath(path), rowIndex: this.rows.length };
    if (kind !== 'added') change.leftPath = paths.left;
    if (kind !== 'deleted') change.rightPath = paths.right;
    if (kind !== 'added') change.oldValue = oldValue;
    if (kind !== 'deleted') change.newValue = newValue;
    this.changes.push(change);
    return id;
  }

  private equalRow(textL: string, textR: string) {
    this.rows.push({ kind: 'equal', left: this.cell('left', textL), right: this.cell('right', textR) });
  }

  private equal(left: Json, right: Json, level: number, prefix: string, commaL: string, commaR: string) {
    const l = this.lines(left, level, prefix, commaL);
    const r = this.lines(right, level, prefix, commaR);
    for (let k = 0; k < l.length; k++) this.equalRow(l[k], r[k] ?? l[k]);
  }

  private added(value: Json, level: number, prefix: string, comma: string, paths: Paths) {
    const changeId = this.addChange('added', paths, undefined, value);
    for (const text of this.lines(value, level, prefix, comma)) {
      this.rows.push({ kind: 'added', left: null, right: this.cell('right', text), changeId });
    }
  }

  private deleted(value: Json, level: number, prefix: string, comma: string, paths: Paths) {
    const changeId = this.addChange('deleted', paths, value);
    for (const text of this.lines(value, level, prefix, comma)) {
      this.rows.push({ kind: 'deleted', left: this.cell('left', text), right: null, changeId });
    }
  }

  private modified(
    left: Json,
    right: Json,
    level: number,
    prefix: string,
    commaL: string,
    commaR: string,
    paths: Paths,
  ) {
    const changeId = this.addChange('modified', paths, left, right);
    const l = this.lines(left, level, prefix, commaL);
    const r = this.lines(right, level, prefix, commaR);
    const valueStart = this.pad(level).length + prefix.length;
    const single = l.length === 1 && r.length === 1;
    const count = Math.max(l.length, r.length);
    for (let k = 0; k < count; k++) {
      const lt = l[k];
      const rt = r[k];
      this.rows.push({
        kind: 'modified',
        changeId,
        left: lt === undefined ? null : this.cell('left', lt, single ? [valueStart, lt.length - commaL.length] : undefined),
        right: rt === undefined ? null : this.cell('right', rt, single ? [valueStart, rt.length - commaR.length] : undefined),
      });
    }
  }

  walk(
    left: Json,
    right: Json,
    delta: Delta,
    level: number,
    prefix: string,
    commaL: string,
    commaR: string,
    paths: Paths,
  ): void {
    if (Array.isArray(delta) && (delta.length === 1 || (delta.length === 3 && delta[2] === 0))) {
      // Additions/removals are reported by the parent; not a shared value.
    } else {
      this.pairs.push({ left: paths.left, right: paths.right });
    }
    if (delta === undefined) {
      this.equal(left, right, level, prefix, commaL, commaR);
      return;
    }
    if (Array.isArray(delta)) {
      if (delta.length === 1) this.added(right, level, prefix, commaR, paths);
      else if (delta.length === 3 && delta[2] === 0) this.deleted(left, level, prefix, commaL, paths);
      else this.modified(left, right, level, prefix, commaL, commaR, paths);
      return;
    }
    if (Array.isArray(left) && Array.isArray(right)) {
      this.walkArray(left, right, delta as Record<string, Delta>, level, prefix, commaL, commaR, paths);
    } else if (isObject(left) && isObject(right)) {
      this.walkObject(left, right, delta as Record<string, Delta>, level, prefix, commaL, commaR, paths);
    } else {
      this.modified(left, right, level, prefix, commaL, commaR, paths);
    }
  }

  private walkObject(
    left: JsonObject,
    right: JsonObject,
    delta: Record<string, Delta>,
    level: number,
    prefix: string,
    commaL: string,
    commaR: string,
    paths: Paths,
  ) {
    const pad = this.pad(level);
    this.equalRow(`${pad}${prefix}{`, `${pad}${prefix}{`);
    const leftKeys = Object.keys(left);
    const rightKeys = Object.keys(right);
    const lastL = leftKeys[leftKeys.length - 1];
    const lastR = rightKeys[rightKeys.length - 1];
    for (const key of mergeKeys(leftKeys, rightKeys)) {
      const inL = hasOwn(left, key);
      const inR = hasOwn(right, key);
      const childPrefix = `${JSON.stringify(key)}: `;
      const cL = key === lastL ? '' : ',';
      const cR = key === lastR ? '' : ',';
      const child: Paths = { left: [...paths.left, key], right: [...paths.right, key] };
      // Own keys only: `delta.constructor` would otherwise turn an unchanged "constructor" key into a modification.
      const childDelta = hasOwn(delta, key) ? delta[key] : undefined;
      if (inL && inR) this.walk(left[key], right[key], childDelta, level + 1, childPrefix, cL, cR, child);
      else if (inL) this.deleted(left[key], level + 1, childPrefix, cL, child);
      else this.added(right[key], level + 1, childPrefix, cR, child);
    }
    this.equalRow(`${pad}}${commaL}`, `${pad}}${commaR}`);
  }

  private walkArray(
    left: Json[],
    right: Json[],
    delta: Record<string, Delta>,
    level: number,
    prefix: string,
    commaL: string,
    commaR: string,
    paths: Paths,
  ) {
    const pad = this.pad(level);
    this.equalRow(`${pad}${prefix}[`, `${pad}${prefix}[`);

    for (const step of alignArray(left, right, delta)) {
      if (step.type === 'pair') {
        const cL = step.i === left.length - 1 ? '' : ',';
        const cR = step.j === right.length - 1 ? '' : ',';
        const child = { left: [...paths.left, step.i], right: [...paths.right, step.j] };
        this.walk(left[step.i], right[step.j], step.delta, level + 1, '', cL, cR, child);
      } else if (step.type === 'del') {
        this.deleted(left[step.i], level + 1, '', step.i === left.length - 1 ? '' : ',', {
          left: [...paths.left, step.i],
          right: paths.right,
        });
      } else {
        this.added(right[step.j], level + 1, '', step.j === right.length - 1 ? '' : ',', {
          left: paths.left,
          right: [...paths.right, step.j],
        });
      }
    }

    this.equalRow(`${pad}]${commaL}`, `${pad}]${commaR}`);
  }
}

/**
 * Turns a jsondiffpatch array delta into an ordered sequence of steps.
 *
 * In a jsondiffpatch array delta, `_i` keys are removals at old index `i`,
 * `j` keys holding `[value]` are insertions at new index `j`, and other `j`
 * keys are nested changes at new index `j`. Kept old items map, in order, to
 * the new indices that are not insertions.
 *
 * Adjacent removal/insertion runs are paired by position when the items have
 * the same shape, so `[1, 2, 3] -> [1, 5, 3]` reads as one modification
 * instead of a removal plus an insertion.
 */
function alignArray(left: Json[], right: Json[], delta: Record<string, Delta>): ArrayStep[] {
  const removed = new Set<number>();
  const inserted = new Set<number>();
  for (const key of Object.keys(delta)) {
    if (key === '_t') continue;
    if (key.startsWith('_')) removed.add(Number(key.slice(1)));
    else {
      const d = delta[key];
      if (Array.isArray(d) && d.length === 1) inserted.add(Number(key));
    }
  }

  const raw: ArrayStep[] = [];
  let i = 0;
  let j = 0;
  while (i < left.length || j < right.length) {
    if (i < left.length && removed.has(i)) raw.push({ type: 'del', i: i++ });
    else if (j < right.length && inserted.has(j)) raw.push({ type: 'add', j: j++ });
    else if (i < left.length && j < right.length) raw.push({ type: 'pair', i: i++, j, delta: delta[String(j++)] });
    else if (i < left.length) raw.push({ type: 'del', i: i++ });
    else raw.push({ type: 'add', j: j++ });
  }

  const out: ArrayStep[] = [];
  let k = 0;
  while (k < raw.length) {
    if (raw[k].type === 'pair') {
      out.push(raw[k++]);
      continue;
    }
    const dels: number[] = [];
    const adds: number[] = [];
    while (k < raw.length && raw[k].type !== 'pair') {
      const s = raw[k++];
      if (s.type === 'del') dels.push(s.i);
      else if (s.type === 'add') adds.push(s.j);
    }
    const count = Math.max(dels.length, adds.length);
    for (let m = 0; m < count; m++) {
      const di = dels[m];
      const aj = adds[m];
      if (di !== undefined && aj !== undefined && kindOf(left[di]) === kindOf(right[aj])) {
        out.push({ type: 'pair', i: di, j: aj, delta: differ.diff(left[di], right[aj]) });
      } else {
        if (di !== undefined) out.push({ type: 'del', i: di });
        if (aj !== undefined) out.push({ type: 'add', j: aj });
      }
    }
  }
  return out;
}

export function diffJson(left: unknown, right: unknown, options: DiffOptions = {}): DiffResult {
  const builder = new RowBuilder(options.indent ?? 2);
  const delta = differ.diff(left, right);
  builder.walk(left, right, delta, 0, '', '', '', { left: [], right: [] });
  const stats: DiffStats = { added: 0, deleted: 0, modified: 0 };
  for (const c of builder.changes) stats[c.kind]++;
  return {
    identical: builder.changes.length === 0,
    changes: builder.changes,
    pairs: builder.pairs,
    rows: builder.rows,
    stats,
  };
}

/** Converts aligned rows into a unified listing: removed lines precede added lines within each change. */
export function toUnified(rows: DiffRow[]): UnifiedLine[] {
  const out: UnifiedLine[] = [];
  let k = 0;
  while (k < rows.length) {
    const row = rows[k];
    if (row.kind === 'equal') {
      const text = row.right?.text ?? row.left?.text ?? '';
      out.push({ sign: ' ', kind: 'equal', text, oldLineNo: row.left?.lineNo ?? null, newLineNo: row.right?.lineNo ?? null });
      k++;
      continue;
    }
    const block: DiffRow[] = [];
    while (k < rows.length && rows[k].kind !== 'equal' && rows[k].changeId === row.changeId) block.push(rows[k++]);
    for (const r of block) {
      if (r.left) out.push({ sign: '-', kind: r.kind, text: r.left.text, oldLineNo: r.left.lineNo, newLineNo: null, mark: r.left.mark, changeId: r.changeId });
    }
    for (const r of block) {
      if (r.right) out.push({ sign: '+', kind: r.kind, text: r.right.text, oldLineNo: null, newLineNo: r.right.lineNo, mark: r.right.mark, changeId: r.changeId });
    }
  }
  return out;
}
