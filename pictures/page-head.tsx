/** page-head.tsx: the page for page-head.browser.ts. The head of a page beside the line of an app, or alone. It writes down which words somebody goes to. */
import './page';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlNavLine, NockerlPageHead, type NockerlPageHeadProps } from '../packages/react/src/index';
import { fonts } from './look';
import { GROUPS, PLACES, PROJECTS } from './scenes-navline';
import { WORDS } from './scenes-page';

const place = document.getElementById('picture')!;
place.style.cssText = 'padding: 0; height: 100vh';
const root = createRoot(place);
const heard: string[] = [];
const MORE = ['Windows', 'Power', 'Water', 'Weather'].map((label) => ({ id: label.toLowerCase(), label }));

export interface Shown extends Pick<NockerlPageHeadProps, 'back' | 'open'> {
  /** Without the line around it, and so wide. */
  alone?: number;
  /** More words than a phone has room for. */
  many?: boolean;
  title?: boolean;
  mirrored?: boolean;
}

function Head({ open: first, many, title, back }: Shown) {
  const [open, setOpen] = useState(first);
  Object.assign(globalThis, { opens: (id: string) => flushSync(() => setOpen(id)) });
  const opens = (id: string): void => {
    heard.push(id);
    setOpen(id);
  };
  const pages = title ? WORDS.slice(1, 2) : many ? [...WORDS, ...MORE] : WORDS;
  return <NockerlPageHead pages={pages} open={open} onOpen={opens} back={back} onBack={() => heard.push('back')} bodyId="its-page" actions={<button id="plus" type="button" style={{ height: 44 }}>+</button>} />;
}

let key = 0;
async function show(what: Shown): Promise<void> {
  await fonts;
  key += 1;
  const head = <Head key={key} {...what} />;
  const page = (
    <div dir={what.mirrored ? 'rtl' : undefined} style={{ height: '100%' }}>
      {what.alone === undefined ? (
        <NockerlNavLine projects={PROJECTS} groups={GROUPS} places={PLACES} open="cluster" onOpen={() => undefined} animateBackground={false}>
          {() => head}
        </NockerlNavLine>
      ) : (
        <div style={{ width: what.alone }}>{head}</div>
      )}
    </div>
  );
  flushSync(() => root.render(page));
  for (let i = 0; i < 4; i++) await new Promise((drawn) => requestAnimationFrame(() => setTimeout(drawn)));
}
Object.assign(globalThis, { show, heard: () => heard.splice(0) });
