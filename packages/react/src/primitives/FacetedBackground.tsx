/**
 * NockerlFacetedBackground: the ground behind every page. One of eight geometric grounds drawn from plain
 * triangle lists on a shared WebGL 2 OffscreenCanvas, moving smoothly at 30 pictures a second, reacting to
 * messages with a wave, and resting after two minutes of inactivity.
 *
 * Without a `ground` prop, the nearest ancestor carrying `data-ground` chooses the ground (defaulting to
 * `plates`). Reduced motion or a browser without WebGL 2 / OffscreenCanvas holds the ground still at `STILL`.
 */
import { forwardRef, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import type { HTMLAttributes } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { dropShadow } from '../dropShadow.js';
import { drawGroundFallback, drawGroundOnChip, hasGroundChip, onGroundChipRestore } from '../ground/chip.js';
import { sharedGroundClock } from '../ground/clock.js';
import { GROUNDS, isGround, STILL, type NockerlGround } from '../ground/grounds.js';
import type { Wave } from '../ground/shapes.js';
import { HAS_TRIANGLES, IS_SOLID } from '../onTriangles.js';

export interface NockerlFacetedBackgroundProps extends HTMLAttributes<HTMLDivElement> {
  /** Which of the eight grounds to draw. Without it, reads `data-ground` from the nearest ancestor and defaults to `plates`. */
  ground?: NockerlGround | undefined;
  /** Holds it still. For somebody who wants less motion it stands still by itself, and `false` does not change that. */
  reduced?: boolean | undefined;
  /** Only the ground, without the edge, the round corners and the shadow of a card. It fills the element around it, and that one needs a `position`. */
  bare?: boolean | undefined;
  /** What stands on it, from the bottom up. The box is 16 to 9, and grows when that needs more room. */
  children?: React.ReactNode | undefined;
}

/** Internal props for a bare ground canvas, also used at half scale (`zoom: 0.5`) inside the ground picker. */
export interface GroundCanvasProps {
  ground?: NockerlGround | undefined;
  reduced?: boolean | undefined;
  zoom?: number | undefined;
  /** Holds the canvas at a specific time and wave list instead of `STILL`, for deterministic wave scenes. */
  stillAt?: { time: number; waves: readonly Wave[] } | undefined;
  className?: string | undefined;
}

const NO_WAVES: readonly Wave[] = [];
const COLOR_REFRESH_MS = 1000;
const WATCH_ATTRIBUTES = ['class', 'data-theme', 'data-ground'];
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

/** Reads `--color-surface-facet-base` into `out` as 0..1 RGB without allocating. */
function readBaseColor(el: Element, out: [number, number, number]): void {
  const raw = getComputedStyle(el).getPropertyValue('--color-surface-facet-base').trim();
  if (raw.startsWith('#')) {
    const hex = raw.slice(1);
    const n = hex.length;
    const grab = (i: number, len: number): number =>
      len === 1 ? parseInt(hex[i]! + hex[i]!, 16) : parseInt(hex.slice(i, i + len), 16);
    if (n === 3 || n === 4) {
      out[0] = grab(0, 1) / 255;
      out[1] = grab(1, 1) / 255;
      out[2] = grab(2, 1) / 255;
      return;
    }
    if (n === 6 || n === 8) {
      out[0] = grab(0, 2) / 255;
      out[1] = grab(2, 2) / 255;
      out[2] = grab(4, 2) / 255;
      return;
    }
  }
  const m = raw.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const p = m[1]!.split(/[,/\s]+/).filter(Boolean).map(Number);
    out[0] = (p[0] ?? 0) / 255;
    out[1] = (p[1] ?? 0) / 255;
    out[2] = (p[2] ?? 0) / 255;
    return;
  }
  // Fallback matching dark chat-bg when no token stylesheet is loaded.
  out[0] = 0.094;
  out[1] = 0.106;
  out[2] = 0.125;
}

function resolveGround(canvas: HTMLCanvasElement, explicit: NockerlGround | undefined): NockerlGround {
  if (explicit !== undefined) return isGround(explicit) ? explicit : 'plates';
  const attr = canvas.closest('[data-ground]')?.getAttribute('data-ground');
  return isGround(attr) ? attr : 'plates';
}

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
const getReducedMotionServerSnapshot = (): boolean => false;

/** Live `prefers-reduced-motion`, safe during server rendering. */
function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );
}

interface DevicePixels {
  w: number;
  h: number;
}

