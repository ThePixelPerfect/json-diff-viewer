import { json } from '@codemirror/lang-json';
import { indentUnit } from '@codemirror/language';
import { linter, lintGutter, type Diagnostic } from '@codemirror/lint';
import { EditorState } from '@codemirror/state';
import { EditorView, placeholder as placeholderExt } from '@codemirror/view';
import { basicSetup } from 'codemirror';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { EditorDiff } from '../../lib/editorDiff';
import { parseJson } from '../../lib/json';
import { diffField, setDiffEffect } from './diffDecorations';
import { editorTheme, jsonHighlighting } from './editorTheme';
import styles from './CodeEditor.module.css';

export interface CodeEditorHandle {
  /** Focuses the editor and places the cursor at `offset`, scrolling it into view. */
  focusAt: (offset: number) => void;
  focus: () => void;
  /** Scrolls `offset` into the middle of the viewport without moving focus or selection. */
  revealOffset: (offset: number) => void;
  getScrollElement: () => HTMLElement | null;
}

export interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  placeholder?: string;
  /** Inline diff decorations; applied when computed for the current text. */
  diff?: EditorDiff | null;
}

const jsonLinter = linter(
  (view): Diagnostic[] => {
    const text = view.state.doc.toString();
    const result = parseJson(text);
    if (result.status !== 'error') return [];
    const from = Math.min(result.error.offset, text.length);
    const to = Math.min(from + 1, text.length);
    return [{ from, to: Math.max(from, to), severity: 'error', message: result.error.message }];
  },
  { delay: 350 },
);

export const CodeEditor = forwardRef<CodeEditorHandle, CodeEditorProps>(function CodeEditor(
  { value, onChange, ariaLabel, placeholder, diff = null },
  ref,
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const view = new EditorView({
      parent: hostRef.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          basicSetup,
          json(),
          jsonLinter,
          lintGutter(),
          diffField,
          indentUnit.of('  '),
          EditorState.tabSize.of(2),
          editorTheme,
          jsonHighlighting,
          placeholderExt(placeholder ?? ''),
          EditorView.contentAttributes.of({ 'aria-label': ariaLabel, spellcheck: 'false' }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onChangeRef.current(update.state.doc.toString());
          }),
        ],
      }),
    });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // The editor is created once; `value` and `diff` changes are synced below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external value changes (format, clear, load) without clobbering undo history.
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({ changes: { from: 0, to: current.length, insert: value } });
    }
  }, [value]);

  // Apply new diff decorations. If the text has moved on since they were computed,
  // keep the existing (mapped) ones rather than drawing at stale offsets.
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    if (diff && diff.text !== view.state.doc.toString()) return;
    view.dispatch({ effects: setDiffEffect.of(diff) });
  }, [diff]);

  useImperativeHandle(ref, () => ({
    focus: () => viewRef.current?.focus(),
    focusAt: (offset: number) => {
      const view = viewRef.current;
      if (!view) return;
      const pos = Math.max(0, Math.min(offset, view.state.doc.length));
      view.dispatch({ selection: { anchor: pos }, effects: EditorView.scrollIntoView(pos, { y: 'center' }) });
      view.focus();
    },
    revealOffset: (offset: number) => {
      const view = viewRef.current;
      if (!view) return;
      const pos = Math.max(0, Math.min(offset, view.state.doc.length));
      view.dispatch({ effects: EditorView.scrollIntoView(pos, { y: 'center' }) });
    },
    getScrollElement: () => viewRef.current?.scrollDOM ?? null,
  }));

  return <div ref={hostRef} className={styles.editor} />;
});
