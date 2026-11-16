import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import styles from './Button.module.css';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'primary' | 'plain';
  size?: 'md' | 'sm';
  icon?: ReactNode;
  /** Visually hide the label on narrow screens (still announced to screen readers). */
  collapseLabel?: boolean;
  iconOnly?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'default', size = 'md', icon, collapseLabel, iconOnly, className, children, type = 'button', ...rest },
  ref,
) {
  const cls = [
    styles.button,
    styles[variant],
    styles[size],
    iconOnly ? styles.iconOnly : '',
    collapseLabel ? styles.collapse : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <button ref={ref} type={type} className={cls} {...rest}>
      {icon && <span className={styles.icon}>{icon}</span>}
      {children !== undefined && <span className={iconOnly ? styles.srOnly : styles.label}>{children}</span>}
    </button>
  );
});
