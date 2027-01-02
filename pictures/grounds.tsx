/**
 * grounds.tsx: browser harness for grounds.browser.ts.
 * Exercises the shared WebGL 2 OffscreenCanvas painter against fill(), 20 simultaneous grounds,
 * WebGL context loss and recovery, and a real message wave from NockerlChatInput.
 */
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { drawGroundOnChip, sharedGroundGl } from '../packages/react/src/ground/chip';
import { fill } from '../packages/react/src/ground/fill';
import { GROUNDS, NOCKERL_GROUNDS, STILL, type NockerlGround } from '../packages/react/src/ground/grounds';
import { Shapes, type View } from '../packages/react/src/ground/shapes';
import { NockerlChatInput, NockerlFacetedBackground } from '../packages/react/src/index';
import './look';

const root = createRoot(document.getElementById('picture')!);

function readPixels(canvas: HTMLCanvasElement): Uint8ClampedArray {
  const probe = document.createElement('canvas');
  probe.width = canvas.width;
  probe.height = canvas.height;
  const ctx = probe.getContext('2d')!;
  ctx.drawImage(canvas, 0, 0);
  return ctx.getImageData(0, 0, probe.width, probe.height).data;
}

function diffStats(a: Uint8ClampedArray, b: Uint8ClampedArray): { over2: number; pct: number; exactPct: number; maxDiff: number } {
  const pixels = a.length / 4;
  let over2 = 0;
  let exact = 0;
  let maxDiff = 0;
  for (let i = 0; i < a.length; i += 4) {
    const d = Math.max(Math.abs(a[i]! - b[i]!), Math.abs(a[i + 1]! - b[i + 1]!), Math.abs(a[i + 2]! - b[i + 2]!));
    if (d === 0) exact++;
    if (d > 2) over2++;
    if (d > maxDiff) maxDiff = d;
  }
  return { over2, pct: (over2 / pixels) * 100, exactPct: (exact / pixels) * 100, maxDiff };
}

function compareChipVsFill(
  name: NockerlGround,
  view: View,
  base: number[],
): { pw: number; ph: number; over2: number; pct: number; exactPct: number; maxDiff: number; hasVariance: boolean } {
  const pw = Math.round(view.w * view.dpr);
  const ph = Math.round(view.h * view.dpr);
  const canvas = document.createElement('canvas');
  const ok = drawGroundOnChip(canvas, GROUNDS[name], pw, ph, view.dpr, view.time, view.waves, base);
  if (!ok) throw new Error(`drawGroundOnChip returned false for ${name}`);
  const chip = readPixels(canvas);
  const shapes = new Shapes();
  shapes.begin(view.dpr);
  GROUNDS[name](shapes, view);
  const ref = fill(shapes, view.w, view.h, view.dpr, base);

  let minG = 255;
  let maxG = 0;
  for (let i = 1; i < chip.length; i += 4) {
    const g = chip[i]!;
    if (g < minG) minG = g;
    if (g > maxG) maxG = g;
  }
  return { pw, ph, ...diffStats(chip, ref), hasVariance: maxG - minG >= 4 };
}

function mountTwenty(): { count: number; lostCount: number; nonBlank: number } {
  let lostCount = 0;
  const gl = sharedGroundGl();
  const onLost = (): void => {
    lostCount++;
  };
  gl?.canvas.addEventListener('webglcontextlost', onLost);
  try {
    flushSync(() =>
      root.render(
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 200px)', gap: 8 }}>
          {Array.from({ length: 20 }, (_, i) => (
            <div key={i} style={{ width: 200, height: 140, position: 'relative' }}>
              <NockerlFacetedBackground bare reduced ground={NOCKERL_GROUNDS[i % NOCKERL_GROUNDS.length]} />
            </div>
          ))}
        </div>,
      ),
    );
    const canvases = [...document.querySelectorAll<HTMLCanvasElement>('.nk-fb-canvas')];
    let nonBlank = 0;
    for (const c of canvases) {
      if (c.width < 180 || c.height < 120) continue;
      const px = readPixels(c);
      let min = 255;
      let max = 0;
      for (let i = 1; i < px.length; i += 4) {
        if (px[i]! < min) min = px[i]!;
        if (px[i]! > max) max = px[i]!;
      }
      if (max - min >= 3) nonBlank++;
    }
    return { count: canvases.length, lostCount, nonBlank };
  } finally {
    gl?.canvas.removeEventListener('webglcontextlost', onLost);
  }
}

