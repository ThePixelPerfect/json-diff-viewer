import type { Change } from '../../lib/diff';
import { Button } from '../Button/Button';
import { ChevronDownIcon, ChevronUpIcon } from '../Icons';
import styles from './ChangeNavigation.module.css';

interface ChangeNavigationProps {
  changes: Change[];
  active: number | null;
  onNavigate: (direction: 1 | -1) => void;
}

export function ChangeNavigation({ changes, active, onNavigate }: ChangeNavigationProps) {
  const total = changes.length;
  const current = active === null ? null : changes[active];
  return (
    <div className={styles.nav}>
      {current && (
        <span className={styles.path} title={current.pathText}>
          <span className={styles.kind} data-kind={current.kind}>
            {current.kind}
          </span>
          <code className={styles.pathText}>{current.pathText}</code>
        </span>
      )}
      <span className={styles.position} aria-live="polite">
        {active === null ? `${total} ${total === 1 ? 'change' : 'changes'}` : `${active + 1} of ${total}`}
      </span>
      <div className={styles.buttons}>
        <Button
          size="sm"
          iconOnly
          icon={<ChevronUpIcon size={13} />}
          onClick={() => onNavigate(-1)}
          disabled={total === 0}
          title="Previous change ( [ )"
          aria-label="Previous change"
        >
          Previous change
        </Button>
        <Button
          size="sm"
          iconOnly
          icon={<ChevronDownIcon size={13} />}
          onClick={() => onNavigate(1)}
          disabled={total === 0}
          title="Next change ( ] )"
          aria-label="Next change"
        >
          Next change
        </Button>
      </div>
    </div>
  );
}
