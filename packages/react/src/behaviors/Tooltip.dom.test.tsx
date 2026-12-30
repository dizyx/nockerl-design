// When a tooltip comes and goes, what a screen reader gets of it, and what a server sends. Where it stands is in pictures/above.browser.ts.
import { afterEach, expect, spyOn, test } from 'bun:test';
import * as React from 'react';
import { StrictMode, type ReactNode } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { NockerlDrawer } from '../composites/Drawer.js';
import { NockerlSelect } from '../composites/Select.js';
import { NockerlButton } from '../primitives/Button.js';
import { NockerlIconButton } from '../primitives/IconButton.js';
import { NockerlMenu } from './Menu.js';
import { NockerlPopover } from './Popover.js';
import { NockerlTooltip } from './Tooltip.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
let host: HTMLElement;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

async function show(page: ReactNode): Promise<void> {
  if (!root || !host.isConnected) {
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  }
  await act(() => root!.render(page));
}

const wait = (ms: number): Promise<void> => act(() => new Promise((done) => setTimeout(done, ms)));
const button = (name = 'a'): HTMLElement => host.querySelector(`#${name}`)!;
const words = (): string[] => [...host.querySelectorAll('[role=tooltip]')].map((tip) => tip.textContent!);
/** React makes "enter" and "leave" out of these two. */
const pointer = (type: 'over' | 'out' | 'down', at = button(), pointerType = 'mouse'): Promise<void> =>
  act(() => void at.dispatchEvent(new PointerEvent(`pointer${type}`, { bubbles: true, pointerType })));
const point = async (at = button(), pointerType = 'mouse'): Promise<void> => {
  await pointer('over', at, pointerType);
  await wait(30);
};

test('it comes with the mouse, and goes when the mouse leaves', async () => {
  await show(<NockerlTooltip text="Copy link" delayMs={0}><NockerlButton id="a" text="Copy" /></NockerlTooltip>);
  expect(words()).toEqual([]);
  await point();
  expect(words()).toEqual(['Copy link']);
  await pointer('out');
  await wait(180);
  expect(words()).toEqual([]);
});

test('it waits for a moment, and somebody who only passes by never sees it', async () => {
  await show(<NockerlTooltip text="Copy link" delayMs={60}><NockerlButton id="a" text="Copy" /></NockerlTooltip>);
  await point();
  expect(words()).toEqual([]);
  await pointer('out');
  await wait(90);
  expect(words()).toEqual([]);
});

test('there is none for a finger', async () => {
  await show(<NockerlTooltip text="Copy link" delayMs={0}><NockerlButton id="a" text="Copy" /></NockerlTooltip>);
  await point(button(), 'touch');
  expect(words()).toEqual([]);
});

test('a click takes it away, and what the button does by itself comes first', async () => {
  const heard: string[] = [];
  const say = (what: string) => (): void => void heard.push(`${what}, ${words().length} open`);
  await show(
    <NockerlTooltip text="Copy link" delayMs={0}>
      <NockerlButton id="a" text="Copy" onClick={say('click')} onPointerDown={say('down')} onPointerEnter={say('enter')} />
    </NockerlTooltip>,
  );
  await point();
  await pointer('down');
  await act(() => button().click());
  expect(heard).toEqual(['enter, 0 open', 'down, 1 open', 'click, 1 open']);
  await wait(180);
  expect(words()).toEqual([]);
});

test('Escape takes it away and stays free for the page', async () => {
  await show(<NockerlTooltip text="Copy link" delayMs={0}><NockerlButton id="a" text="Copy" /></NockerlTooltip>);
  await point();
  const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
  await act(() => void button().dispatchEvent(escape));
  await wait(180);
  expect([words(), escape.defaultPrevented]).toEqual([[], false]);
});

test('a screen reader hears the words after what the button says about itself, and never its name twice', async () => {
  const described = (): (string | null)[] => ['aria-description', 'aria-describedby'].map((name) => button().getAttribute(name));
  // At once, because it reads the button long before the words come.
  await show(<NockerlTooltip text="It is still running"><NockerlButton id="a" text="Delete" disabled /></NockerlTooltip>);
  expect(described()).toEqual(['It is still running', null]);
  await show(<NockerlTooltip key="2" text="It is still running"><NockerlButton id="a" text="Delete" aria-description="For ever." /></NockerlTooltip>);
  expect(described()).toEqual(['For ever. It is still running', null]);

  // A button that points at a text of its own: only that one would count.
  await show(<NockerlTooltip key="3" text="It is still running" delayMs={0}><NockerlButton id="a" text="Delete" aria-describedby="own" /></NockerlTooltip>);
  expect(described()).toEqual([null, 'own']);
  await point();
  expect(described()).toEqual([null, `own ${host.querySelector('[role=tooltip]')!.id}`]);

  await show(<NockerlTooltip key="4" text="Copy link" delayMs={0}><NockerlIconButton id="a" icon="x" label="Copy link" /></NockerlTooltip>);
  await point();
  expect([words(), described()]).toEqual([['Copy link'], [null, null]]);

  // Its name can say more than the words do.
  await show(<NockerlTooltip key="5" text="Greenhouse"><NockerlIconButton id="a" icon="x" label="Greenhouse, 2 to read" /></NockerlTooltip>);
  expect(described()).toEqual([null, null]);
  await show(<NockerlTooltip key="6" text="Green"><NockerlIconButton id="a" icon="x" label="Greenhouse, 2 to read" /></NockerlTooltip>);
  expect(described()).toEqual(['Green', null]);
});

