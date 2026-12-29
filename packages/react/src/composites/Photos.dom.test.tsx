// The photos of a message: what each one is called, what an app hears, and what a screen reader and the keyboard get. Where they stand is in photoPlaces.test.ts, how
// close somebody goes in photoZoom.test.ts, and what only a browser knows in pictures/photos.browser.ts.
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { ANNOUNCEMENTS } from '../announce.js';
import { NockerlPhotos, NockerlPhotoViewer, type NockerlPhoto } from '../index.js';

const act = (React as unknown as { act: (run: () => void) => void }).act;
const { matchMedia } = window;
let root: Root | undefined;
// Everything is at its end at once.
beforeEach(() => void (window.matchMedia = (() => ({ matches: true })) as unknown as typeof matchMedia));
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  window.matchMedia = matchMedia;
});

const photo = (id: string, more: Partial<NockerlPhoto> = {}): NockerlPhoto => ({ id, alt: `Photo ${id}`, width: 400, height: 800, content: <svg />, ...more });
const THREE = ['a', 'b', 'c'].map((id) => photo(id));
function mount(node: React.ReactNode) {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const render = (next: React.ReactNode): void => act(() => root!.render(next));
  render(node);
  const button = (name: string): HTMLButtonElement => [...document.querySelectorAll('button')].find((one) => one.getAttribute('aria-label') === name)!;
  return { host, render, button, click: (name: string) => act(() => button(name).click()), names: () => [...host.querySelectorAll('.nk-photos__one')].map((one) => one.getAttribute('aria-label')) };
}
const large = (): string | null | undefined => document.querySelector('.nk-view')?.getAttribute('aria-label');
const press = (key: string): void => act(() => void document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
const said = (): string[] => [...document.getElementById(ANNOUNCEMENTS)!.children].map((one) => one.textContent!);

test('without a photo there is nothing, and one alone is only that', () => {
  const { host, names, render } = mount(<NockerlPhotos photos={[]} />);
  expect(host.innerHTML).toBe('');
  render(<NockerlPhotos photos={[photo('a')]} className="mine" />);
  expect([names(), host.querySelector('.nk-photos')!.className, host.querySelectorAll('[role=group], .nk-photos__more').length]).toEqual([['Photo a'], 'nk-photos nk-photos--alone mine', 0]);
});

test('each one says what it shows and which one it is, and the keyboard stops there once', () => {
  const { host, names } = mount(<NockerlPhotos photos={THREE} />);
  expect([names(), host.querySelector('[role=group]')!.getAttribute('aria-label')]).toEqual([['Photo a, 1 of 3', 'Photo b, 2 of 3', 'Photo c, 3 of 3'], '3 photos']);
  expect([...host.querySelectorAll('button')].filter((one) => one.tabIndex === 0).length).toBe(1);
});

test('one that is no longer stored says so, and opens nothing', () => {
  const { click, host, names, render } = mount(<NockerlPhotos photos={[photo('a', { isGone: true }), photo('b')]} />);
  expect([names(), host.querySelector('.nk-photos__one')!.textContent]).toEqual([['Photo a, no longer stored, 1 of 2', 'Photo b, 2 of 2'], 'No longer stored']);
  click('Photo a, no longer stored, 1 of 2');
  expect([large(), host.querySelector('.nk-photos__one')!.getAttribute('aria-disabled')]).toEqual([undefined, 'true']);
  render(<NockerlPhotos photos={[photo('a', { isGone: true })]} />);
  expect([names(), host.querySelector('button')!.disabled]).toEqual([['Photo a, no longer stored'], true]);
});

test('one that has failed says so, and a click tries it again and opens nothing', () => {
  const heard: string[] = [];
  const tell = { onOpen: (id: string) => void heard.push(`open ${id}`), onRetry: (id: string) => void heard.push(`again ${id}`) };
  const { click, host, names, render } = mount(<NockerlPhotos photos={[photo('a', { hasFailed: true }), photo('b')]} {...tell} />);
  expect([names(), host.querySelector('.nk-photos__one')!.textContent]).toEqual([['Photo a, not loaded, try again, 1 of 2', 'Photo b, 2 of 2'], 'Not loadedTry again']);
  click('Photo a, not loaded, try again, 1 of 2');
  expect([heard, large()]).toEqual([['again a'], undefined]);
  // The app has loaded it.
  render(<NockerlPhotos photos={[photo('a'), photo('b')]} {...tell} />);
  click('Photo a, 1 of 2');
  expect(heard).toEqual(['again a', 'open a']);
  render(<NockerlPhotos photos={[photo('a', { hasFailed: true })]} {...tell} />);
  click('Photo a, not loaded, try again');
  expect(heard.at(-1)).toBe('again a');
  // One that is no longer stored cannot come back.
  render(<NockerlPhotos photos={[photo('a', { hasFailed: true, isGone: true })]} {...tell} />);
  expect(names()).toEqual(['Photo a, no longer stored']);
});

test('from a server, all of them have their names, and none is seen at the wrong place', () => {
  const page = renderToStaticMarkup(<NockerlPhotos photos={THREE} />);
  expect([page.match(/data-photo=/g)?.length, page.includes('data-placed=""')]).toEqual([3, false]);
});

test('a click makes one as large as the window, and the arrows lead on', () => {
  const { button, click } = mount(<NockerlPhotos photos={THREE} />);
  click('Photo b, 2 of 3');
  expect([large(), said()]).toEqual(['Photo b', ['2 of 3: Photo b']]);
  press('ArrowRight');
  // After the last one there is none.
  press('ArrowRight');
  expect([large(), said().at(-1)]).toEqual(['Photo c', '3 of 3: Photo c']);
  expect(['The photo before', 'The next photo'].map((name) => button(name).disabled)).toEqual([false, true]);
  click('The photo before');
  expect(large()).toBe('Photo b');
  press('Escape');
  expect([large(), document.activeElement!.getAttribute('data-photo')]).toEqual([undefined, 'b']);
});

test('the ones that are gone or have failed are not among the large ones', () => {
  const { click } = mount(<NockerlPhotos photos={[photo('a'), photo('b', { isGone: true }), photo('c'), photo('d', { hasFailed: true })]} />);
  click('Photo a, 1 of 4');
  press('ArrowRight');
  expect([large(), document.querySelector('.nk-view__place')!.textContent]).toEqual(['Photo c', '2 of 2']);
});

test('an app that opens its own hears which one, and nothing else happens', () => {
  const opened: string[] = [];
  const { click, names, render } = mount(<NockerlPhotos photos={[photo('a', { isGone: true }), ...THREE.slice(1)]} onOpen={(id) => void opened.push(id)} />);
  // One that is gone is nothing to open there either.
  for (const name of ['Photo a, no longer stored, 1 of 3', 'Photo c, 3 of 3']) click(name);
  expect([opened, large()]).toEqual([['c'], undefined]);
  render(<NockerlPhotos photos={THREE.slice(0, 2)} onOpen={(id) => void opened.push(id)} />);
  expect(names()).toHaveLength(2);
});

test('a photo in another place: the app says which one is shown, and hears where somebody wants to go', () => {
  const heard: string[] = [];
  const viewer = (shown: string | undefined) => <NockerlPhotoViewer photos={THREE} shown={shown} onShow={(id) => void heard.push(id)} onDismiss={() => void heard.push('away')} />;
  const { click, render } = mount(viewer(undefined));
  expect(large()).toBeUndefined();
  render(viewer('a'));
  expect([large(), document.activeElement!.getAttribute('aria-label')]).toEqual(['Photo a', 'Close']);
  click('The next photo');
  press('ArrowLeft');
  click('Close');
  expect([heard, large()]).toEqual([['b', 'away'], 'Photo a']);
  render(viewer(undefined));
  expect(large()).toBeUndefined();
  // One that is not there any more shows nothing.
  render(viewer('z'));
  expect(large()).toBeUndefined();
});

test('its place is empty as long as it is large, and only that one', () => {
  const place = document.body.appendChild(document.createElement('button'));
  const viewer = (shown: string | undefined) => <NockerlPhotoViewer photos={THREE} shown={shown} onShow={() => {}} onDismiss={() => {}} placeOf={(id) => (id === 'a' ? place : null)} />;
  const { render } = mount(viewer('a'));
  expect(place.style.visibility).toBe('hidden');
  render(viewer('b'));
  expect(place.style.visibility).toBe('');
  render(viewer('a'));
  render(viewer(undefined));
  expect([place.style.visibility, document.activeElement === place]).toEqual(['', true]);
  // Taken away in the middle.
  render(viewer('a'));
  render(null);
  expect(place.style.visibility).toBe('');
});

describe('with motion', () => {
  const { requestAnimationFrame: request, cancelAnimationFrame: cancel } = window;
  const waiting = new Map<number, FrameRequestCallback>();
  let [last, now] = [0, 0];
  /** So many pictures of the screen. */
  const pass = (howMany: number): void => {
    for (let i = 0; i < howMany; i++) {
      const all = [...waiting.values()];
      waiting.clear();
      act(() => all.forEach((run) => run((now += 16))));
    }
  };
  beforeEach(() => {
    window.matchMedia = (() => ({ matches: false })) as unknown as typeof matchMedia;
    waiting.clear();
    globalThis.requestAnimationFrame = (run) => {
      waiting.set(++last, run);
      return last;
    };
    globalThis.cancelAnimationFrame = (id) => void waiting.delete(id);
  });
  afterEach(() => void Object.assign(globalThis, { requestAnimationFrame: request, cancelAnimationFrame: cancel }));
  const viewer = (shown: string | undefined, place?: HTMLElement) => <NockerlPhotoViewer photos={THREE} shown={shown} onShow={() => {}} onDismiss={() => {}} placeOf={() => place} />;
  const ground = (): string | undefined => document.querySelector<HTMLElement>('.nk-view__ground')?.style.opacity;

  test('nothing goes on when it is taken away in the middle', () => {
    const { render } = mount(viewer('a'));
    expect(waiting.size).toBe(1);
    render(null);
    expect(waiting.size).toBe(0);
  });

  // React starts every part twice there, and takes it away in between.
  test('in a strict app it opens and closes as in every other one', () => {
    const place = document.body.appendChild(document.createElement('button'));
    const { render } = mount(<React.StrictMode>{viewer('a', place)}</React.StrictMode>);
    pass(80);
    expect([ground(), place.style.visibility, waiting.size]).toEqual(['1', 'hidden', 0]);
    render(<React.StrictMode>{viewer(undefined, place)}</React.StrictMode>);
    pass(80);
    expect([ground(), place.style.visibility, document.activeElement === place]).toEqual([undefined, '', true]);
  });
});
