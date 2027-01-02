/**
 * navshow.tsx: the line of an app, and everything that can change in it, one after the other. navshow.browser.ts looks whether the line notices each of them.
 */
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlIcon, NockerlNavLine, type NockerlNavGroup, type NockerlNavStop } from '../packages/react/src/index';
import { fonts } from './look';
import { GROUPS, PLACES, PROJECTS } from './scenes-navline';

const place = document.getElementById('picture')!;
place.style.cssText = 'padding: 0; height: 100vh';
const root = createRoot(place);

export interface StepState {
  projects?: NockerlNavStop[];
  places?: NockerlNavStop[];
  groups?: NockerlNavGroup[];
  open?: string;
  beside?: string;
  defaultOut?: boolean;
}

const iconLeaf = <NockerlIcon path="M12 3c4 4 6 8 6 12a6 6 0 1 1-12 0c0-4 2-8 6-12Z" />;
const nothing = (): void => {};

function App({ state }: { state: StepState }) {
  return (
    <NockerlNavLine
      projects={state.projects ?? PROJECTS}
      places={state.places ?? PLACES}
      groups={state.groups ?? GROUPS}
      open={state.open ?? 'greenhouse'}
      beside={state.beside}
      defaultOut={state.defaultOut}
      onOpen={nothing}
      onMove={nothing}
      onClose={nothing}
      animateBackground={false}
    >
      {(id) => <div style={{ padding: 20 }}>{id}</div>}
    </NockerlNavLine>
  );
}

let runId = 0;
async function mount(state: StepState): Promise<void> {
  await fonts;
  runId++;
  flushSync(() => root.render(<App key={runId} state={state} />));
}

function update(state: StepState): void {
  flushSync(() => root.render(<App key={runId} state={state} />));
}

/** Everything that navMovement.ts has written. */
function snapshot(): Record<string, unknown> {
  const line = document.querySelector<HTMLElement>('.nk-nl__line')!;
  const page = document.querySelector<HTMLElement>('.nk-np')!;
  const css = (el: Element | null | undefined): string => (el?.getAttribute('style') ?? '').split(/; ?/).filter(Boolean).sort().join('; ');
  return {
    lineVars: ['--nk-nl-names', '--nk-nl-ends', '--nk-nl-crosses'].map((v) => line.style.getPropertyValue(v)),
    parts: [...line.querySelectorAll<HTMLElement | SVGElement>('[data-part]')].map((el) => ({
      part: el.dataset['part'],
      d: el.getAttribute('d'),
      style: css(el),
    })),
    signs: [...line.querySelectorAll<HTMLElement>('[data-sign]')].map((el) => ({
      id: el.dataset['sign'],
      lit: el.hasAttribute('data-lit'),
      style: css(el),
      grows: css(el.querySelector('.nk-ns')),
      ring: css(el.querySelector('.nk-ns__around')),
    })),
    rows: [...line.querySelectorAll<HTMLElement>('[data-row]')].map((el) => ({
      id: el.dataset['row'],
      lit: el.hasAttribute('data-lit'),
      large: el.hasAttribute('data-large'),
      style: css(el),
      name: css(el.querySelector('b')),
      group: css(el.querySelector('small')),
    })),
    page: {
      start: page.style.insetInlineStart,
      end: page.style.insetInlineEnd,
      gone: page.style.getPropertyValue('--nk-nl-gone'),
      seconds: [...page.children]
        .filter((el): el is HTMLElement => el instanceof HTMLElement && el.hasAttribute('data-second'))
        .map((el) => ({ second: el.dataset['second'], width: el.style.width })),
    },
  };
}

Object.assign(globalThis, { mount, update, snapshot, presets: { PROJECTS, PLACES, GROUPS, iconLeaf } });
