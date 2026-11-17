import {
  forwardRef,
  useDeferredValue,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import type { EditorDiff } from '../../lib/editorDiff';
import { ACCEPT_ATTRIBUTE, dragHasFiles, readJsonFile } from '../../lib/fileImport';
import { parseJson } from '../../lib/json';
import { Button } from '../Button/Button';
import { CodeEditor, type CodeEditorHandle } from '../CodeEditor/CodeEditor';
import { ClearIcon, CopyIcon, FileIcon, FormatIcon, ImportIcon } from '../Icons';
import styles from './EditorPanel.module.css';

export interface ImportedFile {
  name: string;
  /** Text as imported, used to show when the editor has been edited since. */
  text: string;
}

export interface EditorPanelProps {
  id: string;
  title: string;
  value: string;
  onChange: (value: string) => void;
  onFormat: () => void;
  onCopy: () => void;
  onClear: () => void;
  /** Called with a validated JSON file. Invalid files never reach this callback. */
  onImport: (file: ImportedFile) => void;
  onImportError: (message: string) => void;
  /** The file currently loaded in this editor, if it came from an import. */
  file?: ImportedFile | null;
  placeholder?: string;
  diff?: EditorDiff | null;
}

export type EditorPanelHandle = CodeEditorHandle;

export const EditorPanel = forwardRef<EditorPanelHandle, EditorPanelProps>(function EditorPanel(
  { id, title, value, onChange, onFormat, onCopy, onClear, onImport, onImportError, file, placeholder, diff },
  ref,
) {
  const editorRef = useRef<CodeEditorHandle>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [importing, setImporting] = useState(false);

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
  const edited = !!file && file.text !== value;

  const importFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    setImporting(true);
    try {
      const result = await readJsonFile(list[0]);
      if (result.status === 'ok') {
        onImport({ name: result.name, text: result.text });
        if (list.length > 1) onImportError(`Loaded “${result.name}”. Only one file can be imported per editor at a time.`);
      } else {
        onImportError(result.message);
      }
    } finally {
      setImporting(false);
    }
  };

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) void importFiles(files);
    // Allow picking the same file again later.
    e.target.value = '';
  };

  // Capture-phase handlers so CodeMirror never inserts a dropped file's text at the cursor.
  const onDragEnter = (e: DragEvent) => {
    if (!dragHasFiles(e.dataTransfer)) return;
    e.preventDefault();
    dragDepth.current++;
    setDragging(true);
  };
  const onDragOver = (e: DragEvent) => {
    if (!dragHasFiles(e.dataTransfer)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
  };
  const onDragLeave = (e: DragEvent) => {
    if (!dragHasFiles(e.dataTransfer)) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  };
  const onDrop = (e: DragEvent) => {
    if (!dragHasFiles(e.dataTransfer)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepth.current = 0;
    setDragging(false);
    void importFiles(e.dataTransfer.files);
  };

  return (
    <section
      className={`${styles.panel} ${dragging ? styles.dragging : ''}`}
      aria-labelledby={headingId}
      onDragEnterCapture={onDragEnter}
      onDragOverCapture={onDragOver}
      onDragLeaveCapture={onDragLeave}
      onDropCapture={onDrop}
      data-testid={`${id}-panel`}
    >
      <div className={styles.header}>
        <h2 id={headingId} className={styles.title}>
          {title}
        </h2>
        {file && (
          <span className={styles.file} title={edited ? `${file.name} (edited since import)` : file.name}>
            <FileIcon size={13} />
            <span className={styles.fileName}>{file.name}</span>
            {edited && (
              <span className={styles.edited} aria-label="edited since import">
                Edited
              </span>
            )}
          </span>
        )}
        <div className={styles.actions}>
          <Button
            size="sm"
            variant="plain"
            icon={<ImportIcon size={14} />}
            onClick={() => inputRef.current?.click()}
            disabled={importing}
            title={`Import a JSON file into ${title}`}
            aria-label={`Import JSON into ${title}`}
            collapseLabel
          >
            {importing ? 'Importing…' : 'Import'}
          </Button>
          <Button size="sm" variant="plain" icon={<FormatIcon size={14} />} onClick={onFormat} disabled={empty} title={`Format ${title}`} aria-label={`Format ${title}`} collapseLabel>
            Format
          </Button>
          <Button size="sm" variant="plain" icon={<CopyIcon size={14} />} onClick={onCopy} disabled={empty} title={`Copy ${title} as formatted JSON`} aria-label={`Copy ${title}`} collapseLabel>
            Copy
          </Button>
          <Button size="sm" variant="plain" iconOnly icon={<ClearIcon size={14} />} onClick={onClear} disabled={value === '' && !file} title={`Clear ${title}`} aria-label={`Clear ${title}`}>
            Clear
          </Button>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT_ATTRIBUTE}
          className={styles.fileInput}
          onChange={onPick}
          tabIndex={-1}
          aria-hidden="true"
          data-testid={`${id}-file-input`}
        />
      </div>

      <div className={styles.body}>
        <CodeEditor ref={editorRef} value={value} onChange={onChange} ariaLabel={`${title} JSON`} placeholder={placeholder} diff={diff} />
        {dragging && (
          <div className={styles.dropOverlay} aria-hidden="true">
            <div className={styles.dropLabel}>
              <ImportIcon size={18} />
              Drop to open in {title}
            </div>
          </div>
        )}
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
