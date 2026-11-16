import type { DiffStats } from '../../lib/diff';
import { CheckIcon } from '../Icons';
import styles from './DiffSummary.module.css';

interface DiffSummaryProps {
  stats: DiffStats;
  identical: boolean;
}

const plural = (n: number, word: string) => `${n} ${word}`;

export function DiffSummary({ stats, identical }: DiffSummaryProps) {
  if (identical) {
    return (
      <div className={styles.summary} role="status">
        <span className={styles.identical}>
          <CheckIcon size={14} />
          Documents are identical
        </span>
      </div>
    );
  }
  return (
    <div className={styles.summary} role="status" aria-label="Difference summary">
      <span className={styles.item} data-kind="added">
        <span className={`${styles.dot} ${styles.added}`} aria-hidden="true" />
        {plural(stats.added, 'added')}
      </span>
      <span className={styles.item} data-kind="deleted">
        <span className={`${styles.dot} ${styles.deleted}`} aria-hidden="true" />
        {plural(stats.deleted, 'deleted')}
      </span>
      <span className={styles.item} data-kind="modified">
        <span className={`${styles.dot} ${styles.modified}`} aria-hidden="true" />
        {plural(stats.modified, 'modified')}
      </span>
    </div>
  );
}
