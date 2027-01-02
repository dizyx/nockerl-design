/**
 * NavSign is one sign on the line at the side of an app: its letters, its picture or its icon, the ring around it when something works there, and the mark
 * that says why somebody should go there. It is an inner part, and it is not published.
 *
 * It is only for the eye. What a screen reader hears comes from the link or the button in which it stands, in one sentence.
 */
import { useLayoutEffect, useRef } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { countText, isQuiet, type NavSign as Sign } from '../navLine.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlLogo } from '../primitives/Logo.js';
import { SIGNS } from '../primitives/SignChip.js';

export interface NavSignProps {
  sign: Sign;
  /** Its page is open. */
  isOpen: boolean;
  /** Something works there, and that is shown. The line itself fades its ring, and everywhere else it is there or not. */
  hasRing?: boolean | undefined;
  /** Its mark stands at the left, because its peak is at the right. */
  isMarkAtStart?: boolean | undefined;
  /** It is the last one across the top, so the window ends right behind it. */
  isLast?: boolean | undefined;
  /** Why somebody should go there stands somewhere else, like at the end of its row. */
  hasNoMark?: boolean | undefined;
}

export const NAV_SIGN_STYLES = `
/* The middle of a mark is 17 beside the one of its sign, and 17 above it. There the ring stops, and goes on behind it. With the names, the mark goes to the end of the row, and a sign that somebody holds has none. */
.nk-ns { --nk-ns-way: 1; --nk-ns-beside: 17px; --nk-ns-gone: max(var(--nk-nl-names, 0), var(--nk-nl-up, 0)); --nk-ns-hole: calc(9.5px * (1 - var(--nk-ns-gone)));
  position: relative; flex: 0 0 auto; display: grid; place-items: center; width: var(--space-12); height: var(--space-12); color: var(--nk-ns-ink, var(--color-on-canvas)); transition: color var(--motion-duration-base) var(--motion-easing-standard); }
.nk-ns:dir(rtl) { --nk-ns-way: -1; }
.nk-ns--start { --nk-ns-beside: -17px; }
.nk-ns--quiet { color: var(--nk-ns-quiet, var(--color-on-canvas-muted)); }
.nk-ns--open { color: var(--color-accent-primary); }
/* The capitals stand right in the middle of this line. Letters that are too wide for the ring get smaller. */
.nk-ns__letters { font: var(--font-weight-light) 19px/1 var(--font-family-sans); white-space: nowrap; }
.nk-ns--open .nk-ns__letters { font-weight: var(--font-weight-label); }
.nk-ns svg { display: block; }
.nk-ns__icon > svg { width: 22px; height: 22px; stroke-width: 1.5; }
.nk-ns__picture { display: grid; place-items: center; width: 30px; height: 30px; }
.nk-ns__picture > img { display: block; width: 100%; height: 100%; border-radius: var(--radius-pill); object-fit: cover; }
.nk-ns--quiet:not(.nk-ns--open) .nk-ns__picture { opacity: .62; }
.nk-ns__around { position: absolute; inset: 5px; opacity: 0; transition: opacity var(--motion-duration-base) var(--motion-easing-standard); }
.nk-ns__around[data-on] { opacity: 1; }
.nk-ns--marked .nk-ns__around { mask-image: radial-gradient(circle at calc(50% + var(--nk-ns-beside) * var(--nk-ns-way)) 2px, transparent var(--nk-ns-hole), #000 calc(var(--nk-ns-hole) + .5px)); }
/* As thin as the line. Three eighths of it turn, and one sees all of it. */
.nk-ns__around svg { width: 100%; height: 100%; fill: none; stroke-width: var(--border-width-floating); animation: nk-ns-turns .85s linear infinite; }
.nk-ns__around:not([data-on]) svg { animation-play-state: paused; }
.nk-ns__around circle { stroke: var(--color-divider); }
.nk-ns__around circle + circle { stroke: var(--color-accent-primary); stroke-linecap: round; stroke-dasharray: 43 114.67; }
.nk-ns__mark, .nk-ns__count { position: absolute; opacity: calc(1 - var(--nk-ns-gone)); }
.nk-ns__mark { top: 7px; left: calc(50% + var(--nk-ns-beside) * var(--nk-ns-way)); transform: translate(-50%, -50%); color: var(--color-status-warning); }
.nk-ns__mark svg { width: 15px; height: 15px; }
.nk-ns__mark--failed { color: var(--color-status-error); }
.nk-ns__mark--failed svg { width: 14px; height: 14px; }
.nk-ns__count { top: 9px; inset-inline-start: calc(50% + 19px); transform: translateY(-50%); color: var(--color-accent-primary); font: var(--font-weight-label) var(--font-size-12)/1 var(--font-family-sans); }
/* Behind the last sign across the top there are 11 until the window ends. A number that would come nearer than 4 grows to the other side. */
.nk-ns--last .nk-ns__count { transform: translate(calc(min(0px, 7px - 100%) * var(--nk-ns-way)), -50%); }
@keyframes nk-ns-turns { to { transform: rotate(360deg); } }
@keyframes nk-ns-pulses { 50% { opacity: .45; } }
@media (prefers-reduced-motion: reduce) {
  .nk-ns, .nk-ns__around { transition: none; }
  .nk-ns__around svg { animation: nk-ns-pulses 1.8s ease-in-out infinite; }
}
`;

