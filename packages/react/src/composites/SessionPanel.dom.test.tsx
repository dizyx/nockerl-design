// NockerlSessionPanel: section landmark, new vs existing title editing, mouse vs finger focus, Enter-to-start, disabled start, choice/trailing slots, and page switching.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { NockerlButton } from '../primitives/Button.js';
import { NockerlSessionPanel, type NockerlSessionPanelProps } from './SessionPanel.js';
import { NockerlTextArea } from './TextArea.js';

const act = (React as unknown as { act: (run: () => void) => void }).act;
let root: Root | undefined;

let waiting: FrameRequestCallback[] = [];
let now = 0;
const { requestAnimationFrame: request, cancelAnimationFrame: cancel, matchMedia } = window;
const pass = (ms: number): void => {
  for (let left = ms; left > 0; left -= 16) {
    act(() => {
      now += 16;
      for (const run of waiting.splice(0)) run(now);
    });
  }
};

let isTouch = false;
let isReduced = true;
const setMedia = (opts: { touch?: boolean | undefined; reduced?: boolean | undefined }): void => {
  if (opts.touch !== undefined) isTouch = opts.touch;
  if (opts.reduced !== undefined) isReduced = opts.reduced;
  window.matchMedia = ((query: string) => ({
    matches: query.includes('hover: none') ? isTouch : query.includes('prefers-reduced-motion') ? isReduced : false,
  })) as unknown as typeof matchMedia;
};

beforeEach(() => {
  waiting = [];
  now = 0;
  globalThis.requestAnimationFrame = (run) => waiting.push(run);
  globalThis.cancelAnimationFrame = () => void (waiting = []);
  setMedia({ touch: false, reduced: true });
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  Object.assign(globalThis, { requestAnimationFrame: request, cancelAnimationFrame: cancel });
  window.matchMedia = matchMedia;
});

function mount(initial: NockerlSessionPanelProps) {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const render = (props: NockerlSessionPanelProps): void => act(() => root!.render(<NockerlSessionPanel {...props} />));
  render(initial);
  return { host, render };
}

const press = (target: EventTarget, key: string): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  act(() => void target.dispatchEvent(event));
  return event;
};

const changeInput = (input: HTMLInputElement, value: string): void => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

test('is a section labelled with the session name, and without onTitleChange cannot be edited', () => {
  const { host } = mount({
    title: 'Primary',
    trailing: <span data-slot="trailing">Cloud</span>,
    choice: <div data-slot="choice">Harness</div>,
    children: <p>Page body</p>,
  });
  const section = host.querySelector('section')!;
  expect(section.getAttribute('aria-label')).toBe('Primary');
  expect(host.querySelectorAll('input').length).toBe(0);
  expect(host.querySelectorAll('button').length).toBe(0);
  expect(host.querySelector('[data-slot="trailing"]')?.textContent).toBe('Cloud');
  expect(host.querySelector('[data-slot="choice"]')?.textContent).toBe('Harness');
  expect(host.querySelector('.nk-spn__name')?.textContent).toBe('Primary');
});

test('isNew with mouse focuses the field and selects the proposal, reports every letter, and Enter presses Start', () => {
  const heard: string[] = [];
  let started = 0;
  function Harness() {
    const [name, setName] = React.useState('Greenhouse 5');
    return (
      <NockerlSessionPanel
        isNew
        title={name}
        onTitleChange={(next) => {
          heard.push(next);
          setName(next);
        }}
        onStart={() => {
          started += 1;
        }}
      >
        <p>Accounts</p>
      </NockerlSessionPanel>
    );
  }
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root!.render(<Harness />));

  const input = host.querySelector<HTMLInputElement>('input.nk-spn__input')!;
  expect(document.activeElement === input).toBe(true);
  expect([input.selectionStart, input.selectionEnd]).toEqual([0, 'Greenhouse 5'.length]);

  changeInput(input, 'Meadow');
  expect(heard).toEqual(['Meadow']);

  const startBtn = host.querySelector<HTMLButtonElement>('.nk-spn__start')!;
  expect(startBtn.getAttribute('aria-label')).toBe('Start Meadow');

  press(input, 'Enter');
  expect(started).toBe(1);
});

