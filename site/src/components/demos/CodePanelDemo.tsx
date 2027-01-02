/**
 * CodePanelDemo: the live island for the dev-console CODE PANEL.
 * A real CodeMirror 6 editor themed ENTIRELY by design tokens (the liftable
 * `nockerlCodeMirrorTheme` in _codeMirrorTheme.ts, with zero hardcoded hues and both
 * themes free), in a frame that looks like NockerlCodeBlock: the same head with the name,
 * the language and the copy button (copying the LIVE document), and the same dark ground.
 *
 * Web-only by scope: the design deliverable for the dashboard is the THEME + this frame.
 */
import { useEffect, useRef, useState } from 'react';
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter } from '@codemirror/view';
import { EditorState } from '@codemirror/state';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { javascript } from '@codemirror/lang-javascript';
import { nockerlCodeMirrorTheme } from './_codeMirrorTheme';
import CopyButton from './_CopyButton';
import { NockerlLanguageBadge } from '@dizyx/nockerl-react';

const STYLES = `
.nk-cp-demo { font-family: var(--font-family-sans); }
.nk-cp-demo__lbl { font-size: var(--font-size-10); letter-spacing: var(--font-tracking-eyebrow); text-transform: uppercase;
  color: var(--color-on-canvas-muted); font-weight: var(--font-weight-label); margin: 0 0 var(--space-2); }
/* the frame and the head of NockerlCodeBlock */
.nk-cp { border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-panel); overflow: hidden; background: var(--color-canvas-alt); }
.nk-cp__bar { display: flex; align-items: center; gap: var(--space-1); padding: var(--space-0-5) var(--space-2) var(--space-0-5) var(--space-3);
  background: var(--color-card-surface3); border-bottom: var(--space-px) solid var(--color-card-hairline); }
.nk-cp__name { flex: 1 1 auto; min-width: 0; font-family: var(--font-family-mono); font-size: var(--font-size-12); color: var(--color-on-card); overflow-wrap: anywhere; }
/* the editor host: CM paints itself via the token theme; cap + scroll inside */
.nk-cp__editor .cm-editor { max-height: var(--size-container-md); }
.nk-cp__editor .cm-scroller { overflow: auto; }
/* the panel owns focus: an inner accent outline when the editor is focused */
.nk-cp:has(.cm-focused) { outline: var(--space-0-5) solid color-mix(in srgb, var(--color-accent-primary) 55%, transparent); outline-offset: calc(var(--space-0-5) * -1); }
.nk-cp-demo__count { font-size: var(--font-size-12); color: var(--color-on-canvas-muted); margin-top: var(--space-4); }
.nk-cp-demo__count b { color: var(--color-accent-primary); }
`;

const SEED = [
  '// An editor with the look of the code block.',
  "import { NockerlChatInput } from '@dizyx/nockerl-react';",
  '',
  'export function send(draft: string): number {',
  "  const trimmed = draft.trim();",
  '  if (!trimmed) return 0;',
  '  return gateway.post({ body: trimmed, retries: 3 });',
  '}',
].join('\n');

// (No compose contract: the demos are the only home; the chrome composes NockerlLanguageBadge + the
// shared CopyButton, and CodeMirror owns its own editor DOM.)

export default function CodePanelDemo() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const [lines, setLines] = useState(SEED.split('\n').length);
  const [chars, setChars] = useState(SEED.length);

  useEffect(() => {
    if (!hostRef.current || viewRef.current) return;
    const view = new EditorView({
      parent: hostRef.current,
      state: EditorState.create({
        doc: SEED,
        extensions: [
          lineNumbers(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          javascript({ typescript: true }),
          nockerlCodeMirrorTheme(),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) {
              setLines(u.state.doc.lines);
              setChars(u.state.doc.length);
            }
          }),
        ],
      }),
    });
    viewRef.current = view;
    let alive = true;
    const fonts = document.fonts;
    const remeasure = (): void => {
      if (alive) view.requestMeasure();
    };
    if (fonts) {
      void fonts.ready.then(remeasure);
      fonts.addEventListener('loadingdone', remeasure);
    }
    return () => {
      alive = false;
      fonts?.removeEventListener('loadingdone', remeasure);
      view.destroy();
      viewRef.current = null;
    };
  }, []);

  return (
    <div className="nk-cp-demo">
      <style>{STYLES}</style>
      <p className="nk-cp-demo__lbl">Write something into it</p>
      <div className="nk-cp">
        <div className="nk-cp__bar">
          <span className="nk-cp__name">send.ts</span>
          <NockerlLanguageBadge language="TypeScript" />
          <CopyButton text={() => viewRef.current?.state.doc.toString() ?? ''} label="Copy code" copiedLabel="Copied to clipboard" />
        </div>
        <div className="nk-cp__editor" ref={hostRef} />
      </div>
      <p className="nk-cp-demo__count">
        <b>{lines}</b> lines, <b>{chars}</b> letters
      </p>
    </div>
  );
}