async function testContextLoss(): Promise<{
  beforeMatchesPlates: boolean;
  transfersWhileLost: number;
  afterRestoreChanged: boolean;
  restoreDiffPct: number;
}> {
  flushSync(() =>
    root.render(
      <div style={{ width: 400, height: 300, position: 'relative' }}>
        <NockerlFacetedBackground bare reduced ground="plates" />
      </div>,
    ),
  );
  const canvas = document.querySelector<HTMLCanvasElement>('.nk-fb-canvas')!;
  const before = readPixels(canvas);
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const rawBase = getComputedStyle(canvas).getPropertyValue('--color-surface-facet-base').trim().slice(1);
  const base = [0, 2, 4].map((i) => parseInt(rawBase.slice(i, i + 2), 16) / 255);
  const platesShapes = new Shapes();
  platesShapes.begin(dpr);
  GROUNDS.plates(platesShapes, { w: canvas.width / dpr, h: canvas.height / dpr, dpr, time: STILL, waves: [] });
  const beforeMatchesPlates = diffStats(before, fill(platesShapes, canvas.width / dpr, canvas.height / dpr, dpr, base)).pct < 0.3;

  const gl = sharedGroundGl();
  if (!gl) throw new Error('no shared WebGL 2 context');
  const ext = gl.getExtension('WEBGL_lose_context');
  if (!ext) throw new Error('WEBGL_lose_context unavailable');

  const lostDone = new Promise<void>((resolve) => gl.canvas.addEventListener('webglcontextlost', () => resolve(), { once: true }));
  ext.loseContext();
  await lostDone;
  // Let Chromium finish dispatching webglcontextlost and observe preventDefault() before restoring.
  await new Promise((r) => setTimeout(r, 50));

  // Switching ground while context is lost must not touch the target canvas.
  let transfersWhileLost = 0;
  const origTransfer = ImageBitmapRenderingContext.prototype.transferFromImageBitmap;
  ImageBitmapRenderingContext.prototype.transferFromImageBitmap = function (bitmap) {
    transfersWhileLost++;
    return origTransfer.call(this, bitmap);
  };
  try {
    flushSync(() =>
      root.render(
        <div style={{ width: 400, height: 300, position: 'relative' }}>
          <NockerlFacetedBackground bare reduced ground="lines" />
        </div>,
      ),
    );
  } finally {
    ImageBitmapRenderingContext.prototype.transferFromImageBitmap = origTransfer;
  }

  const restoredDone = new Promise<void>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('webglcontextrestored did not fire')), 2000);
    gl.canvas.addEventListener(
      'webglcontextrestored',
      () => {
        clearTimeout(t);
        resolve();
      },
      { once: true },
    );
  });
  ext.restoreContext();
  await restoredDone;
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 40)));

  const after = readPixels(canvas);
  const afterRestoreChanged = diffStats(before, after).pct > 5;

  // Verify the restored canvas actually drew `lines`.
  const shapes = new Shapes();
  shapes.begin(dpr);
  GROUNDS.lines(shapes, { w: canvas.width / dpr, h: canvas.height / dpr, dpr, time: STILL, waves: [] });
  const ref = fill(shapes, canvas.width / dpr, canvas.height / dpr, dpr, base);
  const restoreDiffPct = diffStats(after, ref).pct;

  return { beforeMatchesPlates, transfersWhileLost, afterRestoreChanged, restoreDiffPct };
}

function WaveScene() {
  const [words, setWords] = useState('Send a wave');
  return (
    <div style={{ position: 'relative', width: 900, height: 600 }}>
      <NockerlFacetedBackground bare ground="plates" />
      <div style={{ position: 'absolute', left: 300, top: 480, width: 480 }}>
        <NockerlChatInput value={words} onValueChange={setWords} onSend={() => setWords('')} onMic={() => {}} />
      </div>
    </div>
  );
}

async function testMessageWave(): Promise<{ ringMean: number; farMean: number; ringPctOver3: number; farPctOver3: number }> {
  flushSync(() => root.render(<WaveScene />));
  await new Promise((r) => setTimeout(r, 120));
  const canvas = document.querySelector<HTMLCanvasElement>('.nk-fb-canvas')!;
  const pill = document.querySelector<HTMLElement>('.nk-ci')!;
  const cRect = canvas.getBoundingClientRect();
  const pRect = pill.getBoundingClientRect();
  const dpr = canvas.width / cRect.width;
  const ox = (pRect.left + pRect.width * 0.8 - cRect.left) * dpr;
  const oy = (pRect.top - cRect.top) * dpr;

  const before = readPixels(canvas);
  document.querySelector<HTMLButtonElement>('.nk-ci__action')!.click();
  await new Promise((r) => setTimeout(r, 420));
  const after = readPixels(canvas);

  const w = canvas.width;
  const h = canvas.height;
  // Expected wave radius after ~420 ms is ~320 CSS px.
  const rInner = 170 * dpr;
  const rOuter = 440 * dpr;
  const rFar = 580 * dpr;
  let ringSum = 0;
  let ringN = 0;
  let ringOver3 = 0;
  let farSum = 0;
  let farN = 0;
  let farOver3 = 0;
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const i = (y * w + x) * 4;
      const d = Math.max(
        Math.abs(after[i]! - before[i]!),
        Math.abs(after[i + 1]! - before[i + 1]!),
        Math.abs(after[i + 2]! - before[i + 2]!),
      );
      const dist = Math.hypot(x - ox, y - oy);
      if (dist >= rInner && dist <= rOuter) {
        ringSum += d;
        ringN++;
        if (d > 3) ringOver3++;
      } else if (dist >= rFar) {
        farSum += d;
        farN++;
        if (d > 3) farOver3++;
      }
    }
  }
  return {
    ringMean: ringSum / Math.max(1, ringN),
    farMean: farSum / Math.max(1, farN),
    ringPctOver3: (ringOver3 / Math.max(1, ringN)) * 100,
    farPctOver3: (farOver3 / Math.max(1, farN)) * 100,
  };
}

function mountOne(width: number, height: number, scale = 1): Promise<{ cssW: number; cssH: number; pw: number; ph: number; dpr: number }> {
  flushSync(() =>
    root.render(
      <div style={{ width, height, position: 'relative', transform: scale === 1 ? undefined : `scale(${scale})` }}>
        <NockerlFacetedBackground bare reduced ground="plates" />
      </div>,
    ),
  );
  return new Promise((resolve) =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const canvas = document.querySelector<HTMLCanvasElement>('.nk-fb-canvas')!;
        const rect = canvas.getBoundingClientRect();
        resolve({ cssW: rect.width, cssH: rect.height, pw: canvas.width, ph: canvas.height, dpr: window.devicePixelRatio });
      }),
    ),
  );
}

Object.assign(globalThis, { compareChipVsFill, mountTwenty, mountOne, testContextLoss, testMessageWave });
