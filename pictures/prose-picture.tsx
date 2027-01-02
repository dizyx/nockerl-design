/**
 * prose-picture.tsx: a page with pictures in a reply. prose-picture.browser.ts measures and opens them.
 */
import { fonts } from './look';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  NockerlMessage,
  NockerlProse,
  NockerlProsePicture,
  NockerlProseTable,
  type NockerlProseDensity,
} from '../packages/react/src/index';

const picture = document.getElementById('picture')!;
picture.className = 'chat';
const root = createRoot(picture);

/** Draws a simple SVG picture of the given size so naturalWidth and naturalHeight are exact. */
export const drawn = (width: number, height: number, accent = '#0cc0df'): string =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="#1b1f27"/><rect x="${width * 0.1}" y="${height * 0.08}" width="${width * 0.8}" height="${height * 0.84}" rx="12" fill="${accent}" opacity=".35"/></svg>`)}`;

const PHONE = drawn(1163, 2546);
const SMALL = drawn(300, 200, '#34d399');
const WIDE = drawn(1600, 900, '#fb923c');
const LOGO = drawn(600, 400, '#818cf8');
const BADGE = drawn(72, 20, '#30a46c');
const SIGN32 = drawn(32, 32, '#818cf8');

async function settle(): Promise<void> {
  for (let i = 0; i < 4; i++) await new Promise((next) => requestAnimationFrame(() => setTimeout(next)));
}

async function render(node: ReactNode): Promise<void> {
  await fonts;
  flushSync(() => root.render(node));
  await settle();
}

const showOne = (kind: 'phone' | 'small' | 'wide' | 'plain', density: NockerlProseDensity = 'compact') => {
  const src = { phone: PHONE, small: SMALL, wide: WIDE, plain: PHONE }[kind];
  const alt = { phone: 'Garden screen', small: 'Small card', wide: 'Wide diagram', plain: 'Plain garden' }[kind];
  return render(
    <NockerlMessage from="agent">
      <NockerlProse density={density}>
        <p>Here it is.</p>
        <p>{kind === 'plain' ? <img src={src} alt={alt} /> : <NockerlProsePicture src={src} alt={alt} />}</p>
        <p>The water for tomorrow is planned already.</p>
      </NockerlProse>
    </NockerlMessage>,
  );
};

const showSized = (
  kind: 'logo' | 'phone',
  density: NockerlProseDensity,
  plain: boolean,
  width?: number,
  height?: number,
) => {
  const src = kind === 'logo' ? LOGO : PHONE;
  const attrs = { ...(width !== undefined && { width }), ...(height !== undefined && { height }) };
  return render(
    <NockerlMessage from="agent">
      <NockerlProse density={density}>
        <p>Before</p>
        <p>{plain ? <img src={src} alt="Sized" {...attrs} /> : <NockerlProsePicture src={src} alt="Sized" {...attrs} />}</p>
        <p>After</p>
      </NockerlProse>
    </NockerlMessage>,
  );
};

const showStreaming = (src: string, inline: boolean) =>
  render(
    <NockerlMessage from="agent">
      <NockerlProse density="compact">
        {inline ? (
          <p>
            Words <NockerlProsePicture src={src} alt="Slow picture" /> around it.
          </p>
        ) : (
          <p>
            Here it is.
            <br />
            <NockerlProsePicture src={src} alt="Slow picture" />
            <br />
            The water for tomorrow is planned already.
          </p>
        )}
      </NockerlProse>
    </NockerlMessage>,
  );

const showOneParagraph = (withBreaks: boolean, density: NockerlProseDensity = 'compact') =>
  render(
    <NockerlMessage from="agent">
      <NockerlProse density={density}>
        <p>
          <span data-before="">Here it is.</span>
          {withBreaks ? <br /> : '\n'}
          <NockerlProsePicture src={PHONE} alt="Garden screen" />
          {withBreaks ? <br /> : '\n'}
          <span data-after="">The water for tomorrow is planned already.</span>
        </p>
      </NockerlProse>
    </NockerlMessage>,
  );

const showBadge = () =>
  render(
    <NockerlMessage from="agent">
      <NockerlProse density="compact">
        <p>
          Build <NockerlProsePicture src={BADGE} alt="passing" /> and sign <NockerlProsePicture src={SIGN32} alt="icon" /> stay inline.
        </p>
      </NockerlProse>
    </NockerlMessage>,
  );

const showLinkAndBroken = (brokenSrc: string) =>
  render(
    <NockerlMessage from="agent">
      <NockerlProse density="compact">
        <p>
          <a href="#linked" id="pic-link">
            <NockerlProsePicture src={SMALL} alt="Linked picture" />
          </a>
        </p>
        <p>
          <NockerlProsePicture src={brokenSrc} alt="Missing picture" />
        </p>
      </NockerlProse>
    </NockerlMessage>,
  );

const showTwo = (brokenSrc: string) =>
  render(
    <NockerlMessage from="agent">
      <NockerlProse density="compact">
        <p>
          First <NockerlProsePicture src={BADGE} alt="badge" /> in line:
        </p>
        <p>
          <NockerlProsePicture src={PHONE} alt="First phone" />
        </p>
        <p>
          <a href="#skip">
            <NockerlProsePicture src={SMALL} alt="Linked skipped" />
          </a>
        </p>
        <p>
          <NockerlProsePicture src={brokenSrc} alt="Broken skipped" />
        </p>
        <p>
          <NockerlProsePicture src={WIDE} alt="Second wide" />
        </p>
      </NockerlProse>
    </NockerlMessage>,
  );

const showTableCell = () =>
  render(
    <NockerlMessage from="agent">
      <NockerlProse density="compact">
        <NockerlProseTable>
          <tbody>
            <tr>
              <td>
                <NockerlProsePicture src={SMALL} alt="In cell" />
              </td>
              <td>Notes about it</td>
            </tr>
          </tbody>
        </NockerlProseTable>
      </NockerlProse>
    </NockerlMessage>,
  );

Object.assign(globalThis, { showOne, showSized, showStreaming, showOneParagraph, showBadge, showLinkAndBroken, showTwo, showTableCell });
