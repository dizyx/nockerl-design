// The rows of a card: what a screen reader hears, where the color of a state stands, what a click does, and how many of them have room.
import { afterEach, expect, test } from 'bun:test';
import { act, StrictMode } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { NockerlWidgetRows, type NockerlWidgetRow, type NockerlWidgetRowsProps } from './WidgetRows.js';
import type { NockerlWidgetShape } from '../widgetGrid.js';
import { IsLarge, RowOpens, WidgetShape } from '../widgetSize.js';

let root: Root | undefined;
const measured = HTMLElement.prototype.getBoundingClientRect;
const setPage = (url: string): void => (window as unknown as { happyDOM: { setURL: (next: string) => void } }).happyDOM.setURL(url);
afterEach(() => {
  void act(() => root?.unmount());
  document.body.replaceChildren();
  HTMLElement.prototype.getBoundingClientRect = measured;
  setPage('about:blank');
});
function mount(props: NockerlWidgetRowsProps): HTMLElement {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root!.render(<NockerlWidgetRows {...props} />));
  return host;
}
/** The list is so high, and every row in it, with the least room around it. */
const withRoom = (list: number, row: number, wide = 171): void => {
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    return { width: wide, height: this.tagName === 'UL' ? list : row } as DOMRect;
  };
};
const words = (host: Element, selector: string): string[] => [...host.querySelectorAll(selector)].map((one) => one.textContent!.replace(/\s+/g, ' ').trim());
const many = (count: number): NockerlWidgetRow[] => Array.from({ length: count }, (_, i) => ({ id: `${i}`, name: `Picture ${i + 1}` }));

test('it is a list with a name, and every row is one sentence', () => {
  const host = mount({
    ariaLabel: 'Services',
    rows: [
      { id: 'site', name: 'Website', state: 'done', end: '5 hours' },
      { id: 'mail', name: 'Mail', says: 'Two letters wait', state: 'waits' },
      { id: 'shop', sign: 'Sh', name: 'Shop', end: '4 min', state: 'failed' },
      { id: 'files', name: 'Files' },
    ],
  });
  expect(host.querySelector('ul')!.getAttribute('aria-label')).toBe('Services');
  expect(words(host, 'li')).toEqual(['Website, done, 5 hours', 'Mail, waits, Two letters wait', 'ShShop, failed, 4 min', 'Files']);
  expect(words(host, '.nk-wr__sign[aria-hidden="true"]')).toEqual(['', '', 'Sh']);
  expect([host.querySelectorAll('button, a').length, host.querySelectorAll('.nk-wr--wide').length]).toEqual([0, 1]);
});

test('a state has one sign or one color, and where it stands depends on what else is in the row', () => {
  /** What stands in the first place, what at the end, and what has the color of the state. */
  const seen = (row: Omit<NockerlWidgetRow, 'id' | 'name'>): (string | null)[] => {
    const one = mount({ rows: [{ id: 'a', name: 'A', ...row }] });
    const what = (place: string): string | null => {
      const it = one.querySelector(place);
      return it && (it.querySelector('.nk-state') ? 'state' : it.textContent!.replace(/[, ]/g, ''));
    };
    return [what('.nk-wr__sign'), what('.nk-wr__end'), [...one.querySelectorAll('[class*="--failed"]:not(.nk-state)')].map((it) => it.classList[0]!.slice(7)).join(' ')];
  };
  expect(seen({ state: 'failed' })).toEqual(['state', null, 'name']);
  expect(seen({ state: 'failed', end: '4min' })).toEqual(['state', '4min', 'name']);
  expect(seen({ sign: 'S', state: 'failed' })).toEqual(['S', 'state', '']);
  expect(seen({ sign: 'S', state: 'failed', end: '4min' })).toEqual(['S', '4min', 'sign end']);
  expect(seen({ sign: 'S', end: '4min' })).toEqual(['S', '4min', '']);
  expect(seen({ state: 'failed', end: '7GB', values: [1, 2] })).toEqual([null, 'state', 'name end']);
});

test('a whole row is a button or a link, and a click with a key belongs to the browser', () => {
  const opened: string[] = [];
  const host = mount({ onOpen: (id) => opened.push(id), rows: [{ id: 'a', name: 'First' }, { id: 'b', name: 'Second', href: '/second' }] });
  const [button, link] = [host.querySelector('button')!, host.querySelector('a')!];
  expect([button.type, words(host, 'li > button, li > a'), link.getAttribute('href')]).toEqual(['button', ['First', 'Second'], '/second']);
  const click = (one: HTMLElement, keys: MouseEventInit = {}): boolean => {
    let isOurs = false;
    act(() => void (isOurs = !one.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...keys }))));
    return isOurs;
  };
  expect([click(button), click(link), click(link, { ctrlKey: true }), opened]).toEqual([false, true, false, ['a', 'b']]);

  const alone = mount({ rows: [{ id: 'b', name: 'Second', href: '/second' }] });
  expect([click(alone.querySelector('a')!), opened.length]).toEqual([false, 2]);
});

