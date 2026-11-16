import { useRef, type KeyboardEvent, type ReactElement } from 'react';
import { SplitIcon, UnifiedIcon } from '../Icons';
import styles from './ViewModeSelector.module.css';

export type ViewMode = 'split' | 'unified';
export const VIEW_MODES: readonly ViewMode[] = ['split', 'unified'];

const OPTIONS: { value: ViewMode; label: string; icon: ReactElement }[] = [
  { value: 'split', label: 'Side by Side', icon: <SplitIcon size={14} /> },
  { value: 'unified', label: 'Unified', icon: <UnifiedIcon size={14} /> },
];

interface ViewModeSelectorProps {
  value: ViewMode;
  onChange: (mode: ViewMode) => void;
}

export function ViewModeSelector({ value, onChange }: ViewModeSelectorProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const idx = OPTIONS.findIndex((o) => o.value === value);
    const next = (idx + (e.key === 'ArrowRight' ? 1 : -1) + OPTIONS.length) % OPTIONS.length;
    onChange(OPTIONS[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div className={styles.segmented} role="radiogroup" aria-label="Diff view mode" onKeyDown={onKeyDown}>
      {OPTIONS.map((opt, i) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            className={`${styles.segment} ${selected ? styles.selected : ''}`}
            onClick={() => onChange(opt.value)}
            title={opt.label}
          >
            {opt.icon}
            <span className={styles.label}>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
