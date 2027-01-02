/**
 * code-panel.tsx: mounts CodeMirror with nockerlCodeMirrorTheme before Space Mono arrives (matching
 * `client:visible` when document.fonts.ready already resolved before hydration), so
 * code-panel.browser.ts can verify CodeMirror re-measures once the late font finishes loading.
 */
import { javascript } from '../site/node_modules/@codemirror/lang-javascript/dist/index.js';
import { EditorState } from '../site/node_modules/@codemirror/state/dist/index.js';
import { EditorView, highlightActiveLine, highlightActiveLineGutter, lineNumbers } from '../site/node_modules/@codemirror/view/dist/index.js';
import { nockerlCodeMirrorTheme } from '../site/src/components/demos/_codeMirrorTheme';

const host = document.getElementById('picture')!;

let measureCalls = 0;
const origRequestMeasure = EditorView.prototype.requestMeasure;
EditorView.prototype.requestMeasure = function patchedRequestMeasure(...args: Parameters<typeof origRequestMeasure>) {
  measureCalls++;
  return origRequestMeasure.apply(this, args);
};

const frame = (): Promise<void> => new Promise((done) => requestAnimationFrame(() => done()));

async function settle(): Promise<void> {
  let prev = -1;
  let still = 0;
  while (still < 6) {
    await frame();
    if (measureCalls === prev) still++;
    else {
      prev = measureCalls;
      still = 0;
    }
  }
}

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

let view: EditorView | null = null;

async function mountEditor(): Promise<number> {
  await document.fonts.ready;
  view?.destroy();
  host.replaceChildren();
  measureCalls = 0;
  view = new EditorView({
    parent: host,
    state: EditorState.create({
      doc: SEED,
      extensions: [lineNumbers(), highlightActiveLine(), highlightActiveLineGutter(), javascript({ typescript: true }), nockerlCodeMirrorTheme()],
    }),
  });
  await settle();
  return measureCalls;
}

async function loadLateFont(fontUrl: string): Promise<{ afterLoad: number; gutterCount: number; maxDelta: number }> {
  const face = new FontFace('Space Mono', `url(${fontUrl}) format("woff2")`, { weight: '400', style: 'normal' });
  document.fonts.add(face);
  await face.load();
  await document.fonts.ready;
  await settle();
  const gutters = [...document.querySelectorAll<HTMLElement>('.cm-lineNumbers .cm-gutterElement')].filter(
    (el) => el.getBoundingClientRect().height > 0 && el.textContent?.trim() !== '',
  );
  const lines = [...document.querySelectorAll<HTMLElement>('.cm-content .cm-line')];
  let maxDelta = 0;
  for (let i = 0; i < Math.min(gutters.length, lines.length); i++) {
    const delta = Math.abs(gutters[i]!.getBoundingClientRect().top - lines[i]!.getBoundingClientRect().top);
    if (delta > maxDelta) maxDelta = delta;
  }
  return { afterLoad: measureCalls, gutterCount: gutters.length, maxDelta };
}

Object.assign(globalThis, { mountEditor, loadLateFont });
