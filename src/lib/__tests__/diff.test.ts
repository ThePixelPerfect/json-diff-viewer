import { diffJson, formatPath, toUnified, unifiedText, type DiffResult } from '../diff';

const summary = (r: DiffResult) => r.changes.map((c) => `${c.kind} ${c.pathText}`);

describe('diffJson', () => {
  it('reports identical documents', () => {
    const r = diffJson({ a: 1, b: [1, { c: null }] }, { a: 1, b: [1, { c: null }] });
    expect(r.identical).toBe(true);
    expect(r.changes).toEqual([]);
    expect(r.stats).toEqual({ added: 0, deleted: 0, modified: 0 });
    expect(r.rows.every((row) => row.kind === 'equal')).toBe(true);
  });

  it('ignores key order and formatting', () => {
    expect(diffJson({ a: 1, b: 2 }, { b: 2, a: 1 }).identical).toBe(true);
  });

  it('detects added properties', () => {
    const r = diffJson({ a: 1 }, { a: 1, b: { x: true } });
    expect(summary(r)).toEqual(['added $.b']);
    expect(r.stats.added).toBe(1);
    expect(r.changes[0].newValue).toEqual({ x: true });
    const added = r.rows.filter((row) => row.kind === 'added');
    expect(added.map((row) => row.right?.text)).toEqual(['  "b": {', '    "x": true', '  }']);
    expect(added.every((row) => row.left === null)).toBe(true);
  });

  it('detects deleted properties', () => {
    const r = diffJson({ a: 1, b: 2 }, { a: 1 });
    expect(summary(r)).toEqual(['deleted $.b']);
    expect(r.changes[0].oldValue).toBe(2);
    const row = r.rows.find((x) => x.kind === 'deleted')!;
    expect(row.left?.text).toBe('  "b": 2');
    expect(row.right).toBeNull();
  });

  it('detects modified values and marks the changed value', () => {
    const r = diffJson({ name: 'a', n: 1 }, { name: 'b', n: 1 });
    expect(summary(r)).toEqual(['modified $.name']);
    const row = r.rows.find((x) => x.kind === 'modified')!;
    expect(row.left?.text).toBe('  "name": "a",');
    expect(row.right?.text).toBe('  "name": "b",');
    const [s, e] = row.left!.mark!;
    expect(row.left!.text.slice(s, e)).toBe('"a"');
  });

  it('handles type changes as modifications', () => {
    const r = diffJson({ v: 1 }, { v: '1' });
    expect(summary(r)).toEqual(['modified $.v']);
    expect(diffJson({ v: [1] }, { v: { 0: 1 } }).changes[0].kind).toBe('modified');
    expect(diffJson({ v: null }, { v: false }).changes[0].kind).toBe('modified');
  });

  it('reports nested changes at their exact path', () => {
    const left = { user: { profile: { name: 'Ana', tags: ['a'] }, active: true } };
    const right = { user: { profile: { name: 'Ana Lima', tags: ['a'], age: 30 }, active: true } };
    expect(summary(diffJson(left, right))).toEqual(['modified $.user.profile.name', 'added $.user.profile.age']);
  });

  it('compares arrays of primitives', () => {
    const r = diffJson({ a: [1, 2, 3] }, { a: [1, 5, 3, 4] });
    expect(summary(r)).toEqual(['modified $.a[1]', 'added $.a[3]']);
  });

  it('detects array removals', () => {
    const r = diffJson(['a', 'b', 'c'], ['a', 'c']);
    expect(summary(r)).toEqual(['deleted $[1]']);
  });

  it('compares arrays of objects by position', () => {
    const left = { users: [{ id: 1, role: 'lead' }, { id: 2 }] };
    const right = { users: [{ id: 1, role: 'owner' }, { id: 2 }, { id: 3 }] };
    expect(summary(diffJson(left, right))).toEqual(['modified $.users[0].role', 'added $.users[2]']);
  });

  it('keeps line numbers aligned and correct on both sides', () => {
    const r = diffJson({ a: 1 }, { a: 1, b: 2 });
    const left = r.rows.filter((x) => x.left).map((x) => x.left!.lineNo);
    const right = r.rows.filter((x) => x.right).map((x) => x.right!.lineNo);
    expect(left).toEqual([1, 2, 3]);
    expect(right).toEqual([1, 2, 3, 4]);
    // Trailing commas follow each side's own structure.
    expect(r.rows[1].left?.text).toBe('  "a": 1');
    expect(r.rows[1].right?.text).toBe('  "a": 1,');
  });

  it('points each change at its first display row', () => {
    const r = diffJson({ a: 1, b: 2 }, { a: 9, b: 2, c: 3 });
    for (const change of r.changes) expect(r.rows[change.rowIndex].changeId).toBe(change.id);
  });

  it('handles top-level primitive differences', () => {
    const r = diffJson(1, 2);
    expect(summary(r)).toEqual(['modified $']);
  });
});

describe('unified output', () => {
  it('lists removed lines before added lines', () => {
    const r = diffJson({ a: 1 }, { a: 2 });
    expect(toUnified(r.rows).map((l) => `${l.sign}${l.text}`)).toEqual([' {', '-  "a": 1', '+  "a": 2', ' }']);
  });

  it('produces clipboard text with a header and summary', () => {
    const text = unifiedText(diffJson({ a: 1, b: 2 }, { a: 1, c: 3 }));
    expect(text).toContain('--- Original\n+++ Modified\n# 1 added, 1 deleted, 0 modified');
    expect(text).toContain('-   "b": 2');
    expect(text).toContain('+   "c": 3');
  });
});

describe('formatPath', () => {
  it('uses dot notation where possible and brackets otherwise', () => {
    expect(formatPath([])).toBe('$');
    expect(formatPath(['a', 0, 'b-c', 'd'])).toBe('$.a[0]["b-c"].d');
  });
});