test('isNew with finger does not auto-focus, and the first tap selects all of the proposal', () => {
  setMedia({ touch: true });
  const { host } = mount({
    isNew: true,
    title: 'Proposal',
    onTitleChange: () => {},
  });
  const input = host.querySelector<HTMLInputElement>('input.nk-spn__input')!;
  expect(document.activeElement === input).toBe(false);

  act(() => input.focus());
  expect([input.selectionStart, input.selectionEnd]).toEqual([0, 'Proposal'.length]);
});

test('startDisabled turns off both the button and Enter in the name, and startLabel overrides the default label', () => {
  let started = 0;
  const { host, render } = mount({
    isNew: true,
    title: 'Meadow',
    onTitleChange: () => {},
    onStart: () => {
      started += 1;
    },
    startDisabled: true,
    startLabel: 'Begin both',
  });
  const btn = host.querySelector<HTMLButtonElement>('.nk-spn__start')!;
  expect([btn.disabled, btn.getAttribute('aria-label')]).toEqual([true, 'Begin both']);
  act(() => btn.click());
  press(host.querySelector('input')!, 'Enter');
  expect(started).toBe(0);

  render({
    isNew: true,
    title: 'Meadow',
    onTitleChange: () => {},
    onStart: () => {
      started += 1;
    },
    startDisabled: false,
  });
  expect([btn.disabled, btn.getAttribute('aria-label')]).toEqual([false, 'Start Meadow']);
  act(() => btn.click());
  expect(started).toBe(1);
});

test('existing session rename: pencil and name enter edit with all chosen; Enter and blur commit once; empty is ignored; Escape reverts and stops propagation', () => {
  const committed: string[] = [];
  let escapedOut = 0;
  const onDocKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') escapedOut += 1;
  };
  document.addEventListener('keydown', onDocKey);
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const render = (title: string): void =>
    act(() =>
      root!.render(
        <NockerlSessionPanel title={title} onTitleChange={(next) => committed.push(next)}>
          <p>Details</p>
        </NockerlSessionPanel>,
      ),
    );
  try {
    render('South Ridge');

    // Click pencil to edit
    const pencil = host.querySelector<HTMLButtonElement>('.nk-spn__pencil')!;
    expect(pencil.getAttribute('aria-label')).toBe('Rename');
    act(() => pencil.click());
    let input = host.querySelector<HTMLInputElement>('input.nk-spn__input')!;
    expect(document.activeElement === input).toBe(true);
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 'South Ridge'.length]);

    // Typing does NOT fire onTitleChange yet
    changeInput(input, 'North Ridge');
    expect(committed).toEqual([]);

    // Escape reverts and stops propagation so the panel stays open
    const esc = press(input, 'Escape');
    expect([esc.defaultPrevented, escapedOut, committed.length]).toEqual([true, 0, 0]);
    expect(host.querySelectorAll('input').length).toBe(0);
    expect(host.querySelector('.nk-spn__name')?.textContent).toBe('South Ridge');

    // Click name text to edit again, press Enter -> commits once
    act(() => host.querySelector<HTMLElement>('.nk-spn__name')!.click());
    input = host.querySelector<HTMLInputElement>('input.nk-spn__input')!;
    changeInput(input, '  North Ridge  ');
    press(input, 'Enter');
    expect(committed).toEqual(['North Ridge']);
    render('North Ridge');

    // Empty or whitespace-only name is never kept
    act(() => host.querySelector<HTMLButtonElement>('.nk-spn__pencil')!.click());
    input = host.querySelector<HTMLInputElement>('input.nk-spn__input')!;
    changeInput(input, '   ');
    act(() => input.blur());
    expect(committed).toEqual(['North Ridge']);
    expect(host.querySelector('.nk-spn__name')?.textContent).toBe('North Ridge');

    // Blur with a new name commits once
    act(() => host.querySelector<HTMLButtonElement>('.nk-spn__pencil')!.click());
    input = host.querySelector<HTMLInputElement>('input.nk-spn__input')!;
    changeInput(input, 'West Hut');
    act(() => input.blur());
    expect(committed).toEqual(['North Ridge', 'West Hut']);
  } finally {
    document.removeEventListener('keydown', onDocKey);
  }
});

