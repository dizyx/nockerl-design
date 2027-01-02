/**
 * slantedStrips.ts: shared polygon shapes, outer corners, and slanted focus ring for controls cut
 * into slanted strips (`NockerlGroundChoice` and `NockerlCutCard`).
 *
 * `clip-path` clips a native CSS outline, so keyboard focus paints a cyan ring with a canvas gap
 * inset along the same slanted polygon (`::before` for the gap, and `::after` for the inner cyan
 * edge when the strip is also active/open).
 */

/** Gap between neighbouring slanted strips, in pixels. */
export const STRIP_GAP = 3;

/** Cut depth for an angle in radians over a span in pixels. */
export const slantedCut = (angleRad: number, span: number): number => Math.round(Math.tan(angleRad) * span);

interface SlantedStripCss {
  /** Strip selector, e.g. `.nk-gc__strip`. It has the place in the row or the stack, and the numbers of its shape. */
  strip: string;
  /**
   * What `clip-path` cuts, e.g. `.nk-cc__cut`: a child as large as its strip, for a strip that draws
   * something outside of its own cut, like a shadow. Without it, the strip itself is cut.
   */
  cut?: string | undefined;
  /** Inner clipped body selector, e.g. `.nk-gc__in`. */
  inner: string;
  /** Selector suffix that marks an open or selected strip, e.g. `[aria-checked="true"]` or `[data-open="true"]`. */
  active: string;
  /** Selector suffix that marks keyboard focus on the strip, e.g. `:focus-visible` or `:has(.nk-cc__head:focus-visible)`. */
  focus: string;
}

/** What is cut in each strip that `strips` finds. */
const cutIn = (cut: string | undefined) => (strips: string): string => (cut ? `${strips} > ${cut}` : strips);

/**
 * Shared slanted polygon rules for stacked strips (below each other), including rounded outer
 * corners, focus ring (`::before` / `::after`), and RTL mirroring.
 *
 * Expects `--cut`, `--gap`, `--round`, and `--ring` CSS custom properties on the strip or its parent.
 */
export function slantedStackCss({ strip, cut, inner, active, focus }: SlantedStripCss): string {
  const body = cutIn(cut);
  return `
${strip} { --shape: polygon(0 var(--cut), 100% 0, 100% calc(100% - var(--cut)), 0 100%); }
${body(strip)} { clip-path: var(--shape); }
${strip}:not(:first-child) { margin-top: calc(var(--gap) - var(--cut)); }
${strip}:first-child { --shape: polygon(0 0, 100% 0, 100% calc(100% - var(--cut)), 0 100%); border-radius: var(--round) var(--round) 0 0; }
${strip}:last-child { --shape: polygon(0 var(--cut), 100% 0, 100% 100%, 0 100%); border-radius: 0 0 var(--round) var(--round); }
${strip}:only-child { --shape: polygon(0 0, 100% 0, 100% 100%, 0 100%); border-radius: var(--round); }
${strip}:dir(rtl) { --shape: polygon(0 0, 100% var(--cut), 100% 100%, 0 calc(100% - var(--cut))); }
${strip}:first-child:dir(rtl) { --shape: polygon(0 0, 100% 0, 100% 100%, 0 calc(100% - var(--cut))); }
${strip}:last-child:dir(rtl) { --shape: polygon(0 0, 100% var(--cut), 100% 100%, 0 100%); }
${strip}:only-child:dir(rtl) { --shape: polygon(0 0, 100% 0, 100% 100%, 0 100%); }
${strip}${focus} { outline: none; --ring: var(--space-1); }
${body(`${strip}${focus}`)} { background: var(--color-accent-primary); }
${body(`${strip}${focus}`)}::before { content: ""; position: absolute; inset: var(--space-0-5); clip-path: var(--shape); background: var(--color-canvas); pointer-events: none; }
${body(`${strip}:first-child${focus}`)}::before { border-radius: calc(var(--round) - var(--space-0-5)) calc(var(--round) - var(--space-0-5)) 0 0; }
${body(`${strip}:last-child${focus}`)}::before { border-radius: 0 0 calc(var(--round) - var(--space-0-5)) calc(var(--round) - var(--space-0-5)); }
${body(`${strip}:only-child${focus}`)}::before { border-radius: calc(var(--round) - var(--space-0-5)); }
${strip}${active}${focus} { --ring: calc(var(--space-1) + var(--space-0-5)); }
${body(`${strip}${active}${focus}`)}::after { content: ""; position: absolute; inset: var(--space-1); clip-path: var(--shape); background: var(--color-accent-primary); pointer-events: none; }
${body(`${strip}${active}:first-child${focus}`)}::after { border-radius: calc(var(--round) - var(--space-1)) calc(var(--round) - var(--space-1)) 0 0; }
${body(`${strip}${active}:last-child${focus}`)}::after { border-radius: 0 0 calc(var(--round) - var(--space-1)) calc(var(--round) - var(--space-1)); }
${body(`${strip}${active}:only-child${focus}`)}::after { border-radius: calc(var(--round) - var(--space-1)); }
${inner} { box-sizing: border-box; position: absolute; z-index: 1; inset: var(--ring); overflow: clip; clip-path: var(--shape); }
${strip}:first-child ${inner} { border-radius: calc(var(--round) - var(--ring)) calc(var(--round) - var(--ring)) 0 0; }
${strip}:last-child ${inner} { border-radius: 0 0 calc(var(--round) - var(--ring)) calc(var(--round) - var(--ring)); }
${strip}:only-child ${inner} { border-radius: calc(var(--round) - var(--ring)); }
`;
}

