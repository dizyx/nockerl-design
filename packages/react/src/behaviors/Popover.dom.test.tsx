// When a popover opens and closes, where the focus goes, and what a screen reader gets. Where it stands is in `pictures/above-menu.browser.ts`.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { useRef, type ReactNode } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { NockerlButton } from '../primitives/Button.js';
import { NockerlTextField } from '../primitives/Field.js';
import { NockerlPopover, type NockerlPopoverHandle, type NockerlPopoverProps } from './Popover.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
let host: HTMLElement;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});
async function draw(page: ReactNode): Promise<void> {
  await act(() => root?.unmount());
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(() => root!.render(page));
}
const wait = (ms: number): Promise<void> => act(() => new Promise((done) => setTimeout(done, ms)));
const button = (): HTMLElement => document.getElementById('more')!;
const panel = (): HTMLElement | null => host.querySelector('.nk-pp-pop');
const focused = (): string => {
  const now = document.activeElement as HTMLElement;
  return now === panel() ? 'the panel' : now.getAttribute('name') || now.id || now.tagName;
};
const key = async (name: string, shiftKey = false): Promise<KeyboardEvent> => {
  const event = new KeyboardEvent('keydown', { key: name, shiftKey, bubbles: true, cancelable: true });
  await act(() => void document.activeElement!.dispatchEvent(event));
  await wait(5);
  return event;
};
const click = async (one: Element, detail = 1): Promise<void> => {
  await act(() => void one.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail })));
  await wait(5);
};

const FIELDS = (
  <>
    <NockerlTextField name="first" label="First" value="" />
    <NockerlButton id="last" text="Save" />
  </>
);

// ── The form with a handle and a boundary, as it was before one could leave the boundary out ──

function Bounded({ hear, handle, viaKeyboard = false, ...props }: { hear: (id: string | null) => void; handle: { current: NockerlPopoverHandle | null }; viaKeyboard?: boolean | undefined } & Partial<NockerlPopoverProps>) {
  const boundaryRef = useRef<HTMLDivElement>(null);
  return (
    <div ref={boundaryRef} style={{ position: 'relative' }}>
      <NockerlButton id="more" text="More" onClick={(e) => handle.current!.open('a', 'bottom', e.currentTarget, viaKeyboard)} />
      <NockerlPopover boundaryRef={boundaryRef} handleRef={handle} onOpenChange={hear} renderContent={(id, titleId) => <><h3 id={titleId}>About {id}</h3>{FIELDS}</>} {...props} />
    </div>
  );
}

test('in a boundary: it opens by its handle, says so, and gives the focus back', async () => {
  const heard: (string | null)[] = [];
  const handle: { current: NockerlPopoverHandle | null } = { current: null };
  await draw(<Bounded hear={(id) => heard.push(id)} handle={handle} />);
  expect([heard.splice(0), handle.current!.openId]).toEqual([[null], null]);
  for (const how of [() => act(() => handle.current!.close()), () => click(host.querySelector('.nk-pp-scrim')!), () => key('Escape')]) {
    await click(button());
    expect([heard.splice(0), handle.current!.openId, focused()]).toEqual([['a'], 'a', 'the panel']);
    const [role, title, modal] = ['role', 'aria-labelledby', 'aria-modal'].map((name) => panel()!.getAttribute(name));
    expect([role, document.getElementById(title!)!.textContent, modal]).toEqual(['dialog', 'About a', 'false']);
    await how();
    await wait(200);
    expect([heard.splice(0), handle.current!.openId, !!panel(), focused()]).toEqual([[null], null, false, 'more']);
  }
});

test('in a boundary: with a key, the focus goes to the first field, and Tab stays in it', async () => {
  const handle: { current: NockerlPopoverHandle | null } = { current: null };
  await draw(<Bounded hear={() => {}} handle={handle} viaKeyboard />);
  await click(button());
  expect(focused()).toBe('first');
  expect([(await key('Tab', true)).defaultPrevented, focused()]).toEqual([true, 'last']);
  expect([(await key('Tab')).defaultPrevented, focused()]).toEqual([true, 'first']);
  expect((await key('Tab')).defaultPrevented).toBe(false); // the browser goes on by itself
});