test('small mountains take the place of the words, and a screen reader hears the name and what they show', () => {
  const host = mount({
    rows: [
      { id: 'a', sign: 'Sh', name: 'Shop', values: [4, 1200, 7] },
      { id: 'b', name: 'shop.example', end: '18 GB', values: [5, 5, 5] },
      { id: 'c', sign: 'We', name: 'Website', values: [3] },
      { id: 'd', sign: 'Ph', name: 'Photos', values: [] },
    ],
  });
  expect(words(host, 'li')).toEqual(['ShShop, between 4 and 1,200, 7 at the end', 'shop.example, 18 GB, always 5', 'WeWebsite, always 3', 'PhPhotos']);
  expect([words(host, '.nk-wr__name'), host.querySelectorAll('.nk-wr__below').length, host.querySelectorAll('.nk-pkc[aria-hidden="true"]').length]).toEqual([['shop.example'], 1, 4]);
});

test('as many as have room are there, and the last line says how many more there are', () => {
  const there = (host: HTMLElement): (number | string)[] => [host.querySelectorAll('li[data-row]:not([data-away])').length, words(host, '.nk-others').join()];
  withRoom(111, 26);
  expect(there(mount({ rows: many(4) }))).toEqual([4, '']);
  expect(there(mount({ rows: many(5) }))).toEqual([3, 'and 2 more']);
  expect(there(mount({ rows: many(3), more: 1194 }))).toEqual([3, 'and 1,194 more']);
  expect(there(mount({ rows: many(4), more: 10 }))).toEqual([3, 'and 11 more']);
  // Of two hundred, nobody waits for the ones that have no room.
  const host = mount({ rows: many(200) });
  expect([there(host), host.querySelectorAll('li[data-row]').length]).toEqual([[3, 'and 197 more'], 24]);
  // Without a height, all of them are there.
  withRoom(0, 26);
  expect(there(mount({ rows: many(9) }))).toEqual([9, '']);
});

test('a high page shows all of them, however many there are', () => {
  withRoom(9000, 26);
  const host = mount({ rows: many(200) });
  expect([host.querySelectorAll('li[data-row]:not([data-away])').length, words(host, '.nk-others')]).toEqual([200, []]);
});

test('fewer than five begin at the top of a high card, but mountains have all of its height', () => {
  const few = (props: NockerlWidgetRowsProps): boolean => mount(props).querySelector('ul')!.hasAttribute('data-few');
  withRoom(328, 26);
  expect([few({ rows: many(4) }), few({ rows: many(5) }), few({ rows: many(4), more: 3 }), few({ rows: many(4).map((one) => ({ ...one, values: [1, 2] })) })]).toEqual([true, false, false, false]);
  withRoom(111, 26);
  expect(few({ rows: many(2) })).toBe(false);
});

test('a row that leads to another website has a small sign behind its name, and opens a tab of its own', () => {
  setPage('https://home.example/overview');
  const host = mount({
    onOpen: () => undefined,
    rows: [
      { id: 'a', name: 'Garden', href: 'https://garden.example', external: true },
      { id: 'b', name: 'Pond', href: '/pond', external: true, end: '4 min' },
      { id: 'c', name: 'Weather', external: true },
      { id: 'd', name: 'Shop', href: 'https://shop.example', external: false },
    ],
  });
  // Without an address there is no other page, so `Weather` has nothing to say. Explicit `external: true` and `false` count as given.
  expect(words(host, 'li')).toEqual(['Garden(opens in a new tab)', 'Pond, 4 min(opens in a new tab)', 'Weather', 'Shop']);
  expect([...host.querySelectorAll('a')].map((one) => [one.getAttribute('target'), one.getAttribute('rel')])).toEqual([
    ['_blank', 'noopener noreferrer'],
    ['_blank', 'noopener noreferrer'],
    [null, null],
  ]);
  // The sign stands behind the name, and a screen reader does not read it, only what it means. It is a square with an
  // arrow that leaves it: the head, the shaft, and the square.
  const signs = [...host.querySelectorAll('.nk-wr__out')];
  expect([signs.length, signs.every((one) => one.getAttribute('aria-hidden') === 'true' && one.previousElementSibling!.classList.contains('nk-wr__name')), signs.every((one) => one.querySelectorAll('svg path').length === 3)]).toEqual([2, true, true]);
});