/** Watches theme/ground attributes on ancestors, system color scheme, and exact device-pixel canvas size. */
export function watchPaintInputs(
  canvas: HTMLCanvasElement,
  onChange: (devPx: DevicePixels | null | undefined) => void,
): () => void {
  const attrs = new MutationObserver(() => {
    watchAncestors();
    onChange(undefined);
  });
  const watchAncestors = (): void => {
    attrs.disconnect();
    for (let el: Element | null = canvas; el; el = el.parentElement) {
      attrs.observe(el, { attributes: true, attributeFilter: WATCH_ATTRIBUTES });
    }
  };
  const scheme = mediaQuery(DARK_SCHEME_QUERY);
  const onScheme = (): void => {
    watchAncestors();
    onChange(undefined);
  };
  const sizes =
    typeof ResizeObserver === 'function'
      ? new ResizeObserver((entries) => {
          watchAncestors();
          const last = entries[entries.length - 1];
          const box = last?.devicePixelContentBoxSize?.[0];
          if (!box || box.inlineSize <= 0 || box.blockSize <= 0) {
            onChange(null);
            return;
          }
          const cssBox = last?.contentBoxSize?.[0];
          const cssW = cssBox ? cssBox.inlineSize : last?.contentRect?.width;
          const cssH = cssBox ? cssBox.blockSize : last?.contentRect?.height;
          const rawDpr = window.devicePixelRatio || 1;
          // Real screens agree with CSS * dpr apart from subpixel edge snapping (at most 2 device px).
          // Browsers emulating deviceScaleFactor can report CSS pixels in devicePixelContentBoxSize; drop it then.
          const agrees =
            cssW === undefined ||
            cssH === undefined ||
            cssW <= 0 ||
            cssH <= 0 ||
            (Math.abs(box.inlineSize - Math.round(cssW * rawDpr)) <= 2 &&
              Math.abs(box.blockSize - Math.round(cssH * rawDpr)) <= 2);
          onChange(agrees ? { w: box.inlineSize, h: box.blockSize } : null);
        })
      : null;

  watchAncestors();
  scheme?.addEventListener('change', onScheme);
  try {
    sizes?.observe(canvas, { box: 'device-pixel-content-box' });
  } catch {
    // WebKit does not support `device-pixel-content-box`; layout resizes still arrive.
    sizes?.observe(canvas);
  }
  return () => {
    attrs.disconnect();
    sizes?.disconnect();
    scheme?.removeEventListener('change', onScheme);
  };
}

const useClientEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/** Who wants to hear that a ground has drawn a picture, for each canvas. */
const groundHearers = new WeakMap<HTMLCanvasElement, Set<() => void>>();

/**
 * Calls `listener` after each picture that the ground of a canvas draws, also a still one, one for a new theme, for another size or for another ground.
 * Answers how to stop.
 */
export function hearGround(canvas: HTMLCanvasElement, listener: () => void): () => void {
  let all = groundHearers.get(canvas);
  if (!all) {
    all = new Set();
    groundHearers.set(canvas, all);
  }
  all.add(listener);
  return () => {
    all.delete(listener);
  };
}

/** Tells everybody who waits for this canvas that it has a new picture. */
function hearDrawn(canvas: HTMLCanvasElement): void {
  for (const one of groundHearers.get(canvas) ?? []) one();
}

