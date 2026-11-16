import { memo, type ReactElement } from 'react';
import { tokenizeLine } from '../../lib/tokenize';
import styles from './DiffViewer.module.css';

interface CodeLineProps {
  text: string;
  mark?: [number, number];
  markClass?: string;
}

/** Renders one line of JSON with syntax colouring and an optional emphasised range. */
export const CodeLine = memo(function CodeLine({ text, mark, markClass }: CodeLineProps) {
  const tokens = tokenizeLine(text);
  if (!mark) {
    return (
      <>
        {tokens.map((t, i) => (
          <span key={i} className={styles[t.type]}>
            {t.text}
          </span>
        ))}
      </>
    );
  }

  const [m0, m1] = mark;
  const before: ReactElement[] = [];
  const inside: ReactElement[] = [];
  const after: ReactElement[] = [];
  tokens.forEach((t, i) => {
    const end = t.start + t.text.length;
    const ranges: [number, number, ReactElement[]][] = [
      [t.start, Math.min(end, m0), before],
      [Math.max(t.start, m0), Math.min(end, m1), inside],
      [Math.max(t.start, m1), end, after],
    ];
    ranges.forEach(([from, to, bucket], r) => {
      if (to > from) {
        bucket.push(
          <span key={`${i}-${r}`} className={styles[t.type]}>
            {t.text.slice(from - t.start, to - t.start)}
          </span>,
        );
      }
    });
  });
  return (
    <>
      {before}
      {inside.length > 0 && <mark className={`${styles.mark} ${markClass ?? ''}`}>{inside}</mark>}
      {after}
    </>
  );
});