test('leaving external out decides from the address and its origin, and never breaks on other kinds', () => {
  setPage('https://home.example/overview');
  const host = mount({
    rows: [
      { id: 'https', name: 'Garden', href: 'https://garden.example/beds' },
      { id: 'http', name: 'Old', href: 'http://home.example/beds' },
      { id: 'proto', name: 'Pond', href: '//pond.example/water' },
      { id: 'same-full', name: 'Home', href: 'https://home.example/logs' },
      { id: 'same-proto', name: 'Same', href: '//home.example/logs' },
      { id: 'path', name: 'Path', href: '/logs' },
      { id: 'hash', name: 'Hash', href: '#top' },
      { id: 'mail', name: 'Mail', href: 'mailto:hi@home.example' },
      { id: 'broken', name: 'Broken', href: 'http://[not-an-address' },
      { id: 'slashes', name: 'Slashes', href: '//' },
    ],
  });
  expect(
    [...host.querySelectorAll('a')].map((one) => [
      one.querySelector('.nk-wr__name')!.textContent,
      one.querySelectorAll('.nk-wr__out').length,
      one.getAttribute('target'),
    ]),
  ).toEqual([
    ['Garden', 1, '_blank'],
    ['Old', 1, '_blank'],
    ['Pond', 1, '_blank'],
    ['Home', 0, null],
    ['Same', 0, null],
    ['Path', 0, null],
    ['Hash', 0, null],
    ['Mail', 0, null],
    ['Broken', 0, null],
    ['Slashes', 0, null],
  ]);
});

test('on a server rows wait for the browser origin, hydrate without a warning, and then add the sign', async () => {
  setPage('https://home.example/overview');
  const page = (
    <StrictMode>
      <NockerlWidgetRows
        rows={[
          { id: 'out', name: 'Garden', href: 'https://garden.example' },
          { id: 'in', name: 'Home', href: 'https://home.example/logs' },
          { id: 'said', name: 'Pond', href: '/pond', external: true },
        ]}
      />
    </StrictMode>
  );
  const html = renderToString(page);
  // Server does not know the page origin, so only explicit external has the sign in SSR HTML.
  const host = document.body.appendChild(document.createElement('div'));
  host.innerHTML = html;
  expect([...host.querySelectorAll('a')].map((one) => [one.querySelectorAll('.nk-wr__out').length, one.getAttribute('target')])).toEqual([
    [0, null],
    [0, null],
    [1, '_blank'],
  ]);
  const said: unknown[] = [];
  await act(() => {
    root = hydrateRoot(host, page, { onRecoverableError: (problem) => void said.push(problem) });
  });
  expect(said).toEqual([]);
  // After hydration, the browser knows its origin and corrects the cross-origin row.
  expect([...host.querySelectorAll('a')].map((one) => [one.querySelectorAll('.nk-wr__out').length, one.getAttribute('target')])).toEqual([
    [1, '_blank'],
    [0, null],
    [1, '_blank'],
  ]);
});

const CDN_ROWS: NockerlWidgetRow[] = [
  {
    id: 'garden',
    name: 'garden.example',
    says: '41,000 requests',
    end: '1.2 GB',
    href: '/cdn/garden',
    details: [
      { value: '41,000', label: 'requests' },
      { value: '1.2 GB', label: 'traffic' },
      { value: '88 %', label: 'from the cache' },
    ],
  },
  {
    id: 'shop',
    name: 'shop.example',
    says: '12,300 requests',
    end: '640 MB',
    href: 'https://shop.example',
    external: true,
    details: [
      { value: '12,300', label: 'requests' },
      { value: '640 MB', label: 'traffic' },
      { value: '71 %', label: 'from the cache' },
      { value: '$0.18', label: 'this month' },
      { value: 'shop.example\nwww.shop.example\ncdn.shop.example', label: 'addresses' },
    ],
    action: { label: 'Empty the cache', onRun: () => 'Emptied just now' },
  },
  { id: 'pond', name: 'pond.example', says: '940 requests', end: '31 MB', href: '/cdn/pond' },
];

