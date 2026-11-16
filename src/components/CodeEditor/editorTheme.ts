import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { EditorView } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';

/** Editor chrome driven entirely by CSS variables, so theme switches need no reconfiguration. */
export const editorTheme = EditorView.theme({
  '&': {
    height: '100%',
    fontSize: 'var(--text-code)',
    backgroundColor: 'var(--surface)',
    color: 'var(--text)',
  },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': {
    fontFamily: 'var(--font-mono)',
    lineHeight: 'var(--line-code)',
  },
  '.cm-content': { padding: '8px 0', caretColor: 'var(--blue)' },
  '.cm-line': { padding: '0 14px 0 10px' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--blue)', borderLeftWidth: '1.5px' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, ::selection': {
    backgroundColor: 'var(--selection) !important',
  },
  '.cm-activeLine': { backgroundColor: 'var(--active-line)' },
  '.cm-gutters': {
    backgroundColor: 'var(--surface)',
    color: 'var(--text-tertiary)',
    border: 'none',
    borderRight: '1px solid var(--separator)',
  },
  '.cm-lineNumbers .cm-gutterElement': {
    padding: '0 8px 0 14px',
    minWidth: '40px',
    fontVariantNumeric: 'tabular-nums',
  },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--text-secondary)' },
  '.cm-foldGutter .cm-gutterElement': { padding: '0 4px 0 0', color: 'var(--text-tertiary)' },
  '.cm-foldPlaceholder': {
    backgroundColor: 'var(--segment-track)',
    border: 'none',
    color: 'var(--text-secondary)',
    padding: '0 4px',
    borderRadius: '4px',
  },
  '&.cm-focused .cm-matchingBracket': {
    backgroundColor: 'var(--selection)',
    outline: '0.5px solid var(--border-strong)',
  },
  '.cm-selectionMatch': { backgroundColor: 'var(--segment-track)' },
  '.cm-placeholder': { color: 'var(--text-tertiary)', fontStyle: 'normal' },
  '.cm-lintRange-error': {
    backgroundImage: 'none',
    textDecoration: 'underline wavy var(--red)',
    textUnderlineOffset: '3px',
  },
  '.cm-lint-marker-error': { content: 'none' },
  '.cm-gutter-lint': { width: '12px' },
  '.cm-gutter-lint .cm-gutterElement': { padding: '0 0 0 4px' },
  '.cm-tooltip': {
    backgroundColor: 'var(--window)',
    color: 'var(--text)',
    border: 'none',
    borderRadius: '8px',
    boxShadow: 'var(--shadow-popover)',
    fontFamily: 'var(--font-ui)',
    fontSize: 'var(--text-sm)',
    overflow: 'hidden',
  },
  '.cm-diagnostic': { padding: '6px 10px', borderLeft: 'none' },
  '.cm-diagnostic-error': { borderLeft: '3px solid var(--red)' },
  '.cm-panels': { backgroundColor: 'var(--surface-header)', color: 'var(--text)' },
  '.cm-panels.cm-panels-bottom': { borderTop: '1px solid var(--border)' },
  '.cm-panels.cm-panels-top': { borderBottom: '1px solid var(--border)' },
  '.cm-search': { fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)' },
  '.cm-textfield': {
    backgroundColor: 'var(--surface)',
    border: '1px solid var(--border-strong)',
    borderRadius: '5px',
    color: 'var(--text)',
  },
  '.cm-button': {
    backgroundImage: 'none',
    backgroundColor: 'var(--control)',
    border: 'none',
    boxShadow: 'var(--shadow-control)',
    borderRadius: '5px',
    color: 'var(--text)',
  },
  // Inline diff
  '.cm-line.cm-diffLine-added': { backgroundColor: 'var(--diff-added-bg)' },
  '.cm-line.cm-diffLine-deleted': { backgroundColor: 'var(--diff-deleted-bg)' },
  '.cm-line.cm-diffLine-modified': { backgroundColor: 'var(--diff-modified-bg)' },
  '.cm-line.cm-diffLine-active': { boxShadow: 'inset 3px 0 0 var(--diff-active)' },
  '.cm-diffInline-added': { backgroundColor: 'var(--diff-added-mark)', borderRadius: '3px' },
  '.cm-diffInline-deleted': { backgroundColor: 'var(--diff-deleted-mark)', borderRadius: '3px' },
  '.cm-diffInline-modified': { backgroundColor: 'var(--diff-modified-bg)', borderRadius: '3px' },
  '.cm-diffValue-modified': {
    backgroundColor: 'var(--diff-modified-mark)',
    borderRadius: '3px',
    padding: '1px 0',
  },
  '.cm-gutterElement.cm-diffGutter-added': { backgroundColor: 'var(--diff-added-gutter)', color: 'var(--green-text)' },
  '.cm-gutterElement.cm-diffGutter-deleted': { backgroundColor: 'var(--diff-deleted-gutter)', color: 'var(--red-text)' },
  '.cm-gutterElement.cm-diffGutter-modified': { backgroundColor: 'var(--diff-modified-gutter)', color: 'var(--orange-text)' },
  '.cm-diffSpacer': {
    backgroundColor: 'var(--diff-filler)',
    backgroundImage: 'repeating-linear-gradient(-45deg, transparent 0 5px, var(--diff-filler) 5px 6px)',
  },
  '.cm-searchMatch': { backgroundColor: 'rgba(255, 204, 0, 0.3)' },
  '.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: 'rgba(255, 204, 0, 0.6)' },
});

export const jsonHighlighting = syntaxHighlighting(
  HighlightStyle.define([
    { tag: t.propertyName, color: 'var(--syn-key)' },
    { tag: t.string, color: 'var(--syn-string)' },
    { tag: t.number, color: 'var(--syn-number)' },
    { tag: t.bool, color: 'var(--syn-bool)', fontWeight: '500' },
    { tag: t.null, color: 'var(--syn-null)', fontWeight: '500' },
    { tag: [t.separator, t.brace, t.squareBracket, t.punctuation], color: 'var(--syn-punct)' },
    { tag: t.invalid, color: 'var(--red)' },
  ]),
);
