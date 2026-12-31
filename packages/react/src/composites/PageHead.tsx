/**
 * NockerlPageHead is the head of a page that has a few pages of its own, like the servers and the domains of an infrastructure: a word leads to each of
 * them, and the open one is large. It stands right on the triangles. A page without any others takes it, too: then its word is the title, and nobody can
 * click it.
 *
 * With `onSearch` it has a magnifier, and the field takes the place of everything in it, as in the inbox.
 *
 * It is the head of a NockerlPane with larger sizes. Where the line of a NockerlNavLine lies across the top, as on a phone, everything is a little smaller
 * and further down, because the peak comes from there. Without a line, its own width says which of the two it is.
 */
import { useContext } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { PaneHead, type NockerlPageWord } from '../behaviors/PaneHead.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { NavFrameContext } from '../navFrame.js';

export interface NockerlPageHeadProps {
  /** The pages, each with its word. A single one is the title, and nobody can click it. */
  pages: readonly NockerlPageWord[];
  /** The `id` of the open one. */
  open: string;
  /** Somebody goes to another one, with its `id`. */
  onOpen?: ((id: string) => void) | undefined;
  /**
   * The `id` of the element below that shows the open page. A screen reader finds the way there with it. That element says `role="tabpanel"`, and
   * `aria-labelledby` with this `id`, a hyphen, and the `id` of the open page. A single page needs none of this.
   */
  bodyId?: string | undefined;
  /** Something of the open page is open itself, like one server. This word stands in place of all others then, and leads back: "Servers". */
  back?: string | undefined;
  /** A click on that word. */
  onBack?: (() => void) | undefined;
  /** Buttons at its end, like a plus. */
  actions?: ReactNode;
  /** What somebody searches for on the open page. An empty text is the empty field, and without it nobody searches. */
  search?: string | undefined;
  /** Called with each letter, and with nothing when the search is over. With it, there is a magnifier before the `actions`. */
  onSearch?: ((search: string | undefined) => void) | undefined;
  /** What a screen reader calls the magnifier and the field, like "Search in all tasks". Without it, that is "Search". */
  searchLabel?: string | undefined;
  /** A class for the head. */
  className?: string | undefined;
  /** Its style, like how wide it is. */
  style?: CSSProperties | undefined;
}

/** Beside the line, the page begins 32 from it, so that the peak has its room. The words stand 12 further in than a card below them. */
const SIDE = `--nk-pgh-high: ${92}px; --nk-pgh-top: ${30}px; --nk-pgh-end: var(--space-8); --nk-pgh-between: var(--space-4); --nk-pgh-open: var(--font-size-36); --nk-pgh-other: var(--font-size-20); --nk-pnh-start: ${36}px;`;
/** Where it lies across the top, the peak comes from above, so the words stand further down and begin at the edge. */
const ACROSS = `--nk-pgh-high: ${84}px; --nk-pgh-top: ${38}px; --nk-pgh-end: var(--space-3); --nk-pgh-between: var(--space-2); --nk-pgh-open: var(--font-size-32); --nk-pgh-other: var(--font-size-18); --nk-pnh-start: var(--space-5);`;

export const NOCKERL_PAGE_HEAD_STYLES = `
.nk-pgh { box-sizing: border-box; container: nk-pgh / inline-size; width: 100%; }
.nk-pgh > .nk-pnh { ${SIDE} align-items: flex-start; height: var(--nk-pgh-high); color: var(--color-on-canvas-muted);
  --nk-hs-start: var(--nk-pnh-start); --nk-hs-end: var(--nk-pgh-end); --nk-hs-top: var(--nk-pgh-top); --nk-hs-ink: var(--color-on-canvas); --nk-hs-muted: var(--color-on-canvas-muted); }
.nk-pgh--across > .nk-pnh { ${ACROSS} }
@container nk-pgh (width < ${600}px) {
  .nk-pgh:not(.nk-pgh--side) > .nk-pnh { ${ACROSS} }
}
.nk-pgh .nk-pnh__words { align-self: stretch; gap: var(--nk-pgh-between); padding-block-start: var(--nk-pgh-top); padding-inline-end: var(--nk-pgh-end); }
.nk-pgh .nk-pnh__word { position: relative; font-size: var(--nk-pgh-other); line-height: var(--font-line-height-28); }
.nk-pgh .nk-pnh__word--on { font-size: var(--nk-pgh-open); line-height: var(--font-line-height-44); }
.nk-pgh h1 .nk-pnh__word--on { color: var(--color-on-canvas); }
.nk-pgh .nk-pnh__word small { color: var(--color-on-canvas-muted); }
/* A finger has 48 there, and nothing between two words is lost. */
.nk-pgh button.nk-pnh__word::before { content: ""; position: absolute; inset: calc(-1 * var(--space-4)) calc(-.5 * var(--nk-pgh-between)) calc(-1 * var(--space-1)); }
.nk-pgh .nk-pnh__back { margin-block-start: var(--nk-pgh-top); }
.nk-pgh .nk-pnh__end { box-sizing: border-box; margin-block-start: var(--nk-pgh-top); padding-inline-end: var(--nk-pgh-end); }
.nk-pgh .nk-pnh:not(.nk-pnh--finds) .nk-pnh__end:empty { padding: 0; }
/* The magnifier has its place between the words and the buttons, and goes to the beginning of the head. However wide the buttons are, its way ends before them. */
.nk-pgh > .nk-pnh--finds { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) ${44}px auto; }
.nk-pgh .nk-pnh--finds .nk-hs__find { grid-column: 1 / 3; }
.nk-pgh .nk-pnh--finds .nk-pnh__end { grid-column: 3; }
.nk-pgh .nk-pnh--finds .nk-pnh__back { max-width: calc(100% - var(--nk-pnh-start) + var(--space-1)); }
`;

export function NockerlPageHead({ pages, open, onOpen, bodyId, back, onBack, actions, search, onSearch, searchLabel, className, style }: NockerlPageHeadProps) {
  const frame = useContext(NavFrameContext);
  return (
    <div className={['nk-pgh', frame && (frame.isAcross ? 'nk-pgh--across' : 'nk-pgh--side'), className].filter(Boolean).join(' ')} style={style}>
      <PaneHead {...{ pages, open, onOpen, bodyId, back, onBack, actions, onSearch, searchLabel }} search={onSearch && search} isPage />
      <ComponentStyles name="page-head" css={NOCKERL_PAGE_HEAD_STYLES} />
    </div>
  );
}

/** CONTAINER of the app's own buttons at its end. */
export const compose = { slots: { actions: { accepts: '*' } } } satisfies ComposeContract;

export default NockerlPageHead;