/** Bare ground `<canvas>` supporting an optional `zoom` factor (e.g. 0.5 for half-scale previews). */
export function GroundCanvas({ ground, reduced = false, zoom = 1, stillAt, className }: GroundCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const groundRef = useRef<NockerlGround | undefined>(ground);
  const paintedGroundRef = useRef<NockerlGround | undefined>(ground);
  const stillAtRef = useRef(stillAt);
  const repaintRef = useRef<(() => void) | null>(null);
  groundRef.current = ground;
  stillAtRef.current = stillAt;
  const systemReduced = usePrefersReducedMotion();
  const freeze = reduced || systemReduced || stillAt !== undefined;

  useClientEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const base: [number, number, number] = [0.094, 0.106, 0.125];
    let colorReadAt = -Infinity;
    let devPx: DevicePixels | null = null;
    let activeGround = resolveGround(canvas, groundRef.current);
    let useChip = hasGroundChip();

    const measure = (): { pw: number; ph: number; drawDpr: number } => {
      const rawDpr = window.devicePixelRatio || 1;
      const screenDpr = Math.min(rawDpr, 3);
      let pw: number;
      let ph: number;
      if (devPx) {
        const cap = rawDpr > 3 ? 3 / rawDpr : 1;
        pw = Math.max(1, Math.round(devPx.w * cap));
        ph = Math.max(1, Math.round(devPx.h * cap));
      } else {
        const rect = canvas.getBoundingClientRect();
        pw = Math.max(1, Math.round(rect.width * screenDpr));
        ph = Math.max(1, Math.round(rect.height * screenDpr));
      }
      return { pw, ph, drawDpr: screenDpr * zoom };
    };

    const paint = (time: number, waves: readonly Wave[], refreshColor: boolean): void => {
      const now = performance.now();
      if (refreshColor || now - colorReadAt >= COLOR_REFRESH_MS) {
        readBaseColor(canvas, base);
        colorReadAt = now;
      }
      const { pw, ph, drawDpr } = measure();
      const build = GROUNDS[activeGround];
      if (useChip) {
        if (drawGroundOnChip(canvas, build, pw, ph, drawDpr, time, waves, base)) {
          hearDrawn(canvas);
          return;
        }
        // Bitmap renderer unavailable on this canvas: fall back to a static 2D picture.
        useChip = false;
      }
      const fixed = stillAtRef.current;
      drawGroundFallback(canvas, build, pw, ph, drawDpr, fixed ? fixed.time : STILL, fixed ? fixed.waves : NO_WAVES, base);
      hearDrawn(canvas);
    };

    const repaintNow = (refreshColor: boolean): void => {
      activeGround = resolveGround(canvas, groundRef.current);
      const fixed = stillAtRef.current;
      const moving = !freeze && useChip;
      paint(
        fixed ? fixed.time : moving ? sharedGroundClock.currentTime() : STILL,
        fixed ? fixed.waves : moving ? sharedGroundClock.wavesFor(canvas) : NO_WAVES,
        refreshColor,
      );
    };

    repaintRef.current = () => repaintNow(false);
    paintedGroundRef.current = groundRef.current;

    const fixed = stillAtRef.current;
    const canMove = !freeze && useChip;
    paint(fixed ? fixed.time : canMove ? sharedGroundClock.currentTime() : STILL, fixed ? fixed.waves : NO_WAVES, true);

    const stopWatching = watchPaintInputs(canvas, (nextPx) => {
      if (nextPx !== undefined) devPx = nextPx;
      repaintNow(true);
    });
    const stopRestore = useChip ? onGroundChipRestore(() => repaintNow(false)) : () => {};

    if (!canMove || !useChip) {
      return () => {
        repaintRef.current = null;
        stopWatching();
        stopRestore();
      };
    }

    const leaveClock = sharedGroundClock.add({
      canvas,
      zoom,
      draw: (time, waves) => paint(time, waves, false),
    });

    return () => {
      repaintRef.current = null;
      leaveClock();
      stopWatching();
      stopRestore();
    };
  }, [freeze, zoom]);

  useClientEffect(() => {
    if (paintedGroundRef.current === ground) return;
    paintedGroundRef.current = ground;
    repaintRef.current?.();
  }, [ground]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}

export const NOCKERL_FACETED_BACKGROUND_STYLES = `
/* A box with the ground in it, 16 to 9. */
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
/* Only the ground. It fills the element around it. */
.nk-fb-surface.nk-fb--bare { position: absolute; inset: 0; width: 100%; height: 100%;
  aspect-ratio: auto; min-height: 0; border: 0; border-radius: 0; box-shadow: none; }
.nk-fb-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; background: var(--color-surface-facet-base); }
/* What stands on it, from the bottom up. */
.nk-fb-overlay { box-sizing: border-box; position: relative; flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column;
  align-items: flex-start; justify-content: flex-end; gap: var(--space-2);
  padding: var(--space-4) var(--space-5); }
`;

/** The ground of everything, as a box with an edge, or `bare` behind something else. */
export const NockerlFacetedBackground = forwardRef<HTMLDivElement, NockerlFacetedBackgroundProps>(function NockerlFacetedBackground({
  ground,
  reduced = false,
  bare = false,
  children,
  className,
  ...rest
}, ref) {
  return (
    <div {...rest} ref={ref} className={['nk-fb-surface', bare ? 'nk-fb--bare' : null, className].filter(Boolean).join(' ')}>
      <GroundCanvas ground={ground} reduced={reduced} className="nk-fb-canvas" />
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
