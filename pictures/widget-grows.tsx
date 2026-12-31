/** widget-grows.tsx: the page for widget-grows.browser.ts: a page with widgets that grow, as the one of an app. */
import { fonts } from './look';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlWidget, NockerlWidgetGrid } from '../packages/react/src/index';
import { GROWING, picture, sign } from './growing';

export interface Grown {
  /** Another number is another page, from its beginning. */
  turn?: number | undefined;
  wide: number;
  high?: number;
  /** Which of them are there, in this order. Without it, that is all of them. */
  ids?: readonly string[] | undefined;
  /** Those that a filter lets through. */
  shown?: readonly string[] | undefined;
  /** Each row leads somewhere. */
  isLinked?: boolean | undefined;
  /** The app keeps who is large. Without it, the grid does that. */
  large?: readonly string[] | undefined;
  /** For these, what stands in a large one is not there yet. */
  waits?: readonly string[] | undefined;
  /** Another number for this one. */
  values?: Readonly<Record<string, string>> | undefined;
  /** How large the letters are, in percent. */
  letters?: number | undefined;
  isMirrored?: boolean | undefined;
  /** So much of the lower edge is taken by something that the app has there. */
  below?: number | undefined;
}
let put: (next: Grown) => void;
let given: Grown = { wide: 0 };
const calls: string[] = [];

function Page() {
  const [now, setNow] = useState(given);
  put = (next) => setNow((given = next));
  const { turn, wide, high = 700, ids = Object.keys(GROWING), shown, isLinked, large, waits, values, letters = 100, isMirrored, below = 0 } = now;
  return (
    <div id="page" dir={isMirrored ? 'rtl' : 'ltr'} style={{ width: wide, height: high, padding: '0 20px', overflowY: 'auto', scrollPaddingBottom: below, ['--type-body-medium-font-size' as string]: `${(14 * letters) / 100}px`, ['--type-body-medium-line-height' as string]: `${(20 * letters) / 100}px` }}>
      <h1 tabIndex={-1} style={{ height: 80, margin: 0 }}>Widgets</h1>
      <NockerlWidgetGrid
        key={turn}
        widgets={ids.map((id) => ({ id, name: GROWING[id]!.title, shape: GROWING[id]!.shape, grows: GROWING[id]!.grows }))}
        shown={shown}
        large={large}
        onLarge={(next) => (calls.push(`large ${next.join(' ')}`), large && put({ ...given, large: next }))}
        onOrder={(next) => (calls.push(`order ${next.join(' ')}`), put({ ...given, ids: next }))}
        onRemove={(id) => (calls.push(`remove ${id}`), put({ ...given, ids: ids.filter((one) => one !== id) }))}
      >
        {(id) => {
          const { shape: _, grows: __, largeBody, value, ...rest } = GROWING[id]!;
          return <NockerlWidget data-id={id} {...rest} value={values?.[id] ?? value} largeBody={waits?.includes(id) ? undefined : largeBody} sign={sign} picture={picture} hrefOf={isLinked ? (row) => row && `#${row}` : undefined} />;
        }}
      </NockerlWidgetGrid>
    </div>
  );
}
createRoot(document.getElementById('picture')!).render(<Page />);
Object.assign(globalThis, { fonts, calls: () => calls.splice(0), put: (next: Grown) => flushSync(() => put(next)), given: () => given });
