/**
 * NockerlFacetedBackground: the ground of everything. Flat triangles in nearly the same gray, and a slow wave of light that goes across them.
 *
 * Nothing about it can be set, so it looks the same everywhere. The numbers below are the ones of Android and Swift too, in
 * NockerlFacetedBackground.kt and NockerlFacetedBackground.swift: whoever changes one changes it in all three.
 *
 * The triangles always lie in the same place, and each has one color. Only how bright it is changes, ten times a second at most. More of it nobody
 * can see, and it lies behind a page that stays open all day. For somebody who wants less motion it stands still. It hears that by itself, and
 * `reduced` can only add to it: `reduced={false}` never starts the wave for somebody who asked for none.
 *
 * Its colors come from the page with every picture, from `--color-surface-facet-base` and `--color-canvas-edge`. When the theme, its size or the
 * density of the screen changes, it is drawn again at once, whether it moves or not.
 */
import { forwardRef, useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import type { HTMLAttributes } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { dropShadow } from '../dropShadow.js';
import { HAS_TRIANGLES, IS_SOLID } from '../onTriangles.js';

export interface NockerlFacetedBackgroundProps extends HTMLAttributes<HTMLDivElement> {
  /** Holds it still. For somebody who wants less motion it stands still by itself, and `false` does not change that. */
  reduced?: boolean | undefined;
  /** Only the triangles, without the edge, the round corners and the shadow of a card. It fills the element around it, and that one needs a `position`. */
  bare?: boolean | undefined;
  /** What stands on it, from the bottom up. The box is 16 to 9, and grows when that needs more room. */
  children?: React.ReactNode | undefined;
}

// The numbers of the look, the same on Android and in Swift.
const CELL_PX = 128; // how large a cell is, with two triangles in it
const JITTER_FRACTION = 0.34; // how far a corner may lie from its place, as a part of a cell
const AMPLITUDE = 0.05; // how much brighter and darker the wave makes a triangle
const STATIC_JITTER = 0.022; // how much one triangle differs from the next
const PERIOD_MS = 18_000; // how long one wave takes
const EVERY_MS = 100; // how long one picture stays. The wave is so slow that no triangle changes by even half of one of the 255 steps of a color in that time
const EDGE_WIDTH = 0.75; // the line between two triangles
const EDGE_ALPHA = 0.05; // and how little of its color it has
const TWO_PI = Math.PI * 2;

/** A number from 0 to 1 that looks like chance and is always the same for the same place. So the triangles never move. */
function jitter01(x: number, y: number): number {
  let h = Math.imul(x, 374_761_393) + Math.imul(y, 668_265_263);
  h = Math.imul(h ^ (h >>> 13), 1_274_126_177);
  h = h ^ (h >>> 16);
  return (h & 0xffffff) / 16_777_216;
}

interface Facet {
  ax: number; ay: number; bx: number; by: number; cx: number; cy: number;
  /** How much brighter or darker than the next one it always is. */ staticDelta: number;
  /** Where its middle lies on the way of the wave, from 0 to 1. */ diagonalPos: number;
}

/**
 * All triangles of a box. Each corner of a grid lies a little beside its place, and each cell has two triangles. Their line goes the other way in every
 * second cell, so it never looks like stripes. One row more on each side goes over the edge.
 */
function buildFacetField(w: number, h: number): Facet[] {
  if (w <= 0 || h <= 0) return [];
  const cols = Math.floor(w / CELL_PX) + 2;
  const rows = Math.floor(h / CELL_PX) + 2;
  const jitterPx = CELL_PX * JITTER_FRACTION;
  const diagSpan = Math.max(1, w + h);

  const point = (col: number, row: number): [number, number] => {
    const baseX = col * CELL_PX;
    const baseY = row * CELL_PX;
    const edge = col <= 0 || row <= 0 || col >= cols - 1 || row >= rows - 1;
    if (edge) return [baseX, baseY];
    const dx = (jitter01(col, row) - 0.5) * 2 * jitterPx;
    const dy = (jitter01(col + 101, row + 211) - 0.5) * 2 * jitterPx;
    return [baseX + dx, baseY + dy];
  };

  const facets: Facet[] = [];
  const push = (
    p: [number, number], q: [number, number], r: [number, number],
    col: number, row: number, half: number,
  ): void => {
    const cx = (p[0] + q[0] + r[0]) / 3;
    const cy = (p[1] + q[1] + r[1]) / 3;
    const diagonalPos = Math.min(1, Math.max(0, (cx + cy) / diagSpan));
    const staticDelta = (jitter01(col * 2 + half, row) - 0.5) * 2 * STATIC_JITTER;
    facets.push({ ax: p[0], ay: p[1], bx: q[0], by: q[1], cx: r[0], cy: r[1], staticDelta, diagonalPos });
  };

  for (let row = 0; row < rows - 1; row++) {
    for (let col = 0; col < cols - 1; col++) {
      const tl = point(col, row), tr = point(col + 1, row);
      const br = point(col + 1, row + 1), bl = point(col, row + 1);
      if ((col + row) % 2 === 0) {
        push(tl, tr, br, col, row, 0);
        push(tl, br, bl, col, row, 1);
      } else {
        push(tl, tr, bl, col, row, 0);
        push(tr, br, bl, col, row, 1);
      }
    }
  }
  return facets;
}

// Read a CSS custom property off an element and parse it to [r,g,b,a] in 0..1.
// So the canvas follows the theme. It knows #rgb, #rgba, #rrggbb, #rrggbbaa, rgb() and rgba().
function readColor(el: Element, name: string): [number, number, number, number] {
  const raw = getComputedStyle(el).getPropertyValue(name).trim();
  if (raw.startsWith('#')) {
    const hex = raw.slice(1);
    const n = hex.length;
    const grab = (i: number, len: number): number =>
      len === 1 ? parseInt(hex[i]! + hex[i]!, 16) : parseInt(hex.slice(i, i + len), 16);
    if (n === 3 || n === 4) return [grab(0, 1) / 255, grab(1, 1) / 255, grab(2, 1) / 255, n === 4 ? grab(3, 1) / 255 : 1];
    if (n === 6 || n === 8) return [grab(0, 2) / 255, grab(2, 2) / 255, grab(4, 2) / 255, n === 8 ? grab(6, 2) / 255 : 1];
  }
  const m = raw.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const p = m[1]!.split(/[,/\s]+/).filter(Boolean).map(Number);
    return [(p[0] ?? 0) / 255, (p[1] ?? 0) / 255, (p[2] ?? 0) / 255, p[3] ?? 1];
  }
  return [0.094, 0.106, 0.125, 1]; // chat-bg fallback only, never the painted value
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

// ─── prefers-reduced-motion, read live ────────────────────────────────────────
// Every other component in the system freezes through a CSS
// `@media (prefers-reduced-motion: reduce)` block, which is the right tool for a
// CSS transition. This field is painted onto a canvas again and again, and CSS
// cannot stop that, so the preference has to be read in JS.
//
// `useSyncExternalStore` is doing two jobs here: it subscribes to the media
// query so a change applies LIVE (no remount, no reload), and its third argument
// gives server rendering a defined answer instead of touching `window`.
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function mediaQuery(query: string): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
  return window.matchMedia(query);
}

