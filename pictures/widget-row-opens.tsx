/** widget-row-opens.tsx: test harness page for widget-row-opens.browser.ts. */
import { fonts } from './look';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  NockerlPeakChart,
  NockerlWidget,
  NockerlWidgetGrid,
  NockerlWidgetRows,
  type NockerlWidgetRow,
  type NockerlWidgetShape,
} from '../packages/react/src/index';

const DAYS = [31, 44, 28, 62, 57, 12, 8, 39, 71, 66, 48, 83, 21, 52].map((value, i) => ({
  id: `d${i}`,
  label: i === 0 ? 'Dec 20' : i === 13 ? 'Now' : `Dec ${20 + i}`,
  value,
}));

export interface RowOpensCase {
  turn?: number;
  wide: number;
  withGraph?: boolean;
  shape?: NockerlWidgetShape;
  grows?: 'tall' | 'wide' | 'large';
  isLarge?: boolean;
  dir?: 'ltr' | 'rtl';
  fontScale?: number;
  longName?: boolean;
  fivePairs?: boolean;
  manyRows?: number;
  mixed?: boolean;
  defaultOpen?: string | null;
  requests?: string;
}

let finishRun: ((result: { ok: boolean; text: string }) => void) | undefined;
let runCalls = 0;

function makeRows({ longName, fivePairs, manyRows, mixed, requests = '12,300' }: RowOpensCase): NockerlWidgetRow[] {
  const onRun = () => {
    runCalls++;
    return new Promise<string>((resolve, reject) => {
      finishRun = ({ ok, text }) => {
        if (ok) resolve(text);
        else reject(new Error(text));
      };
    });
  };
  if (manyRows && manyRows > 0) {
    return Array.from({ length: manyRows }, (_, i) => ({
      id: `r${i}`,
      name: `site-${i + 1}.example`,
      says: `${(i + 1) * 1000} requests`,
      end: `${(i + 1) * 10} MB`,
      details:
        fivePairs && i === 0
          ? [
              { value: `${(i + 1) * 1000}`, label: 'requests' },
              { value: `${(i + 1) * 10} MB`, label: 'traffic' },
              { value: '82 %', label: 'from the cache' },
              { value: '$0.18', label: 'this month' },
              { value: 'site-1.example\nwww.site-1.example\ncdn.site-1.example\nimg.site-1.example', label: 'addresses' },
            ]
          : [
              { value: `${(i + 1) * 1000}`, label: 'requests' },
              { value: `${(i + 1) * 10} MB`, label: 'traffic' },
              { value: '82 %', label: 'from the cache' },
            ],
      action: { label: 'Empty the cache', onRun },
    }));
  }
  const shopDetails = fivePairs
    ? [
        { value: requests, label: 'requests' },
        { value: '640 MB', label: 'traffic' },
        { value: '71 %', label: 'from the cache' },
        { value: '$0.18', label: 'this month' },
        { value: 'shop.example\nwww.shop.example\ncdn.shop.example\nassets.shop.example\nimg.shop.example', label: 'addresses' },
      ]
    : [
        { value: requests, label: 'requests' },
        { value: '640 MB', label: 'traffic' },
        { value: '71 %', label: 'from the cache' },
      ];
  return [
    {
      id: 'garden',
      name: longName ? 'a-very-long-website-name-that-must-end-in-dots.garden.example' : 'garden.example',
      says: '41,000 requests',
      end: '1.2 GB',
      details: [
        { value: '41,000', label: 'requests' },
        { value: '1.2 GB', label: 'traffic' },
        { value: '88 %', label: 'from the cache' },
      ],
      action: { label: 'Empty the cache', onRun },
    },
    {
      id: 'shop',
      name: 'shop.example',
      says: `${requests} requests`,
      end: '640 MB',
      details: shopDetails,
      action: { label: 'Empty the cache', onRun },
    },
    {
      id: 'photos',
      name: 'photos.example',
      says: '8,100 requests',
      end: '18 GB',
      ...(mixed
        ? {}
        : {
            details: [
              { value: '8,100', label: 'requests' },
              { value: '18 GB', label: 'traffic' },
              { value: 'Off', label: 'cache' },
            ],
          }),
    },
    {
      id: 'pond',
      name: 'pond.example',
      says: '940 requests',
      end: '31 MB',
      details: [
        { value: '940', label: 'requests' },
        { value: '31 MB', label: 'traffic' },
        { value: '93 %', label: 'from the cache' },
      ],
      action: { label: 'Empty the cache', onRun },
    },
  ];
}

let put: (next: RowOpensCase) => void;
let given: RowOpensCase = { wide: 419, withGraph: true, isLarge: true };

function App() {
  const [state, setState] = useState(given);
  put = (next) => setState((given = next));
  const { turn = 0, wide, withGraph = true, shape = 'large', grows = 'large', isLarge = true, dir = 'ltr', fontScale = 1, defaultOpen = null } = state;
  const rows = makeRows(state);
  const scaleVars =
    fontScale === 1
      ? undefined
      : ({
          '--font-size-12': `${12 * fontScale}px`,
          '--font-size-14': `${14 * fontScale}px`,
          '--font-size-16': `${16 * fontScale}px`,
          '--font-line-height-16': `${16 * fontScale}px`,
          '--font-line-height-20': `${20 * fontScale}px`,
          '--type-body-medium-font-size': `${14 * fontScale}px`,
          '--type-body-medium-line-height': `${20 * fontScale}px`,
        } as Record<string, string>);
  return (
    <div id="host" dir={dir} style={{ width: wide, ...scaleVars }}>
      <NockerlWidgetGrid key={turn} widgets={[{ id: 'cdn', name: 'CDN', shape, grows }]} large={isLarge ? ['cdn'] : []} ariaLabel="Widgets">
        {() => (
          <NockerlWidget data-id="cdn" title="CDN" value="98 %" says="from the cache">
            {withGraph && <NockerlPeakChart height="fill" peaks={DAYS} ariaLabel="Requests of the last two weeks" />}
            <NockerlWidgetRows rows={rows} defaultOpen={defaultOpen} ariaLabel="Websites" />
          </NockerlWidget>
        )}
      </NockerlWidgetGrid>
    </div>
  );
}

createRoot(document.getElementById('picture')!).render(<App />);
Object.assign(globalThis, {
  fonts,
  put: (next: RowOpensCase) => flushSync(() => put(next)),
  given: () => given,
  finishRun: (ok: boolean, text: string) => finishRun?.({ ok, text }),
  runCalls: () => runCalls,
  resetCalls: () => {
    runCalls = 0;
  },
});