test('switching page transitions without showing both pages at once, and settles cleanly', () => {
  setMedia({ reduced: false });
  const { host, render } = mount({
    title: 'Primary',
    page: 'main',
    children: <p data-p="main">Main page</p>,
  });
  expect(host.querySelectorAll('[data-page-state="leaving"]').length).toBe(0);

  render({
    title: 'Primary',
    page: 'confirm',
    children: <p data-p="confirm">Confirm page</p>,
  });

  // Immediately after switch: leaving is inert and visible, entering is hidden (never both visible)
  const checkNeverBoth = (): void => {
    const leaving = host.querySelector<HTMLElement>('[data-page-state="leaving"]');
    const entering = host.querySelector<HTMLElement>('[data-page-state="entering"]');
    if (!leaving || !entering) return;
    expect(leaving.hasAttribute('inert')).toBe(true);
    const oldOp = parseFloat(leaving.style.opacity || '0');
    const newOp = parseFloat(entering.style.opacity || '0');
    expect(oldOp > 0 && newOp > 0).toBe(false);
  };

  checkNeverBoth();
  for (let t = 0; t < 30; t++) {
    pass(16);
    checkNeverBoth();
  }
  pass(800);
  expect(host.querySelectorAll('[data-page-state="leaving"]').length).toBe(0);
  expect(host.querySelector('[data-p="confirm"]')?.textContent).toBe('Confirm page');
});

test('with reduced motion a page switch happens immediately with no leaving page', () => {
  setMedia({ reduced: true });
  const { host, render } = mount({
    title: 'Primary',
    page: 'main',
    children: <p data-p="main">Main</p>,
  });
  render({
    title: 'Primary',
    page: 'confirm',
    children: <p data-p="confirm">Confirm</p>,
  });
  expect(host.querySelectorAll('[data-page-state="leaving"]').length).toBe(0);
  expect(host.querySelector('[data-p="confirm"]')?.textContent).toBe('Confirm');
  expect(waiting.length).toBe(0);
});

test('7. each page visit gets fresh state (even A -> B -> A) and hands focus to the new page or its autoFocus element', () => {
  setMedia({ reduced: false });
  function Stateful({ label, auto }: { label: string; auto?: boolean | undefined }) {
    const [count, setCount] = React.useState(0);
    return (
      <div>
        <NockerlButton data-state-btn={label} autoFocus={auto} text={`${label}:${count}`} onClick={() => setCount((n) => n + 1)} />
      </div>
    );
  }
  const { host, render } = mount({
    title: 'Primary',
    page: 'a',
    children: <Stateful label="a" />,
  });

  // Interact with page A and focus it
  const btnA = host.querySelector<HTMLButtonElement>('[data-state-btn="a"]')!;
  act(() => btnA.focus());
  act(() => btnA.click());
  expect(btnA.textContent).toBe('a:1');

  // Switch A -> B (no autoFocus): focus moves to new page wrapper (not BODY), old page keeps its state while fading
  render({
    title: 'Primary',
    page: 'b',
    children: <Stateful label="b" />,
  });
  const leavingA = host.querySelector<HTMLButtonElement>('[data-page-state="leaving"] [data-state-btn="a"]')!;
  const enteringB = host.querySelector<HTMLButtonElement>('[data-page-state="entering"] [data-state-btn="b"]')!;
  expect([leavingA.textContent, enteringB.textContent]).toEqual(['a:1', 'b:0']);
  expect(document.activeElement?.getAttribute('data-page-state')).toBe('entering');

  // Switch B -> A mid-flight with autoFocus: new visit of A starts fresh and focuses its autoFocus button
  render({
    title: 'Primary',
    page: 'a',
    children: <Stateful label="a" auto />,
  });
  const freshA = host.querySelector<HTMLButtonElement>('[data-page-state="entering"] [data-state-btn="a"]')!;
  expect(freshA.textContent).toBe('a:0');
  expect(document.activeElement === freshA).toBe(true);
  pass(1000);
  expect(host.querySelectorAll('[data-page-state="leaving"]').length).toBe(0);
});