function subscribeToReducedMotion(onChange: () => void): () => void {
  const mq = mediaQuery(REDUCED_MOTION_QUERY);
  if (!mq) return () => {};
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

const getReducedMotionSnapshot = (): boolean => mediaQuery(REDUCED_MOTION_QUERY)?.matches ?? false;

// Server render: there is no media query to ask, and guessing `true` would ship
// a frozen field to everyone. Report "no preference" so the server markup matches
// a fresh client, and let the first client commit correct it for anyone who did
// ask for reduced motion. The canvas paints on the client regardless, so this
// costs nothing visually.
const getReducedMotionServerSnapshot = (): boolean => false;

/** Live `prefers-reduced-motion`, safe to call during server rendering. */
function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );
}

// ─── Keeping it current ───────────────────────────────────────────────────────
// `paint` reads three things off the page: the token colors, the canvas size and
// the pixel density. The next picture of a moving field may be a tenth of a second
// away, and a still one has none. Unless each of the three can wake it, it keeps
// showing the light theme on a page that went dark, or gets pulled out of shape
// while a panel beside it opens.
const THEME_ATTRIBUTES = ['class', 'data-theme'];
const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

/** Calls `repaint` when anything it was painted from changes. Returns the cleanup. */
function watchPaintInputs(canvas: HTMLCanvasElement, repaint: () => void): () => void {
  // COLORS. The dark tokens switch on `data-theme` and on a `.dark` class that can
  // sit on any ancestor, so the whole chain is watched. This listens for the switch
  // itself, never for a CSS transition: sites often turn transitions off for reduced
  // motion, and the people who asked for that are the ones looking at this frame.
  const themes = new MutationObserver(onChange);
  const watchAncestors = (): void => {
    themes.disconnect();
    for (let el: Element | null = canvas; el; el = el.parentElement) {
      themes.observe(el, { attributes: true, attributeFilter: THEME_ATTRIBUTES });
    }
  };
  // The tokens themselves ignore the system scheme, but a consumer's CSS may not.
  const scheme = mediaQuery(DARK_SCHEME_QUERY);

  // SIZE and DENSITY. A window resize event is not enough: a sidebar collapsing or a
  // panel opening resizes the canvas and leaves the window alone.
  const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(onChange) : null;

  function onChange(): void {
    // A modal's container is often attached after its children mount, so the chain
    // seen at mount can stop short of <html>. The attach arrives here as a resize.
    watchAncestors();
    repaint();
  }

  watchAncestors();
  scheme?.addEventListener('change', onChange);
  try {
    // This box also reports density on its own, like a window dragged to another screen.
    sizes?.observe(canvas, { box: 'device-pixel-content-box' });
  } catch {
    sizes?.observe(canvas); // WebKit has no such box and throws. Layout changes still arrive.
  }
  return () => {
    themes.disconnect();
    sizes?.disconnect();
    scheme?.removeEventListener('change', onChange);
  };
}

