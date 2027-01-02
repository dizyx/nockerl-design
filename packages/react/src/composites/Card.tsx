/**
 * NockerlCard is the lifted container for one thing on a page, or an area with a heading of its own.
 *
 * Without a `title`, it is the raised ground with 16px corners (matching NockerlSurface). With a `title`,
 * it gains a head (optional sunken 32px icon, single-line heading, optional soft count badge, smaller
 * muted note, trailing actions) and 12px corners. An optional `foot` sits at the bottom, one step lighter,
 * pinned to the lower edge when the card stretches in a grid.
 *
 * When `expandable`, the whole head toggles the content and foot using the shared spring unfold
 * (`useUnfolds`), keeping buttons in `actions` independently clickable. Closed, the hairline below the head
 * disappears and the content is removed from the DOM, keyboard, and screen reader tree.
 *
 * With `href` or `onSelect`, the whole card acts as one link or button (lifting on hover and pressing in
 * on active), while interactive controls inside the card remain independently clickable.
 */
import { forwardRef, useId, useState } from 'react';
import type { HTMLAttributes, MouseEvent, ReactNode } from 'react';
import { isPlainClick, LINK_AS_BUTTON, type LinkAttributes } from '../asLink.js';
import { ComponentStyles } from '../ComponentStyles.js';
import { assertComposeChildren, type ComposeContract } from '../compose-contract.js';
import { dropShadow } from '../dropShadow.js';
import { isFilled } from '../isFilled.js';
import { cutOff } from '../oneLine.js';
import { NockerlBadge } from '../primitives/Badge.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { InsetIcon } from '../primitives/InsetIcon.js';
import { NockerlSurface, type NockerlSurfaceLevel } from '../primitives/Surface.js';
import { useUnfolds } from '../unfolds.js';

export type NockerlCardHeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

export interface NockerlCardProps
  extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'onSelect' | 'children'>, LinkAttributes {
  /** Heading of the card. With a title, the card gets a head and corners of 12; without one, corners of 16. */
  title?: ReactNode;
  /** Heading level for screen readers. Defaults to 3. */
  headingLevel?: NockerlCardHeadingLevel | undefined;
  /** A smaller, muted line below the title. */
  note?: ReactNode;
  /** A sign in the head, drawn round and sunken (32px, glyph 16px). A screen reader does not hear it. */
  icon?: ReactNode;
  /** A number shown as a soft NockerlBadge right behind the title. */
  count?: number | undefined;
  /** Controls at the end of the head. Still pressed on their own when the card is expandable or clickable. */
  actions?: ReactNode;
  /** A row at the bottom, one step lighter. Words take the room that is left, and buttons stand at its end. */
  foot?: ReactNode;
  /** Removes the 16px padding around the content so rows, tables, or pictures reach the card's clipped edges. */
  flush?: boolean | undefined;
  /** Makes the whole head open and close the card, with a rotating arrow at its end. */
  expandable?: boolean | undefined;
  /** Whether an expandable card is open (controlled). */
  expanded?: boolean | undefined;
  /** Whether an expandable card starts open (uncontrolled). Defaults to false. */
  defaultExpanded?: boolean | undefined;
  /** Called when an expandable card is opened or closed. */
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
  /** Where the whole card leads. Renders a real link; with `onSelect`, a plain click calls `onSelect` instead, for a router. */
  href?: string | undefined;
  /** Called on a click on the whole card (or a plain click on an `href` card). Ignored when `expandable`. */
  onSelect?: (() => void) | undefined;
  /** Accessible name for a clickable or link card, especially when it has no `title`. */
  ariaLabel?: string | undefined;
  /** Elevation rung from 1 to 4. Defaults to 2. */
  level?: NockerlSurfaceLevel | undefined;
  /** Leaves out the thin line around the card. */
  flat?: boolean | undefined;
  /** What stands in the card, in letters of 14 unless it says something else. */
  children?: ReactNode;
}

/** Interactive elements inside a clickable card that must stay independently pressable above the stretched trigger. */
const INNER_CONTROLS = 'a, button, input, select, textarea, label, summary, [role="button"], [role="link"], [tabindex]';
/** Non-button direct children of the foot receive the remaining width; buttons sit at the end. */
const FOOT_CONTROLS = 'button, a, .nk-btn, .nk-ico, .nk-link, [role="button"], [role="link"]';
/** The chevron at the end of an expandable head, in pixels. */
const CHEVRON_SIZE = 18;