/** Letters are never wider than this, or they would touch the ring. */
const WIDEST = 30;

function Letters({ children }: { children: string }) {
  const own = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const one = own.current!;
    const fit = (): void => {
      const wide = one.offsetWidth;
      one.style.transform = wide > WIDEST ? `scale(${WIDEST / wide})` : '';
    };
    fit();
    // Their font arrives later than they do, and the open one is a little wider.
    if (typeof ResizeObserver !== 'function') return;
    const sizes = new ResizeObserver(fit);
    sizes.observe(one);
    return () => sizes.disconnect();
  }, [children]);
  return (
    <span className="nk-ns__letters" ref={own}>
      {children}
    </span>
  );
}

const THREE_DOTS = (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
    <circle cx="5.6" cy="12" r="1.6" />
    <circle cx="12" cy="12" r="1.6" />
    <circle cx="18.4" cy="12" r="1.6" />
  </svg>
);

/** What it has in the middle: what the line has by itself, or what the app has given to it. */
function Middle({ sign: { kind, letters = '', stop } }: { sign: Sign }) {
  if (kind === 'logo') return <NockerlLogo size={17} ariaLabel={null} />;
  if (kind === 'dots') return THREE_DOTS;
  if (kind === 'plus') return <NockerlIcon name="plus" size={22} strokeWidth={1.5} />;
  if (stop.picture) return <span className="nk-ns__picture">{stop.picture}</span>;
  if (stop.icon) return <span className="nk-ns__icon">{stop.icon}</span>;
  return <Letters>{letters}</Letters>;
}

/** The hand, the red x, or how much there is to read. It is always only one of them, the strongest. The open one has no number, because its own page says it; the dots keep theirs for everything else behind them. */
export function NavMark({ sign: { kind, stop }, isOpen }: Pick<NavSignProps, 'sign' | 'isOpen'>) {
  if (stop.mark === 'asks') return <span className="nk-ns__mark">{SIGNS.hand}</span>;
  if (stop.mark === 'failed') return <span className="nk-ns__mark nk-ns__mark--failed">{SIGNS.x}</span>;
  return stop.count && (!isOpen || kind === 'dots') ? <span className="nk-ns__count">{countText(stop.count)}</span> : null;
}

export function NavSign({ sign, isOpen, hasRing = false, isMarkAtStart = false, isLast = false, hasNoMark = false }: NavSignProps) {
  const isMarked = !!sign.stop.mark && !hasNoMark;
  const classes = ['nk-ns', isOpen && 'nk-ns--open', isQuiet(sign) && 'nk-ns--quiet', isMarkAtStart && 'nk-ns--start', isLast && 'nk-ns--last', isMarked && 'nk-ns--marked'];
  return (
    <span className={classes.filter(Boolean).join(' ')} aria-hidden="true">
      {(sign.kind === 'project' || sign.kind === 'place') && (
        <span className="nk-ns__around" data-on={hasRing || undefined}>
          <svg viewBox="0 0 38 38">
            <circle cx="19" cy="19" r="18.25" />
            <circle cx="19" cy="19" r="18.25" transform="rotate(-90 19 19)" />
          </svg>
        </span>
      )}
      <Middle sign={sign} />
      {!hasNoMark && <NavMark sign={sign} isOpen={isOpen} />}
      <ComponentStyles name="nav-sign" css={NAV_SIGN_STYLES} />
    </span>
  );
}

/** LEAF: a sign and what stands around it. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NavSign;
