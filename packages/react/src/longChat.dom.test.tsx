// What a long chat may not do again and again: these tests count observers, measurements and searches, and never the time.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlChatInput } from './composites/ChatInput.js';
import { NOCKERL_MESSAGE_STYLES, NockerlMessage, type NockerlMessageStatus } from './composites/Message.js';
import { NOCKERL_NAV_LINE_STYLES, NockerlNavLine } from './composites/NavLine.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => void | Promise<void> }).act;
let root: Root | undefined;

const originalMO = globalThis.MutationObserver;

function mount(element: React.ReactElement) {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const render = (next: React.ReactElement): void => void act(() => root!.render(next));
  render(element);
  return { host, render };
}

afterEach(() => {
  void act(() => root?.unmount());
  document.body.replaceChildren();
  globalThis.MutationObserver = originalMO;
});

test('finished agent messages create zero MutationObservers and working messages disconnect when done', () => {
  let active = 0;
  let total = 0;
  const BaseMO = originalMO;
  class CountingMO extends BaseMO {
    private disconnected = false;
    constructor(cb: MutationCallback) {
      super(cb);
      active++;
      total++;
    }
    override disconnect(): void {
      if (!this.disconnected) {
        this.disconnected = true;
        active--;
      }
      super.disconnect();
    }
  }
  globalThis.MutationObserver = CountingMO;

  // 10 finished replies should attach zero MutationObservers.
  const { render } = mount(
    <>
      {Array.from({ length: 10 }, (_, i) => (
        <NockerlMessage key={i} from="agent">
          Reply {i}
        </NockerlMessage>
      ))}
    </>,
  );
  expect([total, active]).toEqual([0, 0]);

  // A working empty reply attaches one observer, and disconnects it once finished with content.
  const show = (status: NockerlMessageStatus | undefined, words: string) =>
    render(
      <NockerlMessage from="agent" status={status}>
        {words}
      </NockerlMessage>,
    );
  show('working', '');
  expect([total, active]).toEqual([1, 1]);
  show(undefined, 'Finished reply.');
  expect(active).toBe(0);
});

test('NockerlMessage applies layout/style containment without content-visibility', () => {
  expect(NOCKERL_MESSAGE_STYLES).toContain('contain: layout style;');
  expect(NOCKERL_MESSAGE_STYLES).not.toContain('content-visibility');
  expect(NOCKERL_NAV_LINE_STYLES).toContain('.nk-nl--top > .nk-nl__line');
  expect(NOCKERL_NAV_LINE_STYLES).toContain('.nk-nl--side.nk-nl--out:not(.nk-nl--above) > .nk-np');
});

test('NockerlNavLine does not re-query the DOM on unrelated parent re-renders', () => {
  const projects = [{ id: 'greenhouse', name: 'Greenhouse' }];
  const onOpen = () => {};
  const renderPage = () => <div>Chat</div>;

  function Host({ tick }: { tick: number }) {
    return (
      <div data-tick={tick}>
        <NockerlNavLine projects={projects} open="greenhouse" onOpen={onOpen} animateBackground={false}>
          {renderPage}
        </NockerlNavLine>
      </div>
    );
  }

  let queries = 0;
  const origQsa = Element.prototype.querySelectorAll;
  const { host, render } = mount(<Host tick={0} />);
  const box = host.querySelector<HTMLElement>('.nk-nl')!;
  Object.defineProperty(box, 'clientWidth', { configurable: true, get: () => 1200 });
  Object.defineProperty(box, 'clientHeight', { configurable: true, get: () => 800 });
  render(<Host tick={1} />);

  Element.prototype.querySelectorAll = function (selector: string) {
    queries++;
    return origQsa.call(this, selector);
  };
  try {
    queries = 0;
    for (let t = 2; t <= 6; t++) render(<Host tick={t} />);
    expect(queries).toBe(0);
  } finally {
    Element.prototype.querySelectorAll = origQsa;
  }
});

test('NockerlChatInput skips height=auto reflow while typing single-line characters', () => {
  const noop = () => {};
  const { host, render } = mount(<NockerlChatInput value="" onValueChange={noop} onSend={noop} onMic={noop} />);
  const field = host.querySelector<HTMLTextAreaElement>('textarea.nk-ci__field')!;
  let offsetReads = 0;
  let scrollH = 36;
  Object.defineProperty(field, 'clientWidth', { configurable: true, get: () => 300 });
  Object.defineProperty(field, 'clientHeight', { configurable: true, get: () => 36 });
  Object.defineProperty(field, 'offsetHeight', {
    configurable: true,
    get: () => {
      offsetReads++;
      return 36;
    },
  });
  Object.defineProperty(field, 'scrollHeight', { configurable: true, get: () => scrollH });
  field.getClientRects = () => ({ length: 1 } as DOMRectList);

  // Trigger initial sizing at width=300.
  render(<NockerlChatInput value="a" onValueChange={noop} onSend={noop} onMic={noop} />);
  offsetReads = 0;

  let value = 'a';
  for (const ch of 'bcdefghijk') {
    value += ch;
    render(<NockerlChatInput value={value} onValueChange={noop} onSend={noop} onMic={noop} />);
  }
  expect(offsetReads).toBe(0);

  // Wrapping to a second line must still measure and grow.
  scrollH = 56;
  render(<NockerlChatInput value={value + 'l'} onValueChange={noop} onSend={noop} onMic={noop} />);
  expect(offsetReads).toBe(1);
});