function mountInCard(props: NockerlWidgetRowsProps, { isLarge = true, shape = 'large', onProgress }: { isLarge?: boolean | undefined; shape?: NockerlWidgetShape | undefined; onProgress?: ((at: number) => void) | undefined } = {}): HTMLElement {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() =>
    root!.render(
      <IsLarge value={isLarge}>
        <WidgetShape value={shape}>
          <RowOpens value={onProgress}>
            <NockerlWidgetRows {...props} />
          </RowOpens>
        </WidgetShape>
      </IsLarge>,
    ),
  );
  return host;
}

test('rows with details only open in a large card, and behave as today in every other size', () => {
  for (const [isLarge, shape] of [
    [false, 'square'],
    [false, 'tall'],
    [false, 'wide'],
    [true, 'tall'],
    [true, 'wide'],
  ] as const) {
    const opened: string[] = [];
    const host = mountInCard({ rows: CDN_ROWS, onOpen: (id) => opened.push(id), defaultOpen: 'shop' }, { isLarge, shape });
    expect([isLarge, shape, host.querySelectorAll('.nk-wr__chev').length, host.querySelectorAll('[aria-expanded]').length, host.querySelectorAll('.nk-wr__panel').length]).toEqual([isLarge, shape, 0, 0, 0]);
    // In smaller cards, links and external signs still work as today.
    expect(host.querySelectorAll('a').length).toBe(3);
    act(() => {
      host.querySelectorAll('a')[1]!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    });
    expect(opened).toEqual(['shop']);
  }
});

test('in a large card, expandable rows have an arrow, open one at a time, hide says and end, and lead nowhere else', () => {
  const opened: string[] = [];
  const host = mountInCard({ rows: CDN_ROWS, onOpen: (id) => opened.push(id) });
  // All three rows reserve the chevron slot so numbers stay aligned, but only the two expandable rows draw an arrow.
  expect([host.querySelectorAll('.nk-wr__chev').length, host.querySelectorAll('.nk-wr__chev svg').length]).toEqual([3, 2]);
  // Expandable rows are buttons with aria-expanded, not links and without external icons; the plain row is still a link.
  expect([host.querySelectorAll('li > button.nk-wr__row[aria-expanded="false"]').length, host.querySelectorAll('li > a.nk-wr__row').length, host.querySelectorAll('.nk-wr__out').length]).toEqual([2, 1, 0]);

  const buttons = () => [...host.querySelectorAll<HTMLButtonElement>('li > button.nk-wr__row')];
  act(() => buttons()[1]!.click());
  expect(opened).toEqual([]);
  expect([buttons()[0]!.getAttribute('aria-expanded'), buttons()[1]!.getAttribute('aria-expanded')]).toEqual(['false', 'true']);
  // Open row hides says and end, shows pairs as dl/dt/dd with long multi-line addresses on their own line below short pairs.
  const openLi = host.querySelector('li[data-open]')!;
  expect([openLi.querySelector('.nk-wr__says') === null, openLi.querySelector('.nk-wr__end') === null]).toEqual([true, true]);
  expect(words(openLi, 'dt')).toEqual(['requests', 'traffic', 'from the cache', 'this month', 'addresses']);
  expect(words(openLi, 'dd')).toEqual(['12,300', '640 MB', '71 %', '$0.18', 'shop.example www.shop.example cdn.shop.example']);
  expect([...openLi.querySelectorAll('.nk-wr__pair')].map((el) => el.classList.contains('nk-wr__pair--long'))).toEqual([false, false, false, false, true]);
  expect(openLi.querySelector('.nk-wr__act button.nk-btn--sm.nk-btn--secondary')!.textContent).toBe('Empty the cache');

  // Opening another row closes the first one.
  act(() => buttons()[0]!.click());
  expect([buttons()[0]!.getAttribute('aria-expanded'), buttons()[1]!.getAttribute('aria-expanded')]).toEqual(['true', 'false']);
  // Clicking the open row closes it and restores says and end.
  act(() => buttons()[0]!.click());
  expect(buttons()[0]!.getAttribute('aria-expanded')).toBe('false');
  expect(host.querySelectorAll('.nk-wr__panel').length).toBe(0);
  expect(words(host, 'li:first-child .nk-wr__says')).toEqual([', 41,000 requests']);
  expect(words(host, 'li:first-child .nk-wr__end')).toEqual([', 1.2 GB']);
});

