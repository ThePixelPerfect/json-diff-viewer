import { dragHasFiles, isJsonFile, MAX_IMPORT_BYTES, readJsonFile } from '../fileImport';

const file = (content: string, name = 'data.json', type = 'application/json') => new File([content], name, { type });

describe('isJsonFile', () => {
  it('accepts .json files and JSON media types', () => {
    expect(isJsonFile({ name: 'a.json', type: '' })).toBe(true);
    expect(isJsonFile({ name: 'A.JSON', type: '' })).toBe(true);
    expect(isJsonFile({ name: 'export', type: 'application/json' })).toBe(true);
    expect(isJsonFile({ name: 'x', type: 'application/vnd.api+json' })).toBe(true);
  });

  it('rejects other file types', () => {
    expect(isJsonFile({ name: 'notes.txt', type: 'text/plain' })).toBe(false);
    expect(isJsonFile({ name: 'photo.png', type: 'image/png' })).toBe(false);
    expect(isJsonFile({ name: 'data.json.zip', type: 'application/zip' })).toBe(false);
  });
});

describe('readJsonFile', () => {
  it('returns the file text unchanged for valid JSON', async () => {
    const text = '{\n    "a": [1, 2]\n}\n';
    expect(await readJsonFile(file(text))).toEqual({ status: 'ok', name: 'data.json', text });
  });

  it('strips a UTF-8 byte-order mark', async () => {
    const res = await readJsonFile(file('﻿{"a":1}'));
    expect(res).toMatchObject({ status: 'ok', text: '{"a":1}' });
  });

  it('rejects empty and whitespace-only files', async () => {
    expect(await readJsonFile(file(''))).toMatchObject({ status: 'error', message: expect.stringContaining('is empty') });
    expect(await readJsonFile(file('  \n\t'))).toMatchObject({ status: 'error', message: expect.stringContaining('is empty') });
  });

  it('explains malformed JSON with line and column', async () => {
    const res = await readJsonFile(file('{\n  "a": 1,\n}', 'broken.json'));
    expect(res.status).toBe('error');
    if (res.status !== 'error') return;
    expect(res.message).toContain('“broken.json” isn\'t valid JSON');
    expect(res.message).toContain("Trailing comma before '}'");
    expect(res.message).toContain('line 3, column 1');
    expect(res.message).toContain('left unchanged');
  });

  it('rejects unsupported file types without reading them', async () => {
    const res = await readJsonFile(file('{"a":1}', 'data.txt', 'text/plain'));
    expect(res).toMatchObject({ status: 'error', message: expect.stringContaining("isn't a JSON file (.txt)") });
  });

  it('rejects files over the size limit', async () => {
    const big = file('{}');
    Object.defineProperty(big, 'size', { value: MAX_IMPORT_BYTES + 1 });
    expect(await readJsonFile(big)).toMatchObject({ status: 'error', message: expect.stringContaining('up to 50.0 MB') });
  });
});

describe('dragHasFiles', () => {
  it('only reacts to drags that carry files', () => {
    expect(dragHasFiles({ types: ['Files'] } as unknown as DataTransfer)).toBe(true);
    expect(dragHasFiles({ types: ['text/plain'] } as unknown as DataTransfer)).toBe(false);
    expect(dragHasFiles(null)).toBe(false);
  });
});
