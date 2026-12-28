// Text is text. Banner, Toast and Callout used to run the HTML in their text, so a message that
// came from somewhere else could run a script in the page. A string is shown as it is now, and
// markup comes in as JSX.
import { expect, test } from 'bun:test';
import * as React from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { NockerlBanner } from './Banner.js';
import { NockerlCallout } from './Callout.js';
import { NockerlToast } from './Toast.js';

const act = (React as unknown as { act: (cb: () => void) => void }).act;

const COMPONENTS: [string, (text: ReactNode) => ReactNode][] = [
  ['NockerlBanner', (text) => <NockerlBanner message={text} />],
  ['NockerlToast', (text) => <NockerlToast message={text} onClose={() => {}} />],
  ['NockerlCallout', (text) => <NockerlCallout>{text}</NockerlCallout>],
];

const HTML = [
  '<img src=x onerror="window.ran = true">',
  '<script>window.ran = true</script>',
  '<a href="javascript:window.ran = true">link</a>',
  '<b>bold</b> &amp; <i>more</i>',
];

function mount(node: ReactNode): { host: HTMLElement; unmount: () => void } {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(node));
  return { host, unmount: () => { act(() => root.unmount()); host.remove(); } };
}

for (const [name, render] of COMPONENTS) {
  test.each(HTML)(`${name} shows %s letter by letter`, (html) => {
    const { host, unmount } = mount(render(html));
    expect(host.textContent).toContain(html);
    expect(host.querySelectorAll('img, script, a, b, i').length).toBe(0);
    expect((window as unknown as { ran?: boolean | undefined }).ran).toBeUndefined();
    unmount();

    // The same on a server, where nothing but the escaping stands between a text and the page.
    expect(renderToStaticMarkup(render(html))).toContain(html.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;'));
  });

  test(`${name} takes JSX for a bold word`, () => {
    const { host, unmount } = mount(render(<>Deploy finished. <b>api-server</b> is live.</>));
    expect(host.querySelector('b')?.textContent).toBe('api-server');
    expect(host.textContent).toContain('Deploy finished. api-server is live.');
    unmount();
  });
}
