import { CheckIcon, WarningIcon } from '../Icons';
import styles from './Toast.module.css';

export interface ToastMessage {
  id: number;
  tone: 'success' | 'error';
  text: string;
}

export function Toast({ toast }: { toast: ToastMessage | null }) {
  return (
    <div className={styles.region} aria-live="polite" role="status">
      {toast && (
        <div key={toast.id} className={styles.toast} data-tone={toast.tone}>
          {toast.tone === 'success' ? <CheckIcon size={14} /> : <WarningIcon size={14} />}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
