import type { ReactNode } from 'react';
import { AppIcon } from '../Icons';
import styles from './Toolbar.module.css';

interface ToolbarProps {
  children?: ReactNode;
}

/** Unified macOS-style title bar + toolbar. */
export function Toolbar({ children }: ToolbarProps) {
  return (
    <header className={styles.toolbar}>
      <div className={styles.lights} aria-hidden="true">
        <span className={`${styles.light} ${styles.close}`} />
        <span className={`${styles.light} ${styles.minimize}`} />
        <span className={`${styles.light} ${styles.zoom}`} />
      </div>
      <div className={styles.title}>
        <AppIcon size={18} />
        <h1 className={styles.name}>JSON Diff Viewer</h1>
      </div>
      <div className={styles.actions} role="toolbar" aria-label="Diff actions">
        {children}
      </div>
    </header>
  );
}

export function ToolbarSeparator() {
  return <span className={styles.separator} aria-hidden="true" />;
}
