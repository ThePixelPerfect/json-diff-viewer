import { forwardRef, useDeferredValue, useImperativeHandle, useMemo, useRef } from 'react';
import type { EditorDiff } from '../../lib/editorDiff';
import { parseJson } from '../../lib/json';
import { Button } from '../Button/Button';
import { CodeEditor, type CodeEditorHandle } from '../CodeEditor/CodeEditor';
import { ClearIcon, CopyIcon, FormatIcon } from '../Icons';
import styles from './EditorPanel.module.css';

export interface EditorPanelProps {
  id: string;
  title: string;
  value: string;
  onChange: (value: string) => void;
  onFormat: () => void;
  onCopy: () => void;
  onClear: () => void;
  placeholder?: string;
  diff?: EditorDiff | null;
}

export type EditorPanelHandle = CodeEditorHandle;

export const EditorPanel = forwardRef<EditorPanelHandle, EditorPanelProps>(function EditorPanel(
  { id, title, value, onChange, onFormat, onCopy, onClear, placeholder, diff },
  ref,
) {
  const editorRef = useRef<CodeEditorHandle>(null);
  useImperativeHandle(ref, () => ({
    focus: () => editorRef.current?.focus(),
    focusAt: (offset) => editorRef.current?.focusAt(offset),
    revealOffset: (offset) => editorRef.current?.revealOffset(offset),
    getScrollElement: () => editorRef.current?.getScrollElement() ?? null,
  }));

  // Validate off the critical typing path.
  const deferred = useDeferredValue(value);
  const status = useMemo(() => parseJson(deferred), [deferred]);
  const lineCount = useMemo(() => (deferred === '' ? 0 : deferred.split('\n').length), [deferred]);
  const empty = value.trim() === '';
  const headingId = `${id}-title`;

  return (
    <section className={styles.panel} aria-labelledby={headingId}>
      <div className={styles.header}>
        <h2 id={headingId} className={styles.title}>
          {title}
        </h2>
        <div className={styles.actions}>
          <Button size="sm" variant="plain" icon={<FormatIcon size={14} />} onClick={onFormat} disabled={empty} title={`Format ${title}`} aria-label={`Format ${title}`}>
            Format
          </Button>
          <Button size="sm" variant="plain" icon={<CopyIcon size={14} />} onClick={onCopy} disabled={empty} title={`Copy ${title} as formatted JSON`} aria-label={`Copy ${title}`}>
            Copy
          </Button>
          <Button size="sm" variant="plain" iconOnly icon={<ClearIcon size={14} />} onClick={onClear} disabled={value === ''} title={`Clear ${title}`} aria-label={`Clear ${title}`}>
            Clear
          </Button>
        </div>
      </div>

      <div className={styles.body}>
        <CodeEditor ref={editorRef} value={value} onChange={onChange} ariaLabel={`${title} JSON`} placeholder={placeholder} diff={diff} />
      </div>

      <div className={styles.status} aria-live="polite">
        {status.status === 'ok' && (
          <span className={styles.statusItem}>
            <span className={`${styles.dot} ${styles.valid}`} aria-hidden="true" />
            Valid JSON
          </span>
        )}
        {status.status === 'empty' && <span className={styles.statusItem}>Empty</span>}
        {status.status === 'error' && (
          <button
            type="button"
            className={`${styles.statusItem} ${styles.invalid}`}
            onClick={() => editorRef.current?.focusAt(status.error.offset)}
            title="Jump to error"
          >
            <span className={`${styles.dot} ${styles.error}`} aria-hidden="true" />
            <span className={styles.errorText}>
              Ln {status.error.line}, Col {status.error.column} · {status.error.message}
            </span>
          </button>
        )}
        <span className={styles.meta}>
          {lineCount} {lineCount === 1 ? 'line' : 'lines'}
        </span>
      </div>
    </section>
  );
});