test('foot puts the start arrow at the end of the last line instead of the head, and without onStart shows only foot', () => {
  let started = 0;
  let added = 0;
  const footBtn = <NockerlButton data-foot-btn text="Another one" onClick={() => void (added += 1)} />;
  const { host, render } = mount({
    title: 'Fork',
    page: 'fork',
    onStart: () => void (started += 1),
    startLabel: 'Start all',
    foot: footBtn,
    children: (
      <>
        <NockerlButton data-row="1" text="Row 1" onClick={() => {}} />
        <NockerlButton data-row="2" text="Row 2" onClick={() => {}} />
      </>
    ),
  });

  // Head has no start button; foot sits as the last child of the page with foot then arrow.
  expect(host.querySelectorAll('.nk-spn__head .nk-spn__start').length).toBe(0);
  const pageEl = host.querySelector('.nk-spn__page')!;
  const footEl = host.querySelector('.nk-spn__foot')!;
  expect(pageEl.lastElementChild === footEl).toBe(true);
  expect(pageEl.classList.contains('nk-spn__page--foot')).toBe(true);
  expect(host.querySelector('.nk-spn__body')!.classList.contains('nk-spn__body--foot')).toBe(true);

  const row2 = host.querySelector<HTMLButtonElement>('[data-row="2"]')!;
  const addBtn = host.querySelector<HTMLButtonElement>('[data-foot-btn]')!;
  const startBtn = host.querySelector<HTMLButtonElement>('.nk-spn__foot .nk-spn__start')!;
  expect([startBtn.getAttribute('aria-label'), startBtn.disabled]).toEqual(['Start all', false]);
  // DOM / Tab order: rows -> foot -> start arrow.
  expect(Boolean(row2.compareDocumentPosition(addBtn) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  expect(Boolean(addBtn.compareDocumentPosition(startBtn) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);

  act(() => addBtn.click());
  act(() => startBtn.click());
  expect([added, started]).toEqual([1, 1]);

  // startDisabled still disables the start button in the foot.
  render({
    title: 'Fork',
    page: 'fork',
    onStart: () => void (started += 1),
    startDisabled: true,
    startLabel: 'Start all',
    foot: footBtn,
    children: <p>Rows</p>,
  });
  expect(startBtn.disabled).toBe(true);
  act(() => startBtn.click());
  expect(started).toBe(1);

  // Without onStart, the foot line has only the foot content.
  render({
    title: 'Fork',
    page: 'fork',
    foot: footBtn,
    children: <p>Rows</p>,
  });
  expect(host.querySelectorAll('.nk-spn__foot').length).toBe(1);
  expect(host.querySelectorAll('.nk-spn__start').length).toBe(0);
  expect(host.querySelector('[data-foot-btn]')?.textContent).toBe('Another one');
});

test('without foot, no foot classes or elements appear in the markup', () => {
  const html = renderToStaticMarkup(
    <NockerlSessionPanel title="Primary" onStart={() => {}} page="main">
      <p>Body</p>
    </NockerlSessionPanel>,
  ).replace(/<style[\s\S]*?<\/style>/g, '');
  expect(html).not.toContain('nk-spn__foot');
  expect(html).not.toContain('nk-spn__body--foot');
  expect(html).not.toContain('nk-spn__page--foot');

  const { host } = mount({ title: 'Primary', onStart: () => {}, page: 'main', children: <p>Body</p> });
  expect(host.querySelectorAll('.nk-spn__head .nk-spn__start').length).toBe(1);
  expect(host.querySelectorAll('.nk-spn__foot').length).toBe(0);
  expect(host.querySelector<HTMLElement>('.nk-spn__body')!.style.getPropertyValue('--nk-spn-foot-h')).toBe('');
});

test('foot belongs to its page and leaves and enters with it when page changes', () => {
  setMedia({ reduced: false });
  const { host, render } = mount({
    title: 'Fork',
    page: 'fork',
    onStart: () => {},
    foot: <NockerlButton data-foot="fork" text="Another one" onClick={() => {}} />,
    children: <p data-p="fork">Fork rows</p>,
  });

  render({
    title: 'Fork',
    page: 'confirm',
    children: <p data-p="confirm">Confirm page</p>,
  });

  const leaving = host.querySelector<HTMLElement>('[data-page-state="leaving"]')!;
  const entering = host.querySelector<HTMLElement>('[data-page-state="entering"]')!;
  expect(leaving.classList.contains('nk-spn__page--foot')).toBe(true);
  expect(leaving.querySelectorAll('.nk-spn__foot [data-foot="fork"]').length).toBe(1);
  expect(leaving.querySelectorAll('.nk-spn__foot .nk-spn__start').length).toBe(1);
  expect(entering.classList.contains('nk-spn__page--foot')).toBe(false);
  expect(entering.querySelectorAll('.nk-spn__foot').length).toBe(0);

  pass(800);
  expect(host.querySelectorAll('.nk-spn__foot').length).toBe(0);

  // Switching back brings the foot with the entering page.
  render({
    title: 'Fork',
    page: 'fork',
    onStart: () => {},
    foot: <NockerlButton data-foot="fork" text="Another one" onClick={() => {}} />,
    children: <p data-p="fork">Fork rows</p>,
  });
  const enteringFork = host.querySelector<HTMLElement>('[data-page-state="entering"]')!;
  expect(enteringFork.querySelectorAll('.nk-spn__foot [data-foot="fork"]').length).toBe(1);
  expect(enteringFork.querySelectorAll('.nk-spn__foot .nk-spn__start').length).toBe(1);
  pass(800);
  expect(host.querySelectorAll('.nk-spn__foot').length).toBe(1);
});

test('when foot comes or goes on the same page, a focused field and its remembered state stay intact', () => {
  function RememberedField() {
    const [remembered, setRemembered] = React.useState('typed-value');
    return <NockerlTextArea label="Idea" value={remembered} onChange={setRemembered} />;
  }
  const footBtn = <NockerlButton text="Another one" onClick={() => {}} />;
  const { host, render } = mount({
    title: 'Fork',
    page: 'fork',
    onStart: () => {},
    foot: footBtn,
    children: <RememberedField />,
  });

  const field = host.querySelector<HTMLTextAreaElement>('textarea')!;
  act(() => field.focus());
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
  act(() => {
    setter.call(field, 'still here');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(document.activeElement === field).toBe(true);
  expect(field.value).toBe('still here');

  // foot goes away while on the same page: same DOM node, focus and remembered value stay.
  render({
    title: 'Fork',
    page: 'fork',
    onStart: () => {},
    children: <RememberedField />,
  });
  expect(host.querySelector<HTMLTextAreaElement>('textarea') === field).toBe(true);
  expect(document.activeElement === field).toBe(true);
  expect(field.value).toBe('still here');

  // foot comes back while on the same page: still same DOM node, focus and remembered value stay.
  render({
    title: 'Fork',
    page: 'fork',
    onStart: () => {},
    foot: footBtn,
    children: <RememberedField />,
  });
  expect(host.querySelector<HTMLTextAreaElement>('textarea') === field).toBe(true);
  expect(document.activeElement === field).toBe(true);
  expect(field.value).toBe('still here');
});
