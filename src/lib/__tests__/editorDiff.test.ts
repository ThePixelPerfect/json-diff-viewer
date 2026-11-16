import { diffJson } from '../diff';
import { buildEditorDiffs } from '../editorDiff';
import { locateValues, pathKey } from '../locate';

const build = (left: string, right: string, active: number | null = null) =>
  buildEditorDiffs(diffJson(JSON.parse(left), JSON.parse(right)), left, right, active);

const lineAt = (text: string, pos: number) => text.slice(0, pos).split('\n').length;

describe('locateValues', () => {
  it('maps paths to source ranges regardless of formatting', () => {
    const text = '{ "a": 1,\n  "b": [true, {"c": "x"}] }';
    const locs = locateValues(text);
    const a = locs.get(pathKey(['a']))!;
    expect(text.slice(a.entryFrom, a.to)).toBe('"a": 1');
    const c = locs.get(pathKey(['b', 1, 'c']))!;
    expect(text.slice(c.from, c.to)).toBe('"x"');
    const b0 = locs.get(pathKey(['b', 0]))!;
    expect(text.slice(b0.entryFrom, b0.to)).toBe('true');
    expect(text.slice(locs.get('[]')!.from, locs.get('[]')!.to)).toBe(text);
  });

  it('handles escaped quotes in keys and strings', () => {
    const text = '{"a\\"b": "q\\"x"}';
    const loc = locateValues(text).get(pathKey(['a"b']))!;
    expect(text.slice(loc.from, loc.to)).toBe('"q\\"x"');
  });
});

describe('buildEditorDiffs', () => {
  const left = '{\n  "a": 1,\n  "b": 2\n}';
  const right = '{\n  "a": 1,\n  "b": 3,\n  "c": {\n    "d": true\n  }\n}';

  it('tints changed lines with the right tone on each side', () => {
    const { left: L, right: R } = build(left, right);
    const tones = (d: typeof L) =>
      d.lines.map((l) => `${lineAt(d.text, l.pos)}:${l.className.replace('cm-diffLine cm-diffLine-', '')}`);
    expect(tones(L)).toEqual(['3:modified']);
    expect(tones(R)).toEqual(['3:modified', '4:added', '5:added', '6:added']);
  });

  it('marks the modified value itself', () => {
    const { left: L, right: R } = build(left, right);
    const valueMark = (d: typeof L) => d.marks.filter((m) => m.className === 'cm-diffValue-modified').map((m) => d.text.slice(m.from, m.to));
    expect(valueMark(L)).toEqual(['2']);
    expect(valueMark(R)).toEqual(['3']);
  });

  it('inserts a spacer on the shorter side so shared lines stay aligned', () => {
    const { left: L, right: R } = build(left, right);
    expect(R.spacers).toEqual([]);
    expect(L.spacers).toHaveLength(1);
    expect(L.spacers[0].lines).toBe(3);
    // Spacer sits above the closing brace, which then lines up with the right side's closing brace.
    expect(lineAt(L.text, L.spacers[0].pos)).toBe(4);
  });

  it('aligns deletions with a spacer on the modified side', () => {
    const { left: L, right: R } = build('{\n  "a": 1,\n  "gone": 2,\n  "z": 3\n}', '{\n  "a": 1,\n  "z": 3\n}');
    expect(L.spacers).toEqual([]);
    expect(R.spacers).toEqual([{ pos: R.text.indexOf('  "z"'), lines: 1 }]);
    expect(L.lines.map((l) => l.className)).toEqual(['cm-diffLine cm-diffLine-deleted']);
  });

  it('uses inline marks when a change shares a line with unchanged content', () => {
    const { right: R } = build('{"a": 1}', '{"a": 1, "b": 2}');
    expect(R.lines).toEqual([]);
    expect(R.marks.map((m) => [R.text.slice(m.from, m.to), m.className])).toEqual([['"b": 2', 'cm-diffInline-added']]);
  });

  it('highlights the active change and records where to scroll', () => {
    const { right: R } = build(left, right, 1);
    expect(R.lines.filter((l) => l.className === 'cm-diffLine-active')).toHaveLength(3);
    expect(R.text.slice(R.changeOffsets[1]).startsWith('"c"')).toBe(true);
  });

  it('produces no decorations for identical documents', () => {
    const { left: L, right: R } = build('{"a": [1, 2]}', '{\n  "a": [1, 2]\n}');
    expect([...L.lines, ...L.marks, ...R.lines, ...R.marks]).toEqual([]);
  });
});
