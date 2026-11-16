import { findJsonError, formatJson, offsetToLineColumn, parseJson } from '../json';

describe('parseJson', () => {
  it('parses valid JSON', () => {
    expect(parseJson('{"a": [1, true, null]}')).toEqual({ status: 'ok', value: { a: [1, true, null] } });
  });

  it('parses top-level primitives', () => {
    expect(parseJson('42')).toEqual({ status: 'ok', value: 42 });
    expect(parseJson('"hi"')).toEqual({ status: 'ok', value: 'hi' });
  });

  it('treats whitespace-only input as empty', () => {
    expect(parseJson('   \n\t')).toEqual({ status: 'empty' });
  });

  it('reports line and column for a missing comma', () => {
    const res = parseJson('{\n  "a": 1\n  "b": 2\n}');
    expect(res.status).toBe('error');
    if (res.status !== 'error') return;
    expect(res.error).toMatchObject({ line: 3, column: 3, message: "Missing ',' between properties" });
  });

  it('reports trailing commas', () => {
    const res = parseJson('[1, 2, ]');
    expect(res.status === 'error' && res.error).toMatchObject({ line: 1, column: 8, message: "Trailing comma before ']'" });
  });

  it('explains single-quoted strings and unquoted keys', () => {
    expect(findJsonError("{'a': 1}")?.message).toBe('Property names must use double quotes');
    expect(findJsonError('{a: 1}')?.message).toBe('Property names must be wrapped in double quotes');
    expect(findJsonError("['x']")?.message).toBe('Strings must use double quotes');
  });

  it('reports unterminated input', () => {
    const res = parseJson('{"a": [1, 2');
    expect(res.status === 'error' && res.error.message).toBe("Unexpected end of input, missing ']'");
  });

  it('rejects comments and invalid literals', () => {
    expect(findJsonError('{ // note\n}')?.message).toBe('Comments are not allowed in JSON');
    expect(findJsonError('[undefined]')?.message).toBe("'undefined' is not a valid JSON value");
    expect(findJsonError('[01]')?.message).toBe('Invalid number');
  });

  it('agrees with JSON.parse on valid documents', () => {
    const docs = ['{}', '[]', '{"a":{"b":[1,2,{"c":"\\u00e9\\n"}]}}', '-1.5e+10', 'null'];
    for (const d of docs) expect(findJsonError(d)).toBeNull();
  });
});

describe('formatJson', () => {
  it('pretty-prints with two-space indentation by default', () => {
    expect(formatJson('{"a":1,"b":[1,2],"c":{}}')).toEqual({
      status: 'ok',
      text: '{\n  "a": 1,\n  "b": [\n    1,\n    2\n  ],\n  "c": {}\n}',
    });
  });

  it('supports a custom indent', () => {
    const res = formatJson('{"a":{"b":1}}', 4);
    expect(res.status === 'ok' && res.text).toBe('{\n    "a": {\n        "b": 1\n    }\n}');
  });

  it('does not format invalid JSON', () => {
    expect(formatJson('{"a":}').status).toBe('error');
    expect(formatJson('').status).toBe('empty');
  });
});

describe('offsetToLineColumn', () => {
  it('converts offsets to 1-based positions', () => {
    expect(offsetToLineColumn('ab\ncd', 0)).toEqual({ line: 1, column: 1 });
    expect(offsetToLineColumn('ab\ncd', 4)).toEqual({ line: 2, column: 2 });
  });
});
