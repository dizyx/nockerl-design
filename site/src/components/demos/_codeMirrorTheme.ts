/**
 * _codeMirrorTheme: the NOCKERL CodeMirror 6 theme. Every value is a
 * design token, zero hardcoded hues, so the editor is theme-reactive like everything
 * else. This is THE liftable recipe for the dashboard's console (import or copy; the
 * values are var(--token) strings that resolve at render, both themes for free).
 *
 * The editor looks like NockerlCodeBlock: the same dark ground, the same letters, the line
 * numbers on the same ground, and the six colors for code (color.code.*). So code looks the
 * same whether you can edit it or not. The caret and the selection have the accent color
 * (the selection is the soft wash, never an opaque fill).
 */
import { EditorView, ViewPlugin } from '@codemirror/view';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import type { Extension } from '@codemirror/state';

/** Re-measures CodeMirror once late-arriving web fonts finish loading so line numbers stay aligned. */
const measureOnFonts = ViewPlugin.define((view) => {
  let alive = true;
  const remeasure = (): void => {
    if (alive) view.requestMeasure();
  };
  const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
  if (fonts) {
    void fonts.ready.then(remeasure);
    fonts.addEventListener('loadingdone', remeasure);
  }
  return {
    destroy() {
      alive = false;
      fonts?.removeEventListener('loadingdone', remeasure);
    },
  };
});

export function nockerlCodeMirrorTheme(): Extension[] {
  const theme = EditorView.theme({
    '&': {
      backgroundColor: 'var(--color-canvas-alt)',
      color: 'var(--color-on-card)',
      fontSize: 'var(--font-size-12)',
      borderRadius: 'var(--radius-panel)',
    },
    '.cm-content': {
      fontFamily: 'var(--font-family-mono)',
      lineHeight: 'var(--font-line-height-20)',
      caretColor: 'var(--color-accent-primary)',
      padding: 'var(--space-2) 0',
    },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--color-accent-primary)' },
    '&.cm-focused': { outline: 'none' },   /* the PANEL owns the focus treatment */
    '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
      backgroundColor: 'var(--color-accent-primary-soft)',
    },
    '.cm-activeLine': { backgroundColor: 'color-mix(in srgb, var(--color-on-card) 4%, transparent)' },
    '.cm-gutters': {
      backgroundColor: 'var(--color-canvas-alt)',
      color: 'var(--color-on-card-muted)',
      border: 'none',
      fontFamily: 'var(--font-family-mono)',
      lineHeight: 'var(--font-line-height-20)',
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'color-mix(in srgb, var(--color-on-card) 6%, transparent)',
      color: 'var(--color-on-card)',
    },
    '.cm-lineNumbers .cm-gutterElement': { padding: '0 var(--space-3)' },
  });

  const highlight = HighlightStyle.define([
    { tag: [tags.keyword, tags.modifier, tags.operatorKeyword], color: 'var(--color-code-keyword)' },
    { tag: [tags.string, tags.special(tags.string)], color: 'var(--color-code-string)' },
    { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: 'var(--color-code-function)' },
    { tag: [tags.number, tags.bool], color: 'var(--color-code-number)' },
    { tag: [tags.comment, tags.blockComment, tags.lineComment], color: 'var(--color-code-comment)', fontStyle: 'italic' },
    { tag: [tags.typeName, tags.className], color: 'var(--color-code-type)' },
    { tag: tags.propertyName, color: 'var(--color-on-card)' },
    { tag: tags.punctuation, color: 'var(--color-on-card-muted)' },
  ]);

  return [theme, syntaxHighlighting(highlight), measureOnFonts];
}
