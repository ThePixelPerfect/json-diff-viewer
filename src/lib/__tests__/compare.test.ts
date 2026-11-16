import { compareTexts } from '../compare';

describe('compareTexts', () => {
  it('returns the diff for two valid documents', () => {
    const out = compareTexts('{"a":1}', '{"a":2}');
    expect(out.status).toBe('ok');
    if (out.status === 'ok') expect(out.result.stats.modified).toBe(1);
  });

  it('reports when both editors are empty', () => {
    expect(compareTexts('', '  ')).toEqual({ status: 'empty' });
  });

  it('reports a single empty side', () => {
    const out = compareTexts('{"a":1}', '');
    expect(out.status === 'error' && out.errors).toEqual([
      expect.objectContaining({ side: 'modified', kind: 'empty' }),
    ]);
  });

  it('reports invalid JSON on both sides with locations', () => {
    const out = compareTexts('{"a":', '[1,,2]');
    expect(out.status).toBe('error');
    if (out.status !== 'error') return;
    expect(out.errors.map((e) => e.side)).toEqual(['original', 'modified']);
    expect(out.errors[1].error).toMatchObject({ line: 1, column: 4 });
  });
});