export const NOCKERL_FACETED_BACKGROUND_STYLES = `
/* A box with the triangles in it, 16 to 9. */
.nk-fb-surface { box-sizing: border-box; position: relative; display: flex; flex-direction: column; width: 100%; aspect-ratio: 16 / 9; min-height: var(--space-16);
  border-radius: var(--radius-card); overflow: clip;
  border: var(--space-px) solid var(--color-card-hairline);
  box-shadow: ${dropShadow('level2')},
              inset 0 var(--space-px) 0 var(--color-surface-highlight); ${HAS_TRIANGLES} }
/* Without its edge it lies beside what stands on it, so the element around both says it. That counts more than when the same element is a card. */
:has(> .nk-fb-surface.nk-fb--bare) { ${HAS_TRIANGLES} }
/* For a card that an app has drawn by itself. */
.nk-on-card { ${IS_SOLID} }
/* It grows when what stands on it needs more room, as on a narrow phone. That works with \`clip\` alone: with \`hidden\` it would stay as it is and cut off the beginning. */
.nk-fb-surface:where(:has(> .nk-fb-overlay)) { min-height: auto; }
/* Only the triangles. They fill the element around them. */
.nk-fb-surface.nk-fb--bare { position: absolute; inset: 0; width: 100%; height: 100%;
  aspect-ratio: auto; min-height: 0; border: 0; border-radius: 0; box-shadow: none; }
.nk-fb-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
/* What stands on them, from the bottom up. */
.nk-fb-overlay { box-sizing: border-box; position: relative; flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column;
  align-items: flex-start; justify-content: flex-end; gap: var(--space-2);
  padding: var(--space-4) var(--space-5); }
`;

