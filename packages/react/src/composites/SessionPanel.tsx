/**
 * NockerlSessionPanel is the frame inside the session pill when it opens: the large session name, an optional first
 * choice (below the head on narrow panels, inside the head at 600 and wider), an optional trailing label, a round
 * start button, and a scrollable page area that moves smoothly between named pages.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, ReactNode } from 'react';
import { useSessionPanelFoot } from '../behaviors/useSessionPanelFoot.js';
import { useSessionPanelPages } from '../behaviors/useSessionPanelPages.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { endsAWord } from '../composing.js';
import { isEscape, spendEscape } from '../layers.js';
import { hasRing } from '../opening.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { PANEL_WIDE } from '../sessionPanelMovement.js';

/** Width of the choice slot when it sits in the head from 600 on. */
const CHOICE_WIDE = 400;
/** Size of the muted pencil icon behind an existing session's name. */
const PENCIL_SIZE = 17;

// Lucide: arrow-right, pencil.
const ARROW_RIGHT = <NockerlIcon path="M5 12h14m-7-7 7 7-7 7" />;
const PENCIL_ICON = (
  <NockerlIcon
    strokeWidth={1.6}
    path="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497zM15 5l4 4"
  />
);

export const NOCKERL_SESSION_PANEL_STYLES = `
.nk-spn {
  container: nk-session-panel / inline-size; box-sizing: border-box; display: flex; flex-direction: column; flex: 1 1 auto; width: 100%; min-height: 0;
  color: var(--color-on-chrome); font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans);
}
.nk-spn:focus { outline: none; }

/* The head stays fixed when the page below scrolls. Below 600, choice wraps onto a full-width second row. */
.nk-spn__head {
  box-sizing: border-box; flex: 0 0 auto; display: flex; flex-wrap: wrap; align-items: center;
  column-gap: var(--space-3); row-gap: calc(var(--space-3) + var(--space-0-5));
  padding: calc(var(--space-2) + var(--space-0-5)) calc(var(--space-3) + var(--space-0-5)) 0;
}
.nk-spn__title {
  box-sizing: border-box; order: 1; flex: 1 1 0; min-width: 0; min-height: var(--space-12);
  display: flex; align-items: center; padding-inline-start: var(--space-1);
}
.nk-spn__name {
  min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font: var(--font-weight-extralight) var(--font-size-28)/var(--font-line-height-36) var(--font-family-sans); color: var(--color-on-chrome);
}
.nk-spn__title--editable .nk-spn__name { cursor: text; }
.nk-spn__pencil {
  box-sizing: border-box; flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center;
  margin-inline-start: var(--space-2); padding: var(--space-1); border: 0; border-radius: var(--radius-small);
  background: transparent; color: var(--color-on-chrome-muted); cursor: pointer;
  transition: color .12s var(--motion-easing-standard), background-color .12s var(--motion-easing-standard);
}
.nk-spn__pencil:hover { color: var(--color-on-chrome); background: color-mix(in srgb, var(--color-on-chrome) 6%, transparent); }
.nk-spn__pencil:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
.nk-spn__pencil svg { display: block; width: ${PENCIL_SIZE}px; height: ${PENCIL_SIZE}px; }

.nk-spn__input {
  box-sizing: border-box; width: 100%; min-width: 0; margin: 0; padding: 0; border: 0; outline: 0; background: transparent;
  font: var(--font-weight-extralight) var(--font-size-28)/var(--font-line-height-36) var(--font-family-sans);
  color: var(--color-on-chrome); caret-color: var(--color-accent-primary);
}
.nk-spn__input::placeholder { color: var(--color-on-chrome-muted); }
.nk-spn__input::selection { background: var(--color-accent-primary-soft); color: var(--color-on-chrome); }

.nk-spn__trailing { box-sizing: border-box; order: 2; flex: 0 0 auto; display: flex; align-items: center; }
.nk-spn__choice { box-sizing: border-box; order: 4; flex: 0 0 100%; width: 100%; min-width: 0; }

/* The one filled round button (48). Off: hairline in place of the fill and muted arrow. */
.nk-spn__start {
  box-sizing: border-box; order: 3; flex: 0 0 auto; display: grid; place-items: center;
  width: var(--space-12); height: var(--space-12); margin: 0; padding: 0;
  border: var(--space-px) solid transparent; border-radius: var(--radius-pill);
  background: var(--color-accent-primary); color: var(--color-on-accent);
  box-shadow: inset 0 var(--space-px) 0 color-mix(in srgb, var(--color-core-white) 28%, transparent);
  cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent;
  transition: filter .12s var(--motion-easing-standard), transform .12s var(--motion-easing-standard), background-color .16s var(--motion-easing-standard), border-color .16s var(--motion-easing-standard), color .16s var(--motion-easing-standard);
}
.nk-spn__start svg { display: block; width: var(--icon-xl); height: var(--icon-xl); }
.nk-spn__start:hover:not(:disabled) { filter: brightness(1.06); }
.nk-spn__start:active:not(:disabled) { transform: scale(.94); filter: brightness(.92); }
.nk-spn__start:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
.nk-spn__start:disabled {
  border-color: var(--color-chrome-hairline); background: none; color: var(--color-on-chrome-muted); box-shadow: none; cursor: not-allowed;
}

/* The scrollable page area. Padding lives inside so focus rings are never clipped. */
.nk-spn__body { box-sizing: border-box; flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; }
.nk-spn__body--foot { scroll-padding-bottom: calc(var(--nk-spn-foot-h, calc(var(--space-12) + var(--space-6))) + var(--space-2)); }
.nk-spn__stage { box-sizing: border-box; position: relative; }
.nk-spn__page {
  box-sizing: border-box; display: flex; flex-direction: column;
  gap: calc(var(--space-3) + var(--space-0-5)); padding: calc(var(--space-3) + var(--space-0-5));
}
.nk-spn__page--foot { padding-bottom: 0; }
.nk-spn__page:focus { outline: none; }
.nk-spn__page > p { margin: 0; }
.nk-spn__page--leaving { position: absolute; inset: 0 0 auto 0; pointer-events: none; }
.nk-spn__page--entering { position: absolute; inset: 0 0 auto 0; }
.nk-spn__foot {
  box-sizing: border-box; position: sticky; bottom: 0; z-index: 1;
  display: flex; align-items: center; justify-content: space-between; gap: var(--space-3);
  margin: 0 calc(-1 * (var(--space-3) + var(--space-0-5)));
  padding: var(--space-2) calc(var(--space-3) + var(--space-0-5)) calc(var(--space-3) + var(--space-0-5));
  background: var(--color-chrome-surface);
}
.nk-spn__foot:not(:first-child) { margin-top: calc(-1 * var(--space-2)); }
.nk-spn__foot-start { flex: 1 1 auto; min-width: 0; display: flex; align-items: center; }
.nk-spn__foot .nk-spn__start { order: 0; }

@container nk-session-panel (width >= ${PANEL_WIDE}px) {
  .nk-spn__head { flex-wrap: nowrap; gap: var(--space-5); padding: var(--space-3) var(--space-5) 0; }
  .nk-spn__choice { order: 2; flex: 0 0 ${CHOICE_WIDE}px; width: ${CHOICE_WIDE}px; }
  .nk-spn__trailing { order: 3; }
  .nk-spn__start { order: 4; }
  .nk-spn__page { gap: var(--space-4); padding: var(--space-4) var(--space-5) var(--space-5); }
  .nk-spn__page--foot { padding-bottom: 0; }
  .nk-spn__foot { margin-inline: calc(-1 * var(--space-5)); padding: var(--space-2) var(--space-5) var(--space-5); }
}

@media (prefers-reduced-motion: reduce) {
  .nk-spn__pencil, .nk-spn__start { transition: none; }
}
`;