export const NOCKERL_CARD_STYLES = `
.nk-card.nk-surface { position: relative; isolation: isolate; display: flex; flex-direction: column; min-width: 0; overflow: hidden; color: var(--color-on-card);
  font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); }
/* Flat keeps the 1px border box transparent so layout and alignment stay unchanged beside bordered cards. */
.nk-card.nk-surface--flat { border: var(--space-px) solid transparent; }

/* Pressable / link card: lifts on hover, settles on press, outline ring on focus-visible. */
.nk-card--press.nk-surface { cursor: pointer; transition: transform .14s var(--motion-easing-standard), box-shadow .14s, filter .14s; }
.nk-card--press.nk-surface:hover:not(:has(:is(${INNER_CONTROLS}):not(.nk-card__cover):hover)) { transform: translateY(-2px); filter: brightness(1.04); box-shadow: ${dropShadow('level3')}, var(--nk-surface-sheen); }
.nk-card--press.nk-surface:active:not(:has(:is(${INNER_CONTROLS}):not(.nk-card__cover):active)) { transform: translateY(0) scale(.992); filter: brightness(.98); box-shadow: ${dropShadow('level1')}, var(--nk-surface-sheen); }
.nk-card--press.nk-surface:has(.nk-card__cover:focus-visible) { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-px); }
.nk-card__cover { ${LINK_AS_BUTTON} appearance: none; -webkit-appearance: none; display: block; max-width: 100%; margin: 0; padding: 0; border: 0; background: transparent; font: inherit; color: inherit; text-align: start; cursor: pointer; }
.nk-card__cover::after { content: ""; position: absolute; inset: 0; z-index: 1; }
.nk-card__bare-wrap { display: contents; }
.nk-card__cover--bare { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; }
.nk-card__cover--bare::after { content: none; }
.nk-card__cover:focus-visible { outline: none; }
.nk-card--press :is(${INNER_CONTROLS}):not(.nk-card__cover) { position: relative; z-index: 2; }

/* Head: icon, title (+ optional soft count badge) + note, trailing actions (+ chevron). */
.nk-card__head { box-sizing: border-box; flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2) var(--space-3); padding: var(--space-3) var(--space-4); min-height: calc(var(--space-12) + var(--space-2)); }
.nk-card__lead { flex: 1 1 min(8.5rem, calc(100% - var(--space-10))); min-width: 0; display: flex; align-items: center; gap: var(--space-3); }
.nk-card__titles { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: var(--space-0-5); }
.nk-card__title-row { display: flex; align-items: center; gap: var(--space-2); min-width: 0; }
.nk-card__title-row > .nk-badge { flex: none; }
.nk-card__title { flex: 0 1 auto; min-width: 0; margin: 0; font-size: var(--font-size-14); font-weight: var(--font-weight-label); line-height: var(--font-line-height-20); color: var(--color-on-card); }
.nk-card__title-text { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.nk-card__note { margin: 0; font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.nk-card__end { flex: 0 0 auto; margin-inline-start: auto; max-width: 100%; display: inline-flex; align-items: center; gap: var(--space-2); }
.nk-card__actions { position: relative; z-index: 2; flex: 0 0 auto; display: inline-flex; flex-wrap: wrap; align-items: center; gap: var(--space-1); }
:is(.nk-card--press, .nk-card__head--expandable) .nk-card__actions { pointer-events: none; }
:is(.nk-card--press, .nk-card__head--expandable) .nk-card__actions :is(${INNER_CONTROLS}) { pointer-events: auto; }

/* Expandable head: button inside the heading spans the full head; actions sit above it. */
.nk-card__head--expandable { position: relative; cursor: pointer; }
.nk-card__head--expandable:has(.nk-card__toggle:focus-visible) { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(var(--space-px) * -2); }
.nk-card__toggle { appearance: none; -webkit-appearance: none; display: block; max-width: 100%; margin: 0; padding: 0; border: 0; background: transparent; font: inherit; color: inherit; text-align: start; cursor: pointer; }
.nk-card__toggle::after { content: ""; position: absolute; inset: 0; z-index: 1; }
.nk-card__toggle:focus-visible { outline: none; }
.nk-card__chev { flex: none; display: inline-flex; color: var(--color-on-card-muted); transition: transform .2s var(--motion-easing-standard), color .12s; }
.nk-card__chev svg { display: block; width: ${CHEVRON_SIZE}px; height: ${CHEVRON_SIZE}px; }
.nk-card__chev--open { transform: rotate(180deg); color: var(--color-on-card); }

/* Content & unfold wrapper: hairline lives at the top of the panel so a closed card has none. */
.nk-card__panel { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
.nk-card__panel--lined { box-sizing: border-box; border-top: var(--space-px) solid var(--color-card-hairline); }
.nk-card__body { box-sizing: border-box; flex: 1 1 auto; min-width: 0; padding: var(--space-4); }
.nk-card__body--flush { padding: 0; }
:where(.nk-card__body > p) { margin: 0; }
:where(.nk-card__body > p + p) { margin-top: var(--space-3); }

/* Foot: one step lighter, words fill the left room, buttons sit at the end. */
.nk-card__foot { box-sizing: border-box; flex: none; display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: var(--space-2); padding: var(--space-3) var(--space-4); background: var(--color-card-surface2); font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted); }
.nk-card__body + .nk-card__foot { border-top: var(--space-px) solid var(--color-card-hairline); }
.nk-card__foot > :not(${FOOT_CONTROLS}) { flex: 1 1 6rem; min-width: 0; margin: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

@media (prefers-reduced-motion: reduce) {
  .nk-card--press.nk-surface, .nk-card__chev { transition: none; }
}
`;

