/**
 * triangles.tsx: the page of triangles.browser.ts. It puts every scene onto the triangles.
 */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlFacetedBackground, NockerlListItem, NockerlSurface, NockerlTable, NockerlTree } from '../packages/react/src/index';
import { SCENES } from './scenes';

const root = createRoot(document.getElementById('picture')!);
const frame = (): Promise<unknown> => new Promise((done) => requestAnimationFrame(done));

/** Only a style can ask whether something stands on the triangles. This one writes the answer where a test can read it. */
const asks = document.head.appendChild(document.createElement('style'));
asks.textContent = '* { --on-triangles: var(--nk-on-triangles) yes; }';
/** Most drawings let the mouse through. While something looks for what lies below a part, they don't. */
const reaches = document.head.appendChild(document.createElement('style'));
reaches.textContent = '* { pointer-events: auto !important; } svg * { pointer-events: visiblePainted !important; }';
reaches.disabled = true;
const isOnTriangles = (one: Element): boolean => getComputedStyle(one).getPropertyValue('--on-triangles').trim() === 'yes';

const paper = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
/** A color as four numbers, however a browser writes it down. */
function numbersOf(color: string): number[] {
  paper.clearRect(0, 0, 1, 1);
  paper.fillStyle = color;
  paper.fillRect(0, 0, 1, 1);
  return [...paper.getImageData(0, 0, 1, 1).data];
}

/** Whether nothing shines through: a color, or as the lowest of its grounds a gradient without a hole. */
function isSolid(one: Element): boolean {
  const { backgroundColor, backgroundImage } = getComputedStyle(one);
  if (numbersOf(backgroundColor)[3] === 255) return true;
  const lowest = backgroundImage.split(/, (?=[\w-]*gradient\()/).at(-1)!;
  const colors = lowest.match(/(?:rgba?|color)\([^)]+\)/g) ?? [];
  return colors.length > 0 && colors.every((color) => numbersOf(color)[3] === 255);
}

async function show(name: string, theme: 'light' | 'dark', isOn: boolean): Promise<void> {
  await fonts;
  document.documentElement.dataset['theme'] = theme;
  const what = name === 'rows' ? <Rows /> : SCENES.find((scene) => scene.name === name)!.show();
  flushSync(() =>
    root.render(
      <div key={`${name} ${theme} ${isOn}`} style={{ position: 'relative' }}>
        {isOn && <NockerlFacetedBackground bare reduced />}
        <div style={{ position: 'relative' }}>{what}</div>
      </div>,
    ),
  );
  await frame();
  await frame();
}

const isGround = (one: Element): boolean => !!one.closest('.nk-fb-surface');

/** The parts of a scene that are solid, but what lies on them still takes the triangles for its ground. */
async function forgetful(name: string): Promise<string[]> {
  await show(name, 'light', true);
  const parts = [...document.querySelectorAll('#picture [class*="nk-"]')].filter((one) => !isGround(one) && !(one instanceof SVGElement) && isSolid(one));
  return parts.filter((one) => [...one.children].some((child) => !(child instanceof SVGElement) && isOnTriangles(child))).map((one) => one.className);
}

/**
 * What takes the triangles for its ground, but something else lies in between. A shape in a drawing covers them, too, and it has nothing in it that it could
 * tell about that. So this one looks down through the middle of each button, field and label.
 */
async function mistaken(name: string): Promise<string[]> {
  await show(name, 'light', true);
  reaches.disabled = false;
  const found = [...document.querySelectorAll('#picture :is(.nk-well, .nk-badge--soft, .nk-btn)')].filter((part) => {
    if (!isOnTriangles(part)) return false;
    part.scrollIntoView({ block: 'center' });
    const { x, y, width, height } = part.getBoundingClientRect();
    const all = document.elementsFromPoint(x + width / 2, y + height / 2);
    // A small button stands there twice, because the finger gets more room than one sees.
    const below = all.slice(all.indexOf(part) + 1).filter((one) => !part.contains(one));
    const covers = below.find((one) => isGround(one) || (one instanceof SVGGeometryElement ? numbersOf(getComputedStyle(one).fill)[3] === 255 : isSolid(one)));
    return !!covers && !isGround(covers);
  });
  reaches.disabled = true;
  return found.map((part) => `${part.textContent} ${part.className}`);
}

/**
 * All words that somebody can read there, each with its color and with the boxes that it fills. Whatever is turned off counts for nothing, and neither does the
 * example in an empty field, which is quieter than every word on purpose.
 */
function words(): { says: string; color: number[]; boxes: { x: number; y: number; width: number; height: number }[] }[] {
  const all: ReturnType<typeof words> = [];
  const walker = document.createTreeWalker(document.getElementById('picture')!, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement!;
    if (!node.nodeValue?.trim() || parent.closest(':disabled, textarea, style') || !parent.checkVisibility({ visibilityProperty: true })) continue;
    range.selectNodeContents(node);
    all.push({ says: node.nodeValue, color: numbersOf(getComputedStyle(parent).color), boxes: [...range.getClientRects()].map(({ x, y, width, height }) => ({ x, y, width, height })) });
  }
  // Nobody can ask a field where its words are. In a field with one line they are in the middle, and as high as their letters.
  for (const field of document.querySelectorAll<HTMLInputElement>('#picture :is(input, textarea:not([aria-hidden])):not(:disabled, :placeholder-shown)')) {
    const { x, y, width, height } = field.getBoundingClientRect();
    const { color, fontSize } = getComputedStyle(field);
    const letters = parseFloat(fontSize);
    all.push({ says: field.value, color: numbersOf(color), boxes: [{ x, y: y + (height - letters) / 2, width, height: letters }] });
  }
  return all;
}

/** Takes the words away and brings them back. What is left is the ground that they stand on. */
const hides = document.head.appendChild(document.createElement('style'));
hides.textContent = '#picture *, #picture *::placeholder { color: transparent !important; } #picture svg:not(.nk-fb-surface *) { visibility: hidden; }';
hides.disabled = true;
const hideWords = (are: boolean): void => void (hides.disabled = !are);

const NAMES = ['First', 'Second', 'Third'];
const COLUMNS = [{ key: 'name', header: 'Name', render: (name: string) => name }];
const Rows = () => (
  <>
    <NockerlTable ariaLabel="Table" columns={COLUMNS} rows={NAMES} getRowId={(name) => name} />
    <NockerlSurface level={1} data-rows="list">{NAMES.map((name) => <NockerlListItem key={name} primary={name} onClick={() => {}} />)}</NockerlSurface>
    <NockerlSurface level={1} data-rows="tree"><NockerlTree ariaLabel="Tree" nodes={NAMES.map((name) => ({ id: name, name, kind: 'file' as const }))} expandedIds={new Set()} /></NockerlSurface>
  </>
);

Object.assign(globalThis, { names: SCENES.map(({ name }) => name), show, forgetful, mistaken, words, hideWords });
