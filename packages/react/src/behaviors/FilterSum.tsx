/**
 * FilterSum is what stands on the filter of a page: how many things there are, and what is chosen, or "All". It is an inner part, and it is not published.
 *
 * All of it stands in the middle and gets longer or shorter. So what stays there slides to its new place, what is new comes a moment later, and the number
 * rolls. It is only for the eye. A screen reader hears the button that lies above it, in one sentence.
 */
import { useLayoutEffect, useRef } from 'react';
import type { Ref } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import type { FilterProject, NockerlFilterGroup, NockerlFilterKind } from '../filter.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { wantsLessMotion } from '../spring.js';
import { ART, FilterSign } from './FilterSign.js';

export interface FilterSumProps {
  count: number;
  kind: NockerlFilterKind | undefined;
  group: NockerlFilterGroup | undefined;
  projects: readonly FilterProject[];
  /** Something is chosen, so there is an x. */
  hasCross: boolean;
  /** It is never wider than this. Until the page has been measured, nobody knows. */
  most: number | undefined;
  ref?: Ref<HTMLDivElement> | undefined;
}

/** So wide the room for an x is, at the end of the pill. */
export const CROSS = 44;
/** After the x there is only this left of the pill, and its room begins this far before the end of the words. */
export const AFTER_CROSS = 6;
const BEFORE_CROSS = 10;
/** So many projects show their sign. For the others there is a number. */
const SIGNS = 3;
const BETWEEN_SIGNS = 6;
/** The room at the beginning of the number is for an old one that was longer, while it rolls away. */
const OLD_NUMBER = 30;
const NUMBER = 30;
const BEFORE_NUMBER = 22;
const AFTER_NUMBER = 14;
/** What is new comes this far from below. */
const COMES_FROM = 6;

export const FILTER_SUM_STYLES = `
.nk-fs { box-sizing: border-box; display: flex; align-items: center; gap: ${AFTER_NUMBER}px; height: 100%; padding-inline: ${BEFORE_NUMBER}px var(--space-6); color: var(--color-on-chrome); white-space: nowrap; }
.nk-fs--cross { padding-inline-end: ${AFTER_CROSS}px; }
/* What rolls fades at the upper and at the lower edge of its own line. */
.nk-fs__count { box-sizing: border-box; position: relative; flex: 0 0 auto; margin-inline-start: -${OLD_NUMBER}px; padding-inline-start: ${OLD_NUMBER}px; font: var(--font-weight-extralight) ${NUMBER}px/var(--font-line-height-36) var(--font-family-sans); font-variant-numeric: tabular-nums; -webkit-mask: linear-gradient(transparent, black 14%, black 86%, transparent); mask: linear-gradient(transparent, black 14%, black 86%, transparent); }
.nk-fs__count > span { display: inline-block; }
.nk-fs__count > span + span { position: absolute; inset-block-start: 0; inset-inline-end: 0; }
.nk-fs__says { display: flex; align-items: center; gap: var(--space-2); min-width: 0; color: var(--color-accent-primary); font: var(--font-weight-light) var(--font-size-16)/var(--font-line-height-24) var(--font-family-sans); }
/* The word of the kind is the first to go, and after that a name ends in dots. Its sign and the number always stay. */
.nk-fs__kind { flex: 0 0 auto; }
.nk-fs--short .nk-fs__kind > span { display: none; }
.nk-fs__says > span:last-child:not(.nk-fg) { overflow: hidden; text-overflow: ellipsis; }
.nk-fs__says > svg { flex: 0 0 auto; display: block; width: var(--icon-lg); height: var(--icon-lg); }
.nk-fs__says .nk-fg--picture { --nk-fg-size: ${ART}px; }
.nk-fs__says .nk-fg { font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
.nk-fs__all { color: var(--color-on-chrome); }
.nk-fs__all > svg { color: var(--color-on-chrome-muted); }
.nk-fs__signs { flex: 0 0 auto; display: flex; gap: ${BETWEEN_SIGNS}px; }
.nk-fs__cross { flex: 0 0 auto; display: grid; place-items: center; width: ${CROSS}px; height: ${CROSS}px; margin-inline-start: -${BEFORE_CROSS}px; color: var(--color-on-chrome-muted); }
`;

/** Everything: four squares. */
export const ALL_SIGN = (
  <NockerlIcon size="lg" strokeWidth={1.5}>
    <rect width="7" height="7" x="3" y="3" rx="1" />
    <rect width="7" height="7" x="14" y="3" rx="1" />
    <rect width="7" height="7" x="14" y="14" rx="1" />
    <rect width="7" height="7" x="3" y="14" rx="1" />
  </NockerlIcon>
);

/** All projects of a group: three layers. Lucide: layers. */
const GROUP_SIGN = (
  <NockerlIcon size="lg" strokeWidth={1.5}>
    <path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z" />
    <path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12" />
    <path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17" />
  </NockerlIcon>
);