test('nothing comes behind the last button of a row, because an app gives every other one a margin', async () => {
  const tip = (id: string): ReactNode => <NockerlTooltip text={id} delayMs={0}><NockerlButton id={id} text={id} /></NockerlTooltip>;
  await show(<p>{tip('a')}{tip('b')}</p>);
  const row = (): string => [...host.querySelector('p')!.children].map((one) => one.id || one.className).join(' ');
  await point(button('b'));
  expect(row()).toBe('a nk-above b');
  await pointer('out', button('b'));
  await wait(180);
  await point(button('a'));
  expect(row()).toBe('a nk-above b');
});

test('the button stays the same one when the words come and go', async () => {
  const page = (text: string | undefined): ReactNode => <NockerlTooltip text={text} delayMs={0}><NockerlButton id="a" text="Copy" /></NockerlTooltip>;
  await show(page(undefined));
  const before = button();
  await point();
  expect(words()).toEqual([]);
  await show(page('Copy link'));
  await point();
  await show(page('Copied'));
  expect(words()).toEqual(['Copied']);
  await show(page(undefined));
  expect([words(), button() === before]).toEqual([[], true]);
});

test('it goes with its button', async () => {
  const Button = ({ there, ...rest }: { there: boolean }): ReactNode => there && <NockerlButton id="a" text="Copy" {...rest} />;
  const page = (there: boolean): ReactNode => <NockerlTooltip text="Copy link" delayMs={0}><Button there={there} /></NockerlTooltip>;
  await show(page(true));
  await point();
  expect(words()).toEqual(['Copy link']);
  await show(page(false));
  await wait(220);
  expect(words()).toEqual([]);
});

test('with a function, a tip stands in its stage, or above the page when nobody gives one', async () => {
  const where = (): string | undefined => host.querySelector('[role=tooltip]')!.parentElement!.className;
  const page = (staged: boolean): ReactNode => (
    <NockerlTooltip key={String(staged)} delayMs={0}>
      {({ stageRef, triggerProps, tip }) => (
        <div className="stage" ref={staged ? stageRef : null}>
          {['a', 'b'].map((id) => <NockerlButton key={id} id={id} text={id} {...triggerProps({ key: id, text: id, side: 'top', multiline: false, width: 220 })} />)}
          {tip}
        </div>
      )}
    </NockerlTooltip>
  );
  const mouse = (type: 'over' | 'out', id: string): Promise<void> => act(() => void button(id).dispatchEvent(new MouseEvent(`mouse${type}`, { bubbles: true })));
  for (const staged of [true, false]) {
    await show(page(staged));
    await mouse('over', 'a');
    await wait(30);
    expect([words(), where()]).toEqual([['a'], staged ? 'stage' : 'nk-above']);
    // Straight on to the next one: the first is still on its way out, and must not take the second one with it.
    await mouse('out', 'a');
    await mouse('over', 'b');
    await wait(220);
    expect(words()).toEqual(['b']);
  }
});

test('a server sends only the button, and React takes it over without a word', async () => {
  const page = <StrictMode><NockerlTooltip text="Copy link" delayMs={0}><NockerlButton id="a" text="Copy" /></NockerlTooltip></StrictMode>;
  const html = renderToString(page);
  expect(html).toBe(renderToString(<NockerlButton id="a" text="Copy" aria-description="Copy link" />));

  host = document.createElement('div');
  host.innerHTML = html;
  document.body.append(host);
  const complaints = spyOn(console, 'error').mockImplementation(() => {});
  await act(() => void (root = hydrateRoot(host, page)));
  await point();
  expect([words(), complaints.mock.calls]).toEqual([['Copy link'], []]);
  complaints.mockRestore();
});

test('a button with a tooltip, a menu or a popover is still a button for the foot of a drawer', async () => {
  const warnings = spyOn(console, 'warn').mockImplementation(() => {});
  const foot = (tag: ReactNode): ReactNode => <NockerlDrawer open mode="inline" stage={null} title="Files" onDismiss={() => {}} footer={tag}>x</NockerlDrawer>;
  await show(foot(<NockerlTooltip text="Copy link"><NockerlIconButton icon="x" label="Copy" /></NockerlTooltip>));
  await show(foot(<NockerlMenu items={[]}><NockerlTooltip text="More"><NockerlIconButton icon="x" label="More of it" /></NockerlTooltip></NockerlMenu>));
  await show(foot(<NockerlPopover content="Some words"><NockerlButton text="More" /></NockerlPopover>));
  expect(warnings.mock.calls.length).toBe(0);
  await show(foot(<NockerlTooltip text="Copy link"><NockerlSelect label="Model" options={[]} value={null} onChange={() => {}} /></NockerlTooltip>));
  expect(warnings.mock.calls.length).toBe(1);
  warnings.mockRestore();
});
