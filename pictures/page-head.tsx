/** page-head.tsx: the page for page-head.browser.ts. The head of a page beside the line of an app, or alone. It writes down which words somebody goes to, and what he searches for. */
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

export interface Shown extends Pick<NockerlPageHeadProps, 'back' | 'open' | 'search'> {
  /** Somebody can search on the page. */
  finds?: boolean;
  /** Without a button of the app at its end. */
  bare?: boolean;
  /** Without the line around it, and so wide. */
  alone?: number;
  /** More words than a phone has room for. */
  many?: boolean;
  title?: boolean;
  /** The name of what is open below `back`. */
  pageTitle?: string;
  mirrored?: boolean;
}

function Head({ open: first, many, title, pageTitle, back, finds, search: words, bare }: Shown) {
  const [open, setOpen] = useState(first);
  const [search, setSearch] = useState(words);
  Object.assign(globalThis, { opens: (id: string) => flushSync(() => setOpen(id)) });
  const opens = (id: string): void => {
    heard.push(id);
    setOpen(id);
  };
  const looksFor = (to: string | undefined): void => {
    heard.push(`search ${to}`);
    setSearch(to);
  };
  const pages = title ? WORDS.slice(1, 2) : many ? [...WORDS, ...MORE] : WORDS;
  return (
    <NockerlPageHead
      pages={pages} open={open} onOpen={opens} back={back} onBack={() => heard.push('back')} title={pageTitle} bodyId="its-page" search={search} onSearch={finds ? looksFor : undefined} searchLabel="Search in all machines"
      actions={bare ? undefined : <button id="plus" type="button" style={{ height: 44, width: finds ? 90 : undefined }}>+</button>}
    />
  );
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
/** What `look` says for each picture of the screen, until nothing moves any more. */
async function film<What>(look: () => What): Promise<What[]> {
  const all: What[] = [];
  for (let still = 0; still < 8; ) {
    await new Promise(requestAnimationFrame);
    const now = look();
    still = JSON.stringify(now) === JSON.stringify(all.at(-1)) ? still + 1 : 0;
    all.push(now);
  }
  return all;
}
Object.assign(globalThis, { show, heard: () => heard.splice(0), film, holdFonts, letFonts });

/** A `document.fonts.ready` that a test holds and lets go when it wants the font to have come. */
const fontsWere = document.fonts.ready;
let held: Promise<void> | null = null;
let release: (() => void) | null = null;
Object.defineProperty(document.fonts, 'ready', { configurable: true, get: () => held ?? fontsWere });
function holdFonts(): void {
  held = new Promise<void>((done) => {
    release = done;
  });
}
function letFonts(): void {
  release?.();
  release = null;
  held = null;
}
