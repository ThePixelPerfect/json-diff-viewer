import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import styles from './App.module.css';
import { Button } from './components/Button/Button';
import { ChangeNavigation } from './components/ChangeNavigation/ChangeNavigation';
import { DiffSummary } from './components/DiffSummary/DiffSummary';
import { DiffViewer } from './components/DiffViewer/DiffViewer';
import { EditorPanel, type EditorPanelHandle, type ImportedFile } from './components/EditorPanel/EditorPanel';
import { ErrorMessage } from './components/ErrorMessage/ErrorMessage';
import { CompareIcon, CopyIcon, FormatIcon } from './components/Icons';
import { ThemeToggle } from './components/ThemeToggle/ThemeToggle';
import { Toast, type ToastMessage } from './components/Toast/Toast';
import { Toolbar, ToolbarSeparator } from './components/Toolbar/Toolbar';
import { VIEW_MODES, ViewModeSelector } from './components/ViewModeSelector/ViewModeSelector';
import { usePersistentState } from './hooks/usePersistentState';
import { useTheme } from './hooks/useTheme';
import { copyText } from './lib/clipboard';
import { compareTexts, SIDE_LABEL, type CompareOutcome, type Side, type SideError } from './lib/compare';
import { unifiedText } from './lib/diff';
import { buildEditorDiffs } from './lib/editorDiff';
import { dragHasFiles } from './lib/fileImport';
import { formatJson } from './lib/json';
import { SAMPLE_MODIFIED, SAMPLE_ORIGINAL } from './lib/samples';

const INDENT = 2;
const DOC_KEY = 'jdv:documents';
const SIDES = ['original', 'modified'] as const;

function loadDocuments(): Record<Side, string> {
  try {
    const raw = localStorage.getItem(DOC_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed?.original === 'string' && typeof parsed?.modified === 'string') return parsed;
    }
  } catch {
    /* ignore corrupt or unavailable storage */
  }
  return { original: SAMPLE_ORIGINAL, modified: SAMPLE_MODIFIED };
}

const isEditableTarget = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');