test('in a boundary: bare, without focus, and Escape from wherever the focus is', async () => {
  const handle: { current: NockerlPopoverHandle | null } = { current: null };
  await draw(<Bounded hear={() => {}} handle={handle} bare autoFocus={false} getWidth={() => '20rem'} />);
  button().focus();
  await click(button());
  expect([focused(), panel()!.hasAttribute('role'), host.querySelectorAll('.nk-pp-arrow').length, panel()!.style.getPropertyValue('--nk-pp-w')]).toEqual(['more', false, 0, '20rem']);
  await key('Escape');
  await wait(200);
  expect(!!panel()).toBe(false);
});

// ── The form around one button ──

test('around a button: it opens and closes by itself, and what is in it can close it', async () => {
  const heard: (string | null)[] = [];
  await draw(<NockerlPopover label="Rename" content={(close) => <><NockerlTextField name="first" label="First" value="" /><NockerlButton id="last" text="Save" onClick={close} /></>} onOpenChange={(id) => heard.push(id)}><NockerlButton id="more" text="More" /></NockerlPopover>);
  const says = (): (string | null)[] => ['aria-haspopup', 'aria-expanded', 'aria-controls'].map((name) => button().getAttribute(name));
  expect(says()).toEqual(['dialog', 'false', null]);
  await click(button());
  expect([says(), focused(), panel()!.getAttribute('role'), panel()!.getAttribute('aria-label')]).toEqual([['dialog', 'true', panel()!.id], 'the panel', 'dialog', 'Rename']);
  await click(document.getElementById('last')!);
  expect([says(), focused()]).toEqual([['dialog', 'false', null], 'more']);
  await wait(200);
  expect([!!panel(), heard]).toEqual([false, [null, 'Rename', null]]);
  // With Enter, a browser says that there was no click. Then the focus begins in the first field.
  await click(button(), 0);
  expect(focused()).toBe('first');
});

test('around a button: without a label it has the name of the button, and without a field it has the focus itself', async () => {
  await draw(<NockerlPopover content="Only words"><NockerlButton id="more" text="More" /></NockerlPopover>);
  await click(button(), 0);
  expect([panel()!.getAttribute('aria-labelledby'), panel()!.getAttribute('aria-label'), focused()]).toEqual(['more', null, 'the panel']);
  await key('Escape');
  await draw(<NockerlPopover key="2" content="Only words" autoFocus={false}><NockerlButton id="more" text="More" /></NockerlPopover>);
  button().focus();
  await click(button(), 0);
  expect([!!panel(), focused()]).toEqual([true, 'more']);
  // Escape is meant for it all the same, and the page does not hear the key.
  expect((await key('Escape')).defaultPrevented).toBe(true);
  await wait(200);
  expect(!!panel()).toBe(false);
});

test('Escape first ends what somebody does in it', async () => {
  await draw(<NockerlPopover content={<NockerlTextField name="first" label="First" value="" onKeyDown={(e) => { if (e.key === 'Escape') e.preventDefault(); }} />}><NockerlButton id="more" text="More" /></NockerlPopover>);
  await click(button(), 0);
  await key('Escape');
  await wait(200);
  expect(!!panel()).toBe(true);
});

test('it opens again while it is still on its way out, and stays', async () => {
  await draw(<NockerlPopover content="Only words"><NockerlButton id="more" text="More" /></NockerlPopover>);
  await click(button());
  await click(button());
  await click(button());
  await wait(250);
  expect([!!panel(), button().getAttribute('aria-expanded')]).toEqual([true, 'true']);
});

test('an app may close it to be on the safe side, and the focus does not jump to its button', async () => {
  const handle: { current: NockerlPopoverHandle | null } = { current: null };
  await draw(<Bounded hear={() => {}} handle={handle} />);
  await click(button());
  for (let n = 0; n < 2; n++) {
    await act(() => handle.current!.close());
    expect(focused()).toBe(n ? 'BODY' : 'more');
    await wait(200);
    button().blur();
  }
});

test('a server sends only the button, and React takes it over without a word', async () => {
  const page = <React.StrictMode><NockerlPopover content="Only words"><NockerlButton text="More" /></NockerlPopover></React.StrictMode>;
  const html = renderToString(page);
  expect([html.includes('More'), html.includes('Only words'), html.includes('popover=')]).toEqual([true, false, false]);
  host = document.body.appendChild(document.createElement('div'));
  host.innerHTML = html;
  const said: unknown[] = [];
  const { error } = console;
  console.error = (...words: unknown[]) => void said.push(words);
  await act(() => { root = hydrateRoot(host, page, { onRecoverableError: (problem) => said.push(problem) }); });
  console.error = error;
  expect(said).toEqual([]);
});