test('the button runs at once, blocks double clicks, shows check or error, survives closing, and clears on new numbers', async () => {
  let resolveRun: ((value: string) => void) | undefined;
  let rejectRun: ((reason: Error) => void) | undefined;
  let calls = 0;
  const makeRows = (requests: string, mode: 'ok' | 'fail'): NockerlWidgetRow[] => [
    {
      id: 'shop',
      name: 'shop.example',
      says: `${requests} requests`,
      end: '640 MB',
      details: [
        { value: requests, label: 'requests' },
        { value: '640 MB', label: 'traffic' },
      ],
      action: {
        label: 'Empty the cache',
        onRun: () => {
          calls++;
          return new Promise<string>((resolve, reject) => {
            if (mode === 'ok') resolveRun = resolve;
            else rejectRun = reject;
          });
        },
      },
    },
  ];
  const host = mountInCard({ rows: makeRows('12,300', 'ok'), defaultOpen: 'shop' });
  const actionBtn = () => host.querySelector<HTMLButtonElement>('.nk-wr__act button')!;

  // Pressing runs at once; second click while running is ignored.
  act(() => actionBtn().click());
  act(() => actionBtn().click());
  expect([calls, actionBtn().disabled, actionBtn().getAttribute('aria-busy'), host.querySelectorAll('.nk-btn__spin').length]).toEqual([1, true, 'true', 1]);

  // Close the row while still running, resolve while closed, then reopen to see the outcome.
  const rowBtn = () => host.querySelector<HTMLButtonElement>('li > button.nk-wr__row')!;
  act(() => rowBtn().click());
  expect(host.querySelectorAll('.nk-wr__panel').length).toBe(0);
  await act(async () => {
    resolveRun!('Emptied just now');
    await Promise.resolve();
  });
  // Background live region announces completion while closed.
  expect(words(host, '.nk-wr__said[role="status"]')).toEqual(['shop.example: Emptied just now']);
  act(() => rowBtn().click());
  expect([words(host, '.nk-wr__status'), host.querySelectorAll('.nk-wr__status .nk-state--done').length, actionBtn().disabled]).toEqual([['Emptied just now'], 1, false]);

  // New numbers arriving clear the previous result while keeping the row open.
  act(() =>
    root!.render(
      <IsLarge value>
        <WidgetShape value="large">
          <NockerlWidgetRows rows={makeRows('12,450', 'fail')} defaultOpen="shop" />
        </WidgetShape>
      </IsLarge>,
    ),
  );
  expect([words(host, '.nk-wr__status'), words(host, 'dd')]).toEqual([[''], ['12,450', '640 MB']]);

  // Failed run shows red cross and app error text.
  act(() => actionBtn().click());
  await act(async () => {
    rejectRun!(new Error('Could not reach the CDN'));
    await Promise.resolve();
  });
  expect([
    words(host, '.nk-wr__status'),
    host.querySelectorAll('.nk-wr__status--failed .nk-state--failed').length,
    host.querySelector('.nk-wr__status')!.getAttribute('aria-live'),
  ]).toEqual([['Could not reach the CDN'], 1, 'polite']);

  // An error without a message falls back to plain words.
  act(() => actionBtn().click());
  await act(async () => {
    rejectRun!(new Error(''));
    await Promise.resolve();
  });
  expect(words(host, '.nk-wr__status')).toEqual(['That did not work.']);
});

test('a throwing or rejecting onRun under controlled state does not surface an unhandled rejection or overwrite state', async () => {
  const unhandled: unknown[] = [];
  const onUnhandled = (event: PromiseRejectionEvent) => unhandled.push(event.reason);
  window.addEventListener('unhandledrejection', onUnhandled);
  try {
    const controlledRows: NockerlWidgetRow[] = [
      {
        id: 'sync',
        name: 'sync.example',
        details: [{ value: '10', label: 'requests' }],
        action: {
          label: 'Sync fail',
          state: 'done',
          result: 'Controlled',
          onRun: () => {
            throw new Error('boom');
          },
        },
      },
      {
        id: 'async',
        name: 'async.example',
        details: [{ value: '20', label: 'requests' }],
        action: {
          label: 'Async fail',
          state: 'done',
          result: 'Still controlled',
          onRun: () => Promise.reject(new Error('async boom')),
        },
      },
    ];
    const host = mountInCard({ rows: controlledRows, defaultOpen: 'sync' });
    act(() => host.querySelector<HTMLButtonElement>('.nk-wr__act button')!.click());
    expect(words(host, '.nk-wr__status')).toEqual(['Controlled']);

    act(() => host.querySelectorAll<HTMLButtonElement>('li > button.nk-wr__row')[1]!.click());
    await act(async () => {
      host.querySelector<HTMLButtonElement>('.nk-wr__act button')!.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(words(host, '.nk-wr__status')).toEqual(['Still controlled']);
    expect(unhandled).toEqual([]);
  } finally {
    window.removeEventListener('unhandledrejection', onUnhandled);
  }
});