/** Shows full text in a native tooltip when the head title or note is truncated. */
function showsCut(head: HTMLElement): void {
  const cut = [...head.querySelectorAll('.nk-card__title-text, .nk-card__note')]
    .filter((one) => cutOff(one))
    .map((one) => one.textContent);
  if (cut.length > 0) head.title = cut.join('\n');
  else head.removeAttribute('title');
}

/**
 * A lifted Nockerl card, with optional head, foot, disclosure, and link/button behavior.
 *
 * @example
 * <NockerlCard title="Session settings" note="garden · main" count={3}>
 *   <p>Content</p>
 * </NockerlCard>
 */
export const NockerlCard = forwardRef<HTMLElement, NockerlCardProps>(function NockerlCard({
  title,
  headingLevel = 3,
  note,
  icon,
  count,
  actions,
  foot,
  flush = false,
  expandable = false,
  expanded,
  defaultExpanded = false,
  onExpandedChange,
  href,
  target,
  rel,
  download,
  onSelect,
  ariaLabel,
  level = 2,
  flat = false,
  className,
  children,
  ...rest
}, ref) {
  assertComposeChildren('NockerlCard', '*', children);
  assertComposeChildren('NockerlCard', '*', actions, 'actions');
  assertComposeChildren('NockerlCard', '*', foot, 'foot');

  const reactId = useId();
  const bodyId = `nk-card-body-${reactId}`;
  const hasHead = isFilled(title);
  const hasNote = isFilled(note);
  const hasIcon = isFilled(icon);
  const hasActions = isFilled(actions);
  const canExpand = expandable && hasHead;

  const [ownOpen, setOwnOpen] = useState(defaultExpanded);
  const open = !canExpand || (expanded ?? ownOpen);
  const toggle = (): void => {
    const next = !open;
    if (expanded === undefined) setOwnOpen(next);
    onExpandedChange?.(next);
  };

  // While spring-unfolding, keep flex: none so height strictly follows the spring; at rest, let it stretch in a grid.
  const { there, box } = useUnfolds<HTMLDivElement>(open, {
    can: canExpand,
    along: (el, at) => {
      if (at === undefined) el.style.removeProperty('flex');
      else el.style.flex = 'none';
    },
  });

  const isLink = !canExpand && href !== undefined;
  const isButton = !canExpand && !isLink && onSelect !== undefined;
  const isPressable = isLink || isButton;

  const handleCardClick = (event: MouseEvent<HTMLElement>): void => {
    if (!onSelect || (isLink && !isPlainClick(event))) return;
    if (isLink) event.preventDefault();
    onSelect();
  };

  const Heading = `h${headingLevel}` as const;
  const hasBody = isFilled(children);
  const hasFoot = isFilled(foot);
  const hasPanel = hasBody || hasFoot;
  const footContent = typeof foot === 'string' || typeof foot === 'number' ? <span>{foot}</span> : foot;

  const titleInner = <span className="nk-card__title-text">{title}</span>;
  const headingContent = canExpand ? (
    <button
      type="button"
      className="nk-card__toggle"
      aria-expanded={open}
      aria-controls={there ? bodyId : undefined}
      onClick={toggle}
    >
      {titleInner}
    </button>
  ) : isLink ? (
    <a
      className="nk-card__cover"
      href={href}
      target={target}
      rel={rel}
      download={download}
      aria-label={ariaLabel}
      onClick={handleCardClick}
    >
      {titleInner}
    </a>
  ) : isButton ? (
    <button type="button" className="nk-card__cover" aria-label={ariaLabel} onClick={handleCardClick}>
      {titleInner}
    </button>
  ) : (
    titleInner
  );

  const panelBody = (
    <>
      {hasBody && <div className={flush ? 'nk-card__body nk-card__body--flush' : 'nk-card__body'}>{children}</div>}
      {hasFoot && <div className="nk-card__foot">{footContent}</div>}
    </>
  );

  return (
    <NockerlSurface
      {...rest}
      ref={ref}
      variant={hasHead ? 'panel' : 'card'}
      level={level}
      flat={flat}
      className={['nk-card', isPressable ? 'nk-card--press' : '', className].filter(Boolean).join(' ')}
    >
      {!hasHead && isPressable && (
        <span className="nk-card__bare-wrap">
          {isLink ? (
            <a
              className="nk-card__cover nk-card__cover--bare"
              href={href}
              target={target}
              rel={rel}
              download={download}
              aria-label={ariaLabel}
              aria-labelledby={ariaLabel ? undefined : bodyId}
              onClick={handleCardClick}
            />
          ) : (
            <button
              type="button"
              className="nk-card__cover nk-card__cover--bare"
              aria-label={ariaLabel}
              aria-labelledby={ariaLabel ? undefined : bodyId}
              onClick={handleCardClick}
            />
          )}
        </span>
      )}

      {hasHead && (
        <div
          className={['nk-card__head', canExpand ? 'nk-card__head--expandable' : ''].filter(Boolean).join(' ')}
          onPointerEnter={(event) => showsCut(event.currentTarget)}
        >
          <div className="nk-card__lead">
            {hasIcon && <InsetIcon size={32}>{icon}</InsetIcon>}
            <div className="nk-card__titles">
              <div className="nk-card__title-row">
                <Heading className="nk-card__title">{headingContent}</Heading>
                {count !== undefined && (
                  <NockerlBadge count={count} max={Infinity} variant="soft" tone="neutral" ariaLabel={`${count}`} />
                )}
              </div>
              {hasNote && <div className="nk-card__note">{note}</div>}
            </div>
          </div>
          {(hasActions || canExpand) && (
            <div className="nk-card__end">
              {hasActions && <div className="nk-card__actions">{actions}</div>}
              {canExpand && (
                <span className={`nk-card__chev${open ? ' nk-card__chev--open' : ''}`} aria-hidden="true">
                  <NockerlIcon name="chevronDown" />
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {hasPanel && canExpand ? (
        there && (
          <div
            ref={box}
            id={bodyId}
            inert={!open}
            className="nk-card__panel nk-card__panel--lined"
          >
            {panelBody}
          </div>
        )
      ) : hasPanel ? (
        <div id={bodyId} className={['nk-card__panel', hasHead ? 'nk-card__panel--lined' : ''].filter(Boolean).join(' ')}>
          {panelBody}
        </div>
      ) : null}

      <ComponentStyles name="card" css={NOCKERL_CARD_STYLES} />
    </NockerlSurface>
  );
});

/** CONTAINER: generic lifted card wrapping any design content in its body, actions, and foot. OWNS button and a for its toggle/link trigger. */
export const compose = {
  slots: {
    default: { accepts: '*' },
    actions: { accepts: '*' },
    foot: { accepts: '*' },
  },
  owns: ['button', 'a'],
} satisfies ComposeContract;

export default NockerlCard;