export default function App() {
  const { theme, toggle: toggleTheme } = useTheme();
  const [viewMode, setViewMode] = usePersistentState('jdv:view', 'split', VIEW_MODES);
  const [docs, setDocs] = useState(loadDocuments);
  const [outcome, setOutcome] = useState<CompareOutcome>(() => compareTexts(docs.original, docs.modified, INDENT));
  const [compared, setCompared] = useState(docs);
  const [activeChange, setActiveChange] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [files, setFiles] = useState<Record<Side, ImportedFile | null>>({ original: null, modified: null });

  const originalRef = useRef<EditorPanelHandle>(null);
  const modifiedRef = useRef<EditorPanelHandle>(null);
  const editors = useMemo(() => ({ original: originalRef, modified: modifiedRef }), []);
  const toastTimer = useRef<number>();
  const compareAfterUpdate = useRef(false);

  const result = outcome.status === 'ok' ? outcome.result : null;
  const stale = compared.original !== docs.original || compared.modified !== docs.modified;

  // Inline highlights for the two editors, computed against the text that was compared.
  const editorDiffs = useMemo(
    () => (result ? buildEditorDiffs(result, compared.original, compared.modified, activeChange) : null),
    [result, compared, activeChange],
  );

  // Persist documents (debounced) so work survives reloads.
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(DOC_KEY, JSON.stringify(docs));
      } catch {
        /* quota exceeded or unavailable */
      }
    }, 400);
    return () => window.clearTimeout(t);
  }, [docs]);

  const notify = useCallback((tone: ToastMessage['tone'], text: string) => {
    window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), tone, text });
    toastTimer.current = window.setTimeout(() => setToast(null), tone === 'error' ? 3600 : 1800);
  }, []);

  const setDoc = useCallback((side: Side, value: string) => setDocs((d) => ({ ...d, [side]: value })), []);

  const importFile = useCallback(
    (side: Side, file: ImportedFile) => {
      setDoc(side, file.text);
      setFiles((f) => ({ ...f, [side]: file }));
      notify('success', `Opened “${file.name}” in ${SIDE_LABEL[side]}`);
    },
    [setDoc, notify],
  );

  const clearSide = useCallback(
    (side: Side) => {
      setDoc(side, '');
      setFiles((f) => ({ ...f, [side]: null }));
      editors[side].current?.focus();
    },
    [setDoc, editors],
  );

  // A file dropped outside the two drop zones would otherwise make the browser navigate to it.
  useEffect(() => {
    const block = (e: DragEvent) => {
      if (!dragHasFiles(e.dataTransfer)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'none';
    };
    window.addEventListener('dragover', block);
    window.addEventListener('drop', block);
    return () => {
      window.removeEventListener('dragover', block);
      window.removeEventListener('drop', block);
    };
  }, []);

  const runCompare = useCallback(() => {
    const next = compareTexts(docs.original, docs.modified, INDENT);
    setOutcome(next);
    setCompared(docs);
    setActiveChange(null);
    return next;
  }, [docs]);

  // Formatting moves every offset, so refresh the highlights once the new text is in place.
  useEffect(() => {
    if (compareAfterUpdate.current) {
      compareAfterUpdate.current = false;
      runCompare();
    }
  }, [docs, runCompare]);

  const revealError = useCallback(
    (err: SideError) => {
      const editor = editors[err.side].current;
      if (err.error) editor?.focusAt(err.error.offset);
      else editor?.focus();
    },
    [editors],
  );

  const formatSide = useCallback(
    (side: Side, quiet = false): boolean => {
      const res = formatJson(docs[side], INDENT);
      if (res.status === 'ok') {
        const text = `${res.text}\n`;
        if (text !== docs[side]) {
          setDoc(side, text);
          compareAfterUpdate.current = true;
        }
        return true;
      }
      if (res.status === 'error') {
        if (!quiet) {
          notify('error', `Can't format ${SIDE_LABEL[side]}: ${res.error.message} (line ${res.error.line}, column ${res.error.column})`);
          editors[side].current?.focusAt(res.error.offset);
        }
        return false;
      }
      return true;
    },
    [docs, notify, setDoc, editors],
  );

  const formatAll = useCallback(() => {
    const failed = SIDES.filter((side) => !formatSide(side, true));
    if (failed.length === 0) {
      notify('success', 'Formatted both documents');
      return;
    }
    const names = failed.map((s) => SIDE_LABEL[s]).join(' and ');
    notify('error', `${names} ${failed.length > 1 ? 'contain' : 'contains'} invalid JSON and wasn't formatted`);
    const first = formatJson(docs[failed[0]]);
    if (first.status === 'error') editors[failed[0]].current?.focusAt(first.error.offset);
  }, [docs, formatSide, notify, editors]);

  const copySide = useCallback(
    async (side: Side) => {
      const res = formatJson(docs[side], INDENT);
      if (res.status !== 'ok') {
        notify('error', `${SIDE_LABEL[side]} contains invalid JSON`);
        return;
      }
      const ok = await copyText(res.text);
      notify(ok ? 'success' : 'error', ok ? `Copied ${SIDE_LABEL[side]} JSON` : 'Clipboard access was denied');
    },
    [docs, notify],
  );

  const copyDiff = useCallback(async () => {
    const next = stale ? runCompare() : outcome;
    if (next.status !== 'ok') {
      notify('error', next.status === 'empty' ? 'Nothing to compare yet' : 'Fix the JSON errors before copying the diff');
      return;
    }
    const ok = await copyText(unifiedText(next.result));
    notify(ok ? 'success' : 'error', ok ? 'Copied diff to clipboard' : 'Clipboard access was denied');
  }, [stale, runCompare, outcome, notify]);

  const navigate = useCallback(
    (dir: 1 | -1) => {
      const total = result?.changes.length ?? 0;
      if (total === 0) return;
      setActiveChange((cur) => (cur === null ? (dir === 1 ? 0 : total - 1) : (cur + dir + total) % total));
    },
    [result],
  );

  // Bring the active change into view in the editors (the other editor follows via scroll sync).
  useEffect(() => {
    if (activeChange === null || !editorDiffs || viewMode !== 'split') return;
    const right = editorDiffs.right.changeOffsets[activeChange];
    if (right !== undefined) modifiedRef.current?.revealOffset(right);
    else originalRef.current?.revealOffset(editorDiffs.left.changeOffsets[activeChange]);
    // Only react to navigation, not to every recomputation of the highlights.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeChange, viewMode]);

  // Keep both editors scrolled together so aligned rows stay side by side.
  useEffect(() => {
    const a = originalRef.current?.getScrollElement();
    const b = modifiedRef.current?.getScrollElement();
    if (!a || !b) return;
    let driver: HTMLElement | null = null;
    let frame = 0;
    const follow = (from: HTMLElement, to: HTMLElement) => () => {
      if (driver && driver !== from) return;
      driver = from;
      if (to.scrollTop !== from.scrollTop) to.scrollTop = from.scrollTop;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        driver = null;
      });
    };
    const onA = follow(a, b);
    const onB = follow(b, a);
    a.addEventListener('scroll', onA, { passive: true });
    b.addEventListener('scroll', onB, { passive: true });
    return () => {
      a.removeEventListener('scroll', onA);
      b.removeEventListener('scroll', onB);
      cancelAnimationFrame(frame);
    };
  }, []);

  // Keyboard shortcuts: ⌘/Ctrl+Enter compares, ⌥⇧F formats, [ and ] step through changes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        runCompare();
        return;
      }
      if (e.altKey && e.shiftKey && e.code === 'KeyF') {
        e.preventDefault();
        formatAll();
        return;
      }
      if (isEditableTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === ']') navigate(1);
      else if (e.key === '[') navigate(-1);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [runCompare, formatAll, navigate]);

  const shortcut = useMemo(() => (/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘↩' : 'Ctrl+Enter'), []);

  return (
    <div className={styles.desktop}>
      <div className={styles.window}>
        <Toolbar>
          <ViewModeSelector value={viewMode} onChange={setViewMode} />
          <ToolbarSeparator />
          <Button icon={<FormatIcon />} onClick={formatAll} collapseLabel title="Format both documents (⌥⇧F)">
            Format All
          </Button>
          <Button icon={<CopyIcon />} onClick={copyDiff} collapseLabel title="Copy diff as unified text">
            Copy Diff
          </Button>
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <ToolbarSeparator />
          <Button variant="primary" icon={<CompareIcon />} onClick={runCompare} title={`Compare (${shortcut})`}>
            Compare
          </Button>
        </Toolbar>

        <div className={styles.statusBar}>
          {outcome.status === 'ok' && <DiffSummary stats={outcome.result.stats} identical={outcome.result.identical} />}
          {outcome.status === 'error' && <ErrorMessage errors={outcome.errors} onReveal={revealError} />}
          {outcome.status === 'empty' && (
            <span className={styles.hint}>
              Paste JSON into both editors, then press <kbd>Compare</kbd> or <kbd>{shortcut}</kbd>.
            </span>
          )}
          {stale && (
            <button type="button" className={styles.stale} onClick={runCompare}>
              Edited since last compare · <span>Refresh</span>
            </button>
          )}
          {result && !result.identical && (
            <div className={styles.navWrap}>
              <ChangeNavigation changes={result.changes} active={activeChange} onNavigate={navigate} />
            </div>
          )}
        </div>

        <main className={styles.main}>
          <div className={styles.editors} hidden={viewMode !== 'split'}>
            {SIDES.map((side) => (
              <EditorPanel
                key={side}
                id={side}
                ref={editors[side]}
                title={SIDE_LABEL[side]}
                value={docs[side]}
                onChange={(v) => setDoc(side, v)}
                onFormat={() => formatSide(side)}
                onCopy={() => copySide(side)}
                onClear={() => clearSide(side)}
                onImport={(file) => importFile(side, file)}
                onImportError={(message) => notify('error', message)}
                file={files[side]}
                placeholder="Drop a JSON file here or paste your JSON"
                diff={editorDiffs ? (side === 'original' ? editorDiffs.left : editorDiffs.right) : null}
              />
            ))}
          </div>

          {viewMode === 'unified' && (
            <div className={styles.unified}>
              {result ? (
                <DiffViewer result={result} activeChange={activeChange} onSelectChange={setActiveChange} />
              ) : (
                <div className={styles.empty}>
                  <p className={styles.emptyTitle}>No diff to show</p>
                  <p className={styles.emptyText}>
                    {outcome.status === 'error'
                      ? 'Fix the problems above, or switch to Side by Side to edit the documents.'
                      : 'Switch to Side by Side to add the documents you want to compare.'}
                  </p>
                  <Button size="sm" onClick={() => setViewMode('split')}>
                    Edit Documents
                  </Button>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
      <Toast toast={toast} />
    </div>
  );
}
