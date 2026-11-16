import { useEffect, useMemo, useRef, type CSSProperties, type MouseEvent } from 'react';
import { toUnified, type DiffResult } from '../../lib/diff';
import { CodeLine } from './CodeLine';
import styles from './DiffViewer.module.css';

interface DiffViewerProps {
  result: DiffResult;
  activeChange: number | null;
  onSelectChange: (id: number) => void;
}

const SIGN_LABEL = { '+': 'added', '-': 'deleted', ' ': 'unchanged' } as const;

/** Single combined diff of both documents with + / − markers. */
export function DiffViewer({ result, activeChange, onSelectChange }: DiffViewerProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const lines = useMemo(() => toUnified(result.rows), [result.rows]);

  const maxLine = useMemo(() => {
    let max = 1;
    for (const l of lines) max = Math.max(max, l.oldLineNo ?? 0, l.newLineNo ?? 0);
    return max;
  }, [lines]);
  const numWidth = `${Math.max(2, String(maxLine).length)}ch`;

  useEffect(() => {
    if (activeChange === null) return;
    const container = scrollRef.current;
    const el = container?.querySelector<HTMLElement>(`[data-change="${activeChange}"]`);
    if (!container || !el) return;
    const top = Math.max(0, el.offsetTop - container.clientHeight / 3);
    if (typeof container.scrollTo === 'function') container.scrollTo({ top, behavior: 'smooth' });
    else container.scrollTop = top;
  }, [activeChange]);

  const onClick = (e: MouseEvent) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>('[data-change-id]');
    if (row) onSelectChange(Number(row.dataset.changeId));
  };

  return (
    <div
      ref={scrollRef}
      className={styles.viewer}
      style={{ '--num-width': numWidth } as CSSProperties}
      onClick={onClick}
      role="region"
      aria-label="Unified diff"
      tabIndex={0}
    >
      {lines.map((line, i) => {
        const tone = line.sign === '+' ? 'added' : line.sign === '-' ? 'deleted' : 'equal';
        const first = line.changeId !== undefined && lines[i - 1]?.changeId !== line.changeId;
        return (
          <div
            key={i}
            className={`${styles.row} ${styles[tone]} ${line.kind === 'modified' ? styles.isModified : ''}`}
            data-active={(line.changeId !== undefined && line.changeId === activeChange) || undefined}
            data-change={first ? line.changeId : undefined}
            data-change-id={line.changeId}
            data-testid="unified-line"
          >
            <span className={styles.num}>{line.oldLineNo ?? ''}</span>
            <span className={styles.num}>{line.newLineNo ?? ''}</span>
            <span className={styles.sign} aria-label={SIGN_LABEL[line.sign]}>
              {line.sign === ' ' ? '' : line.sign === '-' ? '−' : '+'}
            </span>
            <code className={styles.code}>
              <CodeLine
                text={line.text}
                mark={line.mark}
                markClass={line.kind === 'modified' ? styles.modifiedMark : styles[`${tone}Mark`]}
              />
            </code>
          </div>
        );
      })}
    </div>
  );
}
