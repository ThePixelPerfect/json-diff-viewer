import { RangeSet, StateEffect, StateField, type Range } from '@codemirror/state';
import { Decoration, EditorView, GutterMarker, gutterLineClass, WidgetType, type DecorationSet } from '@codemirror/view';
import type { EditorDiff } from '../../lib/editorDiff';

/** Empty block that holds a row open so both editors stay aligned. */
class SpacerWidget extends WidgetType {
  constructor(readonly lines: number) {
    super();
  }
  eq(other: SpacerWidget) {
    return other.lines === this.lines;
  }
  toDOM() {
    const el = document.createElement('div');
    el.className = 'cm-diffSpacer';
    el.style.height = `calc(var(--line-code) * ${this.lines})`;
    el.setAttribute('aria-hidden', 'true');
    return el;
  }
  get estimatedHeight() {
    return this.lines * 20;
  }
  ignoreEvent() {
    return true;
  }
}

class ToneGutterMarker extends GutterMarker {
  constructor(readonly elementClass: string) {
    super();
  }
  eq(other: ToneGutterMarker) {
    return other.elementClass === this.elementClass;
  }
}

const gutterMarkers: Record<string, GutterMarker> = {};
const gutterMarker = (cls: string) => (gutterMarkers[cls] ??= new ToneGutterMarker(cls));

interface DiffState {
  decorations: DecorationSet;
  gutter: RangeSet<GutterMarker>;
}

const EMPTY: DiffState = { decorations: Decoration.none, gutter: RangeSet.empty };

export const setDiffEffect = StateEffect.define<EditorDiff | null>();

function toState(diff: EditorDiff | null, docLength: number): DiffState {
  if (!diff) return EMPTY;
  const gutter: Range<GutterMarker>[] = [];
  const ranges: Range<Decoration>[] = [];
  const clamp = (n: number) => Math.max(0, Math.min(n, docLength));
  for (const s of diff.spacers) {
    ranges.push(Decoration.widget({ widget: new SpacerWidget(s.lines), block: true, side: -1 }).range(clamp(s.pos)));
  }
  for (const l of diff.lines) {
    ranges.push(Decoration.line({ class: l.className }).range(clamp(l.pos)));
    const tone = /cm-diffLine-(added|deleted|modified)/.exec(l.className)?.[1];
    if (tone) gutter.push(gutterMarker(`cm-diffGutter-${tone}`).range(clamp(l.pos)));
  }
  for (const m of diff.marks) {
    const from = clamp(m.from);
    const to = clamp(m.to);
    if (to > from) ranges.push(Decoration.mark({ class: m.className }).range(from, to));
  }
  return { decorations: Decoration.set(ranges, true), gutter: RangeSet.of(gutter, true) };
}

/**
 * Holds the inline diff decorations. They are replaced on each comparison and
 * mapped through edits in between, so highlights follow the text while typing.
 */
export const diffField = StateField.define<DiffState>({
  create: () => EMPTY,
  update(value, tr) {
    let next = tr.docChanged
      ? { decorations: value.decorations.map(tr.changes), gutter: value.gutter.map(tr.changes) }
      : value;
    for (const e of tr.effects) {
      if (e.is(setDiffEffect)) next = toState(e.value, tr.state.doc.length);
    }
    return next;
  },
  provide: (f) => [
    EditorView.decorations.from(f, (v) => v.decorations),
    gutterLineClass.from(f, (v) => v.gutter),
  ],
});