/** The ground of everything, as a box with an edge, or `bare` behind something else. */
export const NockerlFacetedBackground = forwardRef<HTMLDivElement, NockerlFacetedBackgroundProps>(function NockerlFacetedBackground({
  reduced = false,
  bare = false,
  children,
  className,
  ...rest
}, ref) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const systemReduced = usePrefersReducedMotion();
  // OR, never override: the prop can freeze the field, but it cannot un-freeze it
  // for somebody whose system asked for reduced motion.
  const freeze = reduced || systemReduced;
  // Cached triangulation, keyed by size. Only the per-facet tone is animated per frame, so the
  // mesh geometry is STATIC and we build it ONCE per size (like Compose drawWithCache / SwiftUI
  // Canvas). Rebuilding it every frame starves the loop and makes the tone STEP.
  const meshRef = useRef<{ w: number; h: number; facets: Facet[] } | null>(null);

  const paint = useCallback((phase: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const base = readColor(canvas, '--color-surface-facet-base');
    const edge = readColor(canvas, '--color-canvas-edge');
    const [br, bg, bb] = base;
    // build the mesh ONCE per size (cached). The per-frame cost is then just the re-tint fills.
    let mesh = meshRef.current;
    if (!mesh || mesh.w !== w || mesh.h !== h) {
      mesh = { w, h, facets: buildFacetField(w, h) };
      meshRef.current = mesh;
    }
    const facets = mesh.facets;

    // 1) flat ground (the base token).
    ctx.fillStyle = `rgb(${br * 255} ${bg * 255} ${bb * 255})`;
    ctx.fillRect(0, 0, w, h);

    // 2/3) re-tinted facets + barely-there edge hairline (the only per-frame work).
    ctx.lineWidth = EDGE_WIDTH;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = `rgb(${edge[0] * 255} ${edge[1] * 255} ${edge[2] * 255} / ${EDGE_ALPHA})`;
    for (const f of facets) {
      const d = f.staticDelta + AMPLITUDE * Math.sin(phase + f.diagonalPos * TWO_PI);
      ctx.beginPath();
      ctx.moveTo(f.ax, f.ay);
      ctx.lineTo(f.bx, f.by);
      ctx.lineTo(f.cx, f.cy);
      ctx.closePath();
      // per-channel luminance add, neutral and hue-preserving (shiftLuminance()).
      ctx.fillStyle = `rgb(${clamp01(br + d) * 255} ${clamp01(bg + d) * 255} ${clamp01(bb + d) * 255})`;
      ctx.fill();
      ctx.stroke();
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const start = performance.now();
    // Standing still, it is a quarter into the wave, where the light lies across it.
    const paintNow = (): void => paint(freeze ? Math.PI / 2 : (((performance.now() - start) % PERIOD_MS) / PERIOD_MS) * TWO_PI);
    paintNow();
    const stopWatching = watchPaintInputs(canvas, paintNow);
    if (freeze) return stopWatching;

    let timer: ReturnType<typeof setTimeout>;
    let frame = 0;
    const goOn = (): void => {
      timer = setTimeout(() => {
        // There is no next frame while nobody can see the page, so it rests in a tab in the background.
        frame = requestAnimationFrame(() => {
          paintNow();
          goOn();
        });
      }, EVERY_MS);
    };
    goOn();
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      stopWatching();
    };
  }, [freeze, paint]);

  return (
    <div {...rest} ref={ref} className={['nk-fb-surface', bare ? 'nk-fb--bare' : null, className].filter(Boolean).join(' ')}>
      <canvas ref={canvasRef} className="nk-fb-canvas" aria-hidden="true" />
      {children && <div className="nk-fb-overlay">{children}</div>}
      <ComponentStyles name="faceted-background" css={NOCKERL_FACETED_BACKGROUND_STYLES} />
    </div>
  );
});

/** CONTAINER: it takes any parts. */
export const compose = {
  slots: { default: { accepts: '*' } },
} satisfies ComposeContract;

export default NockerlFacetedBackground;
