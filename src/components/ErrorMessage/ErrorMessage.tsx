import { SIDE_LABEL, type SideError } from '../../lib/compare';
import { WarningIcon } from '../Icons';
import styles from './ErrorMessage.module.css';

interface ErrorMessageProps {
  errors: SideError[];
  onReveal: (error: SideError) => void;
}

/** Compact, single-line explanation of why the documents can't be compared. */
export function ErrorMessage({ errors, onReveal }: ErrorMessageProps) {
  return (
    <div className={styles.wrap} role="alert">
      <WarningIcon size={14} className={styles.icon} />
      <span className={styles.lead}>Can't compare:</span>
      {errors.map((err) => (
        <button key={err.side} type="button" className={styles.item} onClick={() => onReveal(err)} title="Show in editor">
          <strong>{SIDE_LABEL[err.side]}</strong>{' '}
          {err.kind === 'empty' ? (
            'is empty'
          ) : (
            <>
              has invalid JSON at line {err.error?.line}, column {err.error?.column}:{' '}
              <span className={styles.message}>{err.message}</span>
            </>
          )}
        </button>
      ))}
    </div>
  );
}
