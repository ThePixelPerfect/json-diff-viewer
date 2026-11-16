/**
 * Projects a structural diff onto the two editors' own source text.
 *
 * Produces, per side:
 *   - line tints for lines that belong entirely to a change
 *   - inline marks for changes that share a line with unchanged content
 *     (e.g. one property inside a single-line object) and for modified values
 *   - spacer blocks that keep values present in both documents on the same
 *     visual row, similar to a merge view
 *
 * Everything is expressed in character offsets, so the editor layer only has
 * to turn these into decorations.
 */
import type { ChangeKind, DiffResult, PathSegment } from './diff';
import { locateValues, pathKey, type ValueLocation } from './locate';

export interface LineDecoration {
  /** Offset of the start of the line. */
  pos: number;
  className: string;
}

export interface MarkDecoration {
  from: number;
  to: number;
  className: string;
}

export interface SpacerDecoration {
  /** Offset of the start of the line the spacer is inserted above. */
  pos: number;
  lines: number;
}

export interface EditorDiff {
  /** The exact text these offsets were computed for. */
  text: string;
  lines: LineDecoration[];
  marks: MarkDecoration[];
  spacers: SpacerDecoration[];
  /** Offset to scroll to for each change shown on this side. */
  changeOffsets: Record<number, number>;
}

export interface EditorDiffPair {
  left: EditorDiff;
  right: EditorDiff;
}

class TextLines {
  readonly starts: number[] = [0];
  constructor(readonly text: string) {
    for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) this.starts.push(i + 1);
  }
  lineOf(offset: number): number {
    let lo = 0;
    let hi = this.starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.starts[mid] <= offset) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }
  start(line: number) {
    return this.starts[line];
  }
  end(line: number) {
    return line + 1 < this.starts.length ? this.starts[line + 1] - 1 : this.text.length;
  }
}

class SideBuilder {
  readonly lines: LineDecoration[] = [];
  readonly marks: MarkDecoration[] = [];
  readonly spacers: SpacerDecoration[] = [];
  readonly changeOffsets: Record<number, number> = {};
  readonly doc: TextLines;
  readonly locations: Map<string, ValueLocation>;

  constructor(readonly text: string) {
    this.doc = new TextLines(text);
    this.locations = locateValues(text);
  }

  locate(path: PathSegment[] | undefined) {
    return path ? this.locations.get(pathKey(path)) : undefined;
  }

  /** Tints lines fully covered by [from, to) and marks the covered part of shared lines. */
  highlight(from: number, to: number, tone: ChangeKind, active: boolean) {
    const { text, doc } = this;
    const first = doc.lineOf(from);
    const last = doc.lineOf(Math.max(from, to - 1));
    for (let line = first; line <= last; line++) {
      const ls = doc.start(line);
      const le = doc.end(line);
      let s = ls;
      let e = le;
      while (s < e && /\s/.test(text[s])) s++;
      while (e > s && /\s/.test(text[e - 1])) e--;
      if (s === e) continue;
      const covered = s >= from && (e <= to || (e === to + 1 && text[to] === ','));
      if (covered) {
        this.lines.push({ pos: ls, className: `cm-diffLine cm-diffLine-${tone}` });
      } else {
        const mf = Math.max(from, s);
        const mt = Math.min(to, e);
        if (mt > mf) this.marks.push({ from: mf, to: mt, className: `cm-diffInline-${tone}` });
      }
      if (active) this.lines.push({ pos: ls, className: 'cm-diffLine-active' });
    }
  }

  build(): EditorDiff {
    return {
      text: this.text,
      lines: this.lines,
      marks: this.marks,
      spacers: this.spacers,
      changeOffsets: this.changeOffsets,
    };
  }
}

export function buildEditorDiffs(
  result: DiffResult,
  leftText: string,
  rightText: string,
  activeChange: number | null = null,
): EditorDiffPair {
  const L = new SideBuilder(leftText);
  const R = new SideBuilder(rightText);

  for (const change of result.changes) {
    const active = change.id === activeChange;
    const sides: [SideBuilder, PathSegment[] | undefined][] = [
      [L, change.leftPath],
      [R, change.rightPath],
    ];
    for (const [side, path] of sides) {
      const loc = side.locate(path);
      if (!loc) continue;
      side.changeOffsets[change.id] = loc.entryFrom;
      side.highlight(loc.entryFrom, loc.to, change.kind, active);
      if (change.kind === 'modified' && side.doc.lineOf(loc.from) === side.doc.lineOf(loc.to - 1)) {
        side.marks.push({ from: loc.from, to: loc.to, className: 'cm-diffValue-modified' });
      }
    }
  }

  alignSides(result, L, R);
  return { left: L.build(), right: R.build() };
}

/**
 * Inserts spacer blocks so that every value present in both documents starts
 * (and ends) on the same visual row. Anchors that would cross each other,
 * e.g. because keys were reordered, are skipped.
 */
function alignSides(result: DiffResult, L: SideBuilder, R: SideBuilder) {
  const anchors: [number, number][] = [];
  for (const pair of result.pairs) {
    const l = L.locate(pair.left);
    const r = R.locate(pair.right);
    if (!l || !r) continue;
    anchors.push([L.doc.lineOf(l.entryFrom), R.doc.lineOf(r.entryFrom)]);
    anchors.push([L.doc.lineOf(Math.max(l.from, l.to - 1)), R.doc.lineOf(Math.max(r.from, r.to - 1))]);
  }
  anchors.sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  let lastL = -1;
  let lastR = -1;
  let padL = 0;
  let padR = 0;
  for (const [l, r] of anchors) {
    if (l <= lastL || r <= lastR) continue;
    lastL = l;
    lastR = r;
    const vl = l + padL;
    const vr = r + padR;
    if (vl < vr) {
      L.spacers.push({ pos: L.doc.start(l), lines: vr - vl });
      padL += vr - vl;
    } else if (vr < vl) {
      R.spacers.push({ pos: R.doc.start(r), lines: vl - vr });
      padR += vl - vr;
    }
  }
}