export interface NockerlSessionPanelProps {
  /** The name of the session, shown large in the head. */
  title: string;
  /** Called when the name changes. Without it, the name cannot be edited. */
  onTitleChange?: ((title: string) => void) | undefined;
  /** When true, the name is an input from the start, with the proposal selected for immediate replacement. */
  isNew?: boolean | undefined;
  /** The first choice, like the harness of a new session. Stands below the head on narrow panels and in the head from 600 on. */
  choice?: ReactNode;
  /** Short content at the end of the head, like the harness of an existing session. */
  trailing?: ReactNode;
  /** Shows the round filled start button and runs when it is pressed, or on Enter in a new session name. */
  onStart?: (() => void) | undefined;
  /** Disables the start button, replacing its fill with a hairline and muting the arrow. */
  startDisabled?: boolean | undefined;
  /** Accessible name for the start button. Defaults to "Start" followed by the session name. */
  startLabel?: string | undefined;
  /** Identifies the current page. When this changes, the frame transitions smoothly to the new content. */
  page?: string | undefined;
  /** Stands at the start of a last line of the page, with the start button at its end instead of in the head. */
  foot?: ReactNode;
  /** What stands on the current page. */
  children?: ReactNode;
  /** Extra class on the panel section. */
  className?: string | undefined;
  /** Inline style on the panel section. */
  style?: CSSProperties | undefined;
}

