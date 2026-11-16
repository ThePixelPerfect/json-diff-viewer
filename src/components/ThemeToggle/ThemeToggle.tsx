import type { Theme } from '../../hooks/useTheme';
import { MoonIcon, SunIcon } from '../Icons';
import styles from './ThemeToggle.module.css';

interface ThemeToggleProps {
  theme: Theme;
  onToggle: () => void;
}

export function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const isDark = theme === 'dark';
  const label = isDark ? 'Switch to light appearance' : 'Switch to dark appearance';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label="Dark appearance"
      title={label}
      className={styles.toggle}
      onClick={onToggle}
    >
      <span className={`${styles.option} ${!isDark ? styles.selected : ''}`}>
        <SunIcon size={14} />
      </span>
      <span className={`${styles.option} ${isDark ? styles.selected : ''}`}>
        <MoonIcon size={13} />
      </span>
      <span className={styles.thumb} data-position={isDark ? 'end' : 'start'} aria-hidden="true" />
    </button>
  );
}
