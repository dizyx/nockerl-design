/**
 * navline.tsx: a page with the frame of an app. navline.browser.ts says who stands on its line, and asks what somebody did there.
 */
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlNavLine, type NockerlNavLineProps, type NockerlNavStop } from '../packages/react/src/index';
import { fonts } from './look';
import { GROUPS, PLACES, PROJECTS } from './scenes-navline';

const place = document.getElementById('picture')!;
place.style.cssText = 'padding: 0; height: 100vh';
const root = createRoot(place);
let heard: string[] = [];

/** What a test can change: who stands on the line, what is different about some of them, whether they are links, and whether the app does not listen. */
export interface Shown extends Pick<NockerlNavLineProps, 'defaultOut'> {
  open?: string;
  only?: string[];
  others?: Record<string, Partial<NockerlNavStop>>;
  links?: boolean;
  deaf?: boolean;
}

function App({ open: first = 'greenhouse', only, others = {}, links = false, deaf = false, ...props }: Shown) {
  const [open, setOpen] = useState(first);
  const linked = ({ id }: NockerlNavStop) => ({ ...others[id], ...(links && { href: `#${id}` }) });
  const opens = (id: string): void => {
    heard.push(`opens ${id}`);
    if (!deaf) setOpen(id);
  };
  return (
    <NockerlNavLine
      projects={PROJECTS.filter(({ id }) => !only || only.includes(id)).map((one) => ({ ...one, ...linked(one) }))}
      places={PLACES.map((one) => ({ ...one, ...linked(one) }))}
      groups={GROUPS}
      open={open}
      onOpen={opens}
      onOutChange={(isOut) => void heard.push(isOut ? 'out' : 'in')}
      animateBackground={false}
      {...props}
    >
      {(id) => (
        <button type="button" style={{ height: '100%' }} onClick={() => void heard.push(`clicks on ${id}`)}>
          Page of {id}
        </button>
      )}
    </NockerlNavLine>
  );
}

let app = 0;
/** `isNew` starts from the beginning. Otherwise only what stands on the line changes, as in an app. */
async function show(what: Shown, isNew: boolean): Promise<void> {
  await fonts;
  if (isNew) app += 1;
  flushSync(() => root.render(<App key={app} {...what} />));
}
Object.assign(globalThis, { show, heard: () => heard.splice(0) });