const hasMouse = (): boolean => typeof window !== 'undefined' && !window.matchMedia?.('(hover: none)').matches;

export function NockerlSessionPanel({
  title,
  onTitleChange,
  isNew = false,
  choice,
  trailing,
  onStart,
  startDisabled = false,
  startLabel,
  page,
  foot,
  children,
  className,
  style,
}: NockerlSessionPanelProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLDivElement>(null);
  const leavingRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pencilRef = useRef<HTMLButtonElement>(null);

  // Rename state for an existing session (!isNew).
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);
  const cancelledRef = useRef(false);
  const returnFocusRef = useRef(false);
  const wasEditingRef = useRef(false);

  // Cancel editing if isNew turns on.
  if (isNew && editing) setEditing(false);

  // Focus + select behavior for a new session input.
  const selectedNewRef = useRef(false);
  const justSelectedTapRef = useRef(false);
  useEffect(() => {
    if (!isNew || !onTitleChange) return;
    selectedNewRef.current = false;
    if (!hasMouse()) return;
    const input = inputRef.current;
    const section = sectionRef.current;
    if (!input || !section || section.closest('[inert]')) return;
    if (!section.contains(document.activeElement)) {
      input.focus({ preventScroll: true });
      input.select();
    }
    selectedNewRef.current = true;
  }, [isNew, onTitleChange]);

  // Focus + select when entering rename on an existing session, and restore focus to pencil when exiting.
  useLayoutEffect(() => {
    if (editing && !wasEditingRef.current) {
      const input = inputRef.current;
      if (input) {
        input.focus({ preventScroll: true });
        input.select();
      }
    } else if (!editing && wasEditingRef.current && returnFocusRef.current) {
      returnFocusRef.current = false;
      pencilRef.current?.focus({ preventScroll: true, focusVisible: true });
    }
    wasEditingRef.current = editing;
  }, [editing]);

  const beginEdit = (): void => {
    if (!onTitleChange) return;
    cancelledRef.current = false;
    setDraft(title);
    setEditing(true);
  };

  const commitEdit = (): void => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      return;
    }
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed.length > 0 && trimmed !== title) onTitleChange?.(trimmed);
  };

  const onEditKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter' && !endsAWord(e.nativeEvent)) {
      e.preventDefault();
      returnFocusRef.current = hasRing(e.currentTarget);
      commitEdit();
    } else if (isEscape(e.nativeEvent)) {
      spendEscape(e);
      spendEscape(e.nativeEvent);
      cancelledRef.current = true;
      returnFocusRef.current = true;
      setDraft(title);
      setEditing(false);
    }
  };

  const onNewFocus = (): void => {
    if (selectedNewRef.current) return;
    selectedNewRef.current = true;
    justSelectedTapRef.current = true;
    inputRef.current?.select();
  };

  const onNewMouseUp = (e: ReactMouseEvent<HTMLInputElement>): void => {
    if (!justSelectedTapRef.current) return;
    justSelectedTapRef.current = false;
    e.preventDefault();
  };

  const onNewKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter' && !endsAWord(e.nativeEvent)) {
      e.preventDefault();
      if (onStart && !startDisabled) onStart();
    }
  };

  const hasFoot = foot !== undefined && foot !== null && foot !== false;
  const resolvedStartLabel = startLabel ?? (title.trim() ? `Start ${title.trim()}` : 'Start');
  const startButton = onStart ? (
    <button
      type="button"
      className="nk-spn__start"
      aria-label={resolvedStartLabel}
      disabled={startDisabled}
      onClick={startDisabled ? undefined : onStart}
    >
      {ARROW_RIGHT}
    </button>
  ) : null;

  const pageBody = (
    <>
      {children}
      {hasFoot && (
        <div className="nk-spn__foot">
          <div className="nk-spn__foot-start">{foot}</div>
          {startButton}
        </div>
      )}
    </>
  );

  const { visitId, leaving, isTransitioning } = useSessionPanelPages({
    page,
    children: pageBody,
    hasFoot,
    bodyRef,
    stageRef,
    currentRef,
    leavingRef,
  });

  useSessionPanelFoot({ hasFoot, visitId, bodyRef, currentRef });

  const currentPageClass = ['nk-spn__page', hasFoot && 'nk-spn__page--foot', isTransitioning && 'nk-spn__page--entering']
    .filter(Boolean)
    .join(' ');
  const leavingPageClass = leaving?.hasFoot
    ? 'nk-spn__page nk-spn__page--foot nk-spn__page--leaving'
    : 'nk-spn__page nk-spn__page--leaving';

  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      className={className ? `nk-spn ${className}` : 'nk-spn'}
      style={style}
      aria-label={title || 'Session'}
    >
      <div className="nk-spn__head">
        <div className={`nk-spn__title${!isNew && !editing && onTitleChange ? ' nk-spn__title--editable' : ''}`}>
          {isNew && onTitleChange ? (
            <input
              ref={inputRef}
              type="text"
              className="nk-spn__input"
              aria-label="Session name"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              onFocus={onNewFocus}
              onMouseUp={onNewMouseUp}
              onKeyDown={onNewKeyDown}
            />
          ) : editing ? (
            <input
              ref={inputRef}
              type="text"
              className="nk-spn__input"
              aria-label="Session name"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitEdit}
              onKeyDown={onEditKeyDown}
            />
          ) : (
            <>
              <span className="nk-spn__name" onClick={onTitleChange ? beginEdit : undefined}>
                {title}
              </span>
              {onTitleChange && (
                <button ref={pencilRef} type="button" className="nk-spn__pencil" aria-label="Rename" onClick={beginEdit}>
                  {PENCIL_ICON}
                </button>
              )}
            </>
          )}
        </div>
        {choice && <div className="nk-spn__choice">{choice}</div>}
        {trailing && <div className="nk-spn__trailing">{trailing}</div>}
        {!hasFoot && startButton}
      </div>
      <div ref={bodyRef} className={hasFoot ? 'nk-spn__body nk-spn__body--foot' : 'nk-spn__body'}>
        <div ref={stageRef} className="nk-spn__stage">
          {leaving && (
            <div key={leaving.id} ref={leavingRef} className={leavingPageClass} data-page-state="leaving" inert>
              {leaving.node}
            </div>
          )}
          <div
            key={visitId}
            ref={currentRef}
            tabIndex={-1}
            className={currentPageClass}
            data-page-state={isTransitioning ? 'entering' : 'shown'}
          >
            {pageBody}
          </div>
        </div>
      </div>
      <ComponentStyles name="session-panel" css={NOCKERL_SESSION_PANEL_STYLES} />
    </section>
  );
}

/**
 * CONTAINER: renders the app's page content, optional first choice, optional trailing label, and optional foot line.
 * OWNS button and input: the transparent heading input, the inline rename pencil, and the round 48 start button
 * with a hairline disabled state.
 */
export const compose = {
  slots: { default: { accepts: '*' }, choice: { accepts: '*' }, trailing: { accepts: '*' }, foot: { accepts: '*' } },
  owns: ['button', 'input'],
} satisfies ComposeContract;

export default NockerlSessionPanel;