/**
 * Shared slanted polygon rules for side-by-side strips (beside each other), including rounded
 * outer corners, focus ring radii, and RTL mirroring.
 *
 * Pass a `scope` prefix (e.g. `.nk-cc--beside `) when activated by a class, or empty string when
 * nested inside a `@container` block.
 */
export function slantedRowCss({ strip, cut, inner, active, focus }: SlantedStripCss, scope = ''): string {
  const s = `${scope}${strip}`;
  const body = cutIn(cut);
  return `
${s}, ${s}${active} { --shape: polygon(var(--cut) 0, 100% 0, calc(100% - var(--cut)) 100%, 0 100%); }
${s}:not(:first-child) { margin-top: 0; margin-inline-start: calc(var(--gap) - var(--cut)); }
${s}:first-child { --shape: polygon(0 0, 100% 0, calc(100% - var(--cut)) 100%, 0 100%); border-start-start-radius: var(--round); border-end-start-radius: var(--round); border-start-end-radius: 0; border-end-end-radius: 0; }
${s}:last-child { --shape: polygon(var(--cut) 0, 100% 0, 100% 100%, 0 100%); border-start-start-radius: 0; border-end-start-radius: 0; border-start-end-radius: var(--round); border-end-end-radius: var(--round); }
${s}:only-child { --shape: polygon(0 0, 100% 0, 100% 100%, 0 100%); border-radius: var(--round); }
${s}:dir(rtl), ${s}${active}:dir(rtl) { --shape: polygon(0 0, calc(100% - var(--cut)) 0, 100% 100%, var(--cut) 100%); }
${s}:first-child:dir(rtl) { --shape: polygon(0 0, 100% 0, 100% 100%, var(--cut) 100%); }
${s}:last-child:dir(rtl) { --shape: polygon(0 0, calc(100% - var(--cut)) 0, 100% 100%, 0 100%); }
${s}:only-child:dir(rtl) { --shape: polygon(0 0, 100% 0, 100% 100%, 0 100%); }
${s}:first-child ${inner} { border-start-start-radius: calc(var(--round) - var(--ring)); border-end-start-radius: calc(var(--round) - var(--ring)); border-start-end-radius: 0; border-end-end-radius: 0; }
${s}:last-child ${inner} { border-start-start-radius: 0; border-end-start-radius: 0; border-start-end-radius: calc(var(--round) - var(--ring)); border-end-end-radius: calc(var(--round) - var(--ring)); }
${s}:only-child ${inner} { border-radius: calc(var(--round) - var(--ring)); }
${body(`${s}:first-child${focus}`)}::before { border-start-start-radius: calc(var(--round) - var(--space-0-5)); border-end-start-radius: calc(var(--round) - var(--space-0-5)); border-start-end-radius: 0; border-end-end-radius: 0; }
${body(`${s}:last-child${focus}`)}::before { border-start-start-radius: 0; border-end-start-radius: 0; border-start-end-radius: calc(var(--round) - var(--space-0-5)); border-end-end-radius: calc(var(--round) - var(--space-0-5)); }
${body(`${s}:only-child${focus}`)}::before { border-radius: calc(var(--round) - var(--space-0-5)); }
${body(`${s}${active}:first-child${focus}`)}::after { border-start-start-radius: calc(var(--round) - var(--space-1)); border-end-start-radius: calc(var(--round) - var(--space-1)); border-start-end-radius: 0; border-end-end-radius: 0; }
${body(`${s}${active}:last-child${focus}`)}::after { border-start-start-radius: 0; border-end-start-radius: 0; border-start-end-radius: calc(var(--round) - var(--space-1)); border-end-end-radius: calc(var(--round) - var(--space-1)); }
${body(`${s}${active}:only-child${focus}`)}::after { border-radius: calc(var(--round) - var(--space-1)); }
`;
}