const SLIDES: KeyframeAnimationOptions = { duration: 280, easing: 'cubic-bezier(.2, .8, .2, 1)' };
const COMES: KeyframeAnimationOptions = { duration: 240, delay: 60, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards' };
const ROLLS_OUT: KeyframeAnimationOptions = { duration: 150, easing: 'ease-in', fill: 'forwards' };
const ROLLS_IN: KeyframeAnimationOptions = { duration: 260, delay: 70, easing: 'cubic-bezier(.2, .9, .2, 1.1)', fill: 'backwards' };
/** So much of its height the number goes up or down. */
const ROLLS = 62;

const canMove = (one: HTMLElement): boolean => typeof one.animate === 'function' && !wantsLessMotion();

/** Its figures roll up when there are more, and down when there are fewer. */
function Count({ count }: { count: number }) {
  const own = useRef<HTMLSpanElement>(null);
  const was = useRef(count);
  useLayoutEffect(() => {
    const [old, now] = [was.current, own.current!];
    was.current = count;
    if (old === count || !canMove(now)) return;
    const way = count > old ? 1 : -1;
    const gone = document.createElement('span');
    gone.textContent = `${old}`;
    now.after(gone);
    const remove = (): void => gone.remove();
    gone.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(${-ROLLS * way}%)`, opacity: 0 }], ROLLS_OUT).finished.then(remove, remove);
    now.animate([{ transform: `translateY(${ROLLS * way}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], ROLLS_IN);
  }, [count]);
  return (
    <b className="nk-fs__count" data-stays="">
      <span ref={own}>{count}</span>
    </b>
  );
}

export function FilterSum({ count, kind, group, projects, hasCross, most, ref }: FilterSumProps) {
  const own = useRef<HTMLDivElement>(null);
  /** Where each thing on it was the last time, beside its middle. */
  const places = useRef(new Map<Element, number>());
  const [one] = projects;
  const who = group?.id ?? projects.map(({ id }) => id).join('\n');

  // Is there room for the word of the kind? Then everything goes to its place.
  useLayoutEffect(() => {
    const all = own.current!;
    all.classList.remove('nk-fs--short');
    all.style.maxWidth = 'none';
    if (most !== undefined && all.offsetWidth > most) all.classList.add('nk-fs--short');
    all.style.maxWidth = most === undefined ? '' : `${most}px`;
    const half = all.offsetWidth / 2;
    const before = places.current;
    places.current = new Map();
    for (const part of all.querySelectorAll<HTMLElement>('[data-stays]')) {
      const [was, now] = [before.get(part), part.offsetLeft - half];
      places.current.set(part, now);
      if (before.size === 0 || !canMove(part)) continue;
      if (was === undefined) part.animate([{ opacity: 0, transform: `translateY(${COMES_FROM}px)` }, { opacity: 1, transform: 'none' }], COMES);
      else if (Math.abs(was - now) > 0.5) {
        // Whoever is still on his way goes on from where he is.
        const from = was + (parseFloat(getComputedStyle(part).translate) || 0) - now;
        part.animate([{ translate: `${from}px 0` }, { translate: '0 0' }], SLIDES);
      }
    }
  }, [count, kind?.id, kind?.label, who, one?.calls, group?.label, hasCross, most]);

  return (
    <div className={hasCross ? 'nk-fs nk-fs--cross' : 'nk-fs'} ref={(element) => {
      own.current = element;
      if (typeof ref === 'function') ref(element);
      else if (ref) ref.current = element;
    }}>
      <Count count={count} />
      {!kind && !one && !group && (
        <span key="all" className="nk-fs__says nk-fs__all" data-stays="">
          {ALL_SIGN}
          <span>All</span>
        </span>
      )}
      {kind && (
        <span key={`kind:${kind.id}`} className="nk-fs__says nk-fs__kind" data-stays="">
          {kind.icon}
          <span>{kind.label}</span>
        </span>
      )}
      {group && (
        <span key={`group:${group.id}`} className="nk-fs__says" data-stays="">
          {GROUP_SIGN}
          <span>{group.label}</span>
        </span>
      )}
      {!group && one && (
        <span key={projects.length > 1 ? 'some' : `project:${one.id}`} className="nk-fs__says" data-stays="">
          {projects.length > 1 ? (
            <span className="nk-fs__signs">
              {projects.slice(0, SIGNS).map((project) => (
                <FilterSign key={project.id} project={project} />
              ))}
            </span>
          ) : (
            <FilterSign project={one} />
          )}
          {projects.length === 1 && <span>{one.calls}</span>}
          {projects.length > SIGNS && <span>+{projects.length - SIGNS}</span>}
        </span>
      )}
      {hasCross && (
        <span key="cross" className="nk-fs__cross" data-stays="">
          <NockerlIcon name="x" size="lg" strokeWidth={1.5} />
        </span>
      )}
      <ComponentStyles name="filter-sum" css={FILTER_SUM_STYLES} />
    </div>
  );
}

/** Nothing of an app can go in here, apart from the signs of its kinds. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default FilterSum;
