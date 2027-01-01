/**
 * NockerlWindow is for something longer than a question: a form, a task to look at, a list to choose from. On a wide screen it stands in the middle, and on a
 * phone it comes from below, where somebody can pull it down again. A question with two answers is a NockerlDialog.
 *
 * The styles alone say where it stands. So when a phone is unfolded while it is open, it takes the other place at once, and every word in it stays, together with
 * the focus and the keyboard. Its head and its buttons never scroll away, and it stands above a keyboard on the screen.
 *
 * What it takes from others: the dark page, Escape and the focus from NockerlOverlay, its main button from the dialog, and the pull from the sheet.
 */
import { useId, useLayoutEffect, useMemo, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { NockerlOverlay, type NockerlOverlayRenderApi } from '../behaviors/Overlay.js';
import { useMainButton } from '../behaviors/useMainButton.js';
import { grip, usePullDown } from '../behaviors/usePullDown.js';
import type { ComposeContract } from '../compose-contract.js';
import { ComponentStyles } from '../ComponentStyles.js';
import { keyboardOver, pushedUp } from '../keyboard.js';
import { awake } from '../layers.js';
import { NockerlButton } from '../primitives/Button.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlIconButton } from '../primitives/IconButton.js';
import { NockerlSurface } from '../primitives/Surface.js';
import { watchSizes } from '../watchSizes.js';

export type NockerlWindowSize = 'md' | 'lg';

export interface NockerlWindowProps {
  /** Whether it is open. */
  open: boolean;
  /** What it is about, like "New task". A screen reader says it when the window opens. */
  title: string;
  /**
   * Called when somebody wants to close it: with the X, "Cancel", Escape, a click beside it, or by pulling it down on a phone. It closes when `open` is false.
   * What somebody has typed belongs to the app, so whoever opens it again can find his words.
   */
  onDismiss: () => void;
  /** The words on the main button. Without them there are no buttons, for something that somebody only looks at. */
  confirmLabel?: string | undefined;
  /** Called when somebody says yes: with the main button, with Enter in a field, or with Ctrl and Enter in one with several lines. */
  onConfirm?: (() => void) | undefined;
  /** Turns the main button off, and Enter with it, like for as long as a field is empty. */
  confirmDisabled?: boolean | undefined;
  /** Shows a turning ring on the main button, and nobody can press it again. All ways to close the window still call `onDismiss`. */
  loading?: boolean | undefined;
  /** Other words on the main button while it works, like "Creating…". With them, it has the same width in both states. */
  loadingText?: string | undefined;
  /** The words on the other button. `null` leaves it out. */
  cancelLabel?: string | null | undefined;
  /** How wide it gets in the middle: `md` is 512 pixels, for a form, and `lg` 768. On a phone it is always as wide as the screen. */
  size?: NockerlWindowSize | undefined;
  /** What somebody can do with the thing in it, like an "Edit". It stands beside the title, and on a phone below it when the title needs the room. */
  actions?: ReactNode | undefined;
  /** Leave it out, and the window lies above the whole page. With an element it stays inside of it. `null` shows nothing yet. */
  stage?: HTMLElement | null | undefined;
  /** What is in it, one thing below the other. When it has no room, it scrolls. */
  children: ReactNode;
}

/** Below this width of the screen it comes from below. */
const WIDE_FROM = 600;
/** And below this height, all of it scrolls. */
const HIGH_FROM = 240;

export const NOCKERL_WINDOW_STYLES = `
/* What one sees of the screen, without a keyboard on it. */
.nk-ov-wrap > .nk-win-room { position: absolute; inset: 0; pointer-events: none; container: nk-win / size; }
.nk-win.nk-surface { box-sizing: border-box; pointer-events: auto; position: absolute; inset: var(--space-6); margin: auto;
  max-width: var(--size-window-md); height: fit-content; max-height: calc(100% - 2 * var(--space-6)); display: flex; flex-direction: column;
  color: var(--color-on-card); background: linear-gradient(180deg, var(--color-card-surface2), var(--color-card-surface1));
  transform: scale(.94); opacity: 0; transition: transform .22s var(--motion-easing-standard), opacity .18s ease; }
.nk-win.nk-surface[data-size="lg"] { max-width: var(--size-window-lg); }
.nk-win.nk-surface[data-shown="true"] { transform: none; opacity: 1; }
/* The ring is for something that one can press. */
.nk-win:focus, .nk-win__body:focus { outline: none; }

.nk-win__grip, .nk-win__head, .nk-win__body, .nk-win__foot { box-sizing: border-box; }
.nk-win__grip { display: none; }
.nk-win__head { flex: none; display: flex; align-items: flex-start; gap: var(--space-2) var(--space-3); padding-block: var(--space-5) var(--space-2); padding-inline: var(--space-6) var(--space-5); }
.nk-win__title { flex: 1 1 auto; min-width: 0; margin: 0; font: var(--font-weight-light) var(--font-size-22)/var(--font-line-height-32) var(--font-family-sans); overflow-wrap: anywhere; }
.nk-win__actions { flex: none; display: flex; align-items: center; gap: var(--space-2); min-height: var(--font-line-height-32); }

/* Only the middle scrolls. Its lines are there as soon as something of it is behind the head, or behind the buttons. */
.nk-win__body { flex: 0 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scroll-padding-block: var(--space-2);
  padding: calc(var(--space-1) - var(--space-px)) var(--space-6) var(--space-4); border-block: var(--space-px) solid transparent; transition: border-color var(--motion-duration-fast) var(--motion-easing-standard); }
.nk-win__body[data-above] { border-top-color: var(--color-card-hairline); }
.nk-win__body[data-below]:not(.nk-win__body--last) { border-bottom-color: var(--color-card-hairline); }
.nk-win__body--last { padding-bottom: calc(var(--space-6) - var(--space-px)); }
.nk-win__in { display: flex; flex-direction: column; gap: var(--space-3); }
/* A row in the window begins where its title begins. Under the mouse, its ground reaches a little further. A card in it has rows as everywhere. */
.nk-win__in { --nk-li-inset: var(--space-0); --nk-li-reach: var(--space-3); --nk-li-corner: var(--radius-control); }
.nk-win__in .nk-surface { --nk-li-inset: initial; --nk-li-reach: initial; --nk-li-corner: initial; }
/* Rows lie close to each other and to what opens below them, also without a list around them. */
.nk-win__in > :is(.nk-li, .nk-li__body) + :is(.nk-li, .nk-li__body) { margin-top: calc(-1 * var(--space-3)); }
/* A paragraph has the same distance as everything else, and not the one of the browser on top of it. */
.nk-win__in > p { margin: 0; }
.nk-win__foot { flex: none; display: flex; justify-content: flex-end; gap: var(--space-2); padding: var(--space-3) var(--space-5) var(--space-4); }

/* On a phone it comes from below. Its shadow would fall off the screen. */
@container nk-win (width < ${WIDE_FROM}px) {
  .nk-win.nk-surface, .nk-win.nk-surface[data-size="lg"] { inset: auto 0 0; margin: 0; max-width: none; opacity: 1; transform: translateY(100%); transition: transform .3s var(--motion-easing-standard);
    border-width: var(--space-px) 0 0; border-radius: var(--radius-card) var(--radius-card) 0 0; box-shadow: var(--nk-surface-sheen); }
  .nk-win.nk-surface[data-shown="true"] { transform: none; }
  /* A finger pulls it here, and scrolls nothing. */
  .nk-win__grip, .nk-win__head { touch-action: none; user-select: none; -webkit-user-select: none; }
  .nk-win__grip { flex: none; display: flex; justify-content: center; padding: var(--space-2) 0; }
  .nk-win__grip::after { ${grip('var(--color-on-card-muted)')} }
  .nk-win__head { flex-wrap: wrap; padding: var(--space-1) var(--space-6) var(--space-2); }
  .nk-win .nk-win__x { display: none; }
}
/* Above the keyboard of a phone that lies on its side, there is no room for a head and buttons that stay. There all of it scrolls. */
@container nk-win (height < ${HIGH_FROM}px) {
  .nk-win.nk-surface { inset-block: auto 0; max-height: 100%; overflow-y: auto; }
  .nk-win__body { flex: none; overflow: visible; }
}
@media (prefers-reduced-motion: reduce) {
  .nk-win.nk-surface, .nk-win.nk-surface[data-size="lg"], .nk-win__body { transition: none; }
}
`;

const isBelow = (room: Element): boolean => room.clientWidth < WIDE_FROM;
/** What somebody writes or chooses something in. */
const FIELD = ':is(input:not([type="hidden"]), textarea, select, [role="combobox"]):not(:disabled)';

/** It stands in what one sees, also above a keyboard on the screen, and the field in use comes along. */
function useAboveKeyboard(room: RefObject<HTMLElement | null>, isStaged: boolean): void {
  useLayoutEffect(() => {
    const [its, seen] = [room.current!, window.visualViewport];
    if (!seen || isStaged) return;
    const place = ({ type }: Pick<Event, 'type'>): void => {
      const { top, bottom } = its.parentElement!.getBoundingClientRect();
      its.style.inset = `${pushedUp(top)}px 0 ${keyboardOver(bottom)}px`;
      if (type === 'resize') its.querySelector('.nk-win__in :focus')?.scrollIntoView({ block: 'nearest' });
    };
    place({ type: 'open' });
    for (const what of ['resize', 'scroll']) seen.addEventListener(what, place);
    return () => {
      for (const what of ['resize', 'scroll']) seen.removeEventListener(what, place);
    };
  }, [room, isStaged]);
}

/** Says at the middle whether something of it is behind the head, or behind the buttons. */
function useBehind(body: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const its = body.current!;
    const look = (): void => {
      its.toggleAttribute('data-above', its.scrollTop > 0);
      its.toggleAttribute('data-below', its.scrollHeight - its.scrollTop - its.clientHeight > 1);
    };
    its.addEventListener('scroll', look, { passive: true });
    const stops = watchSizes(look, its, its.firstElementChild!);
    return () => {
      its.removeEventListener('scroll', look);
      stops();
    };
  }, [body]);
}

interface PanelProps extends Omit<NockerlWindowProps, 'open' | 'stage' | 'loading' | 'confirmDisabled'>, Omit<NockerlOverlayRenderApi, 'shown'> {
  isStaged: boolean;
  body: RefObject<HTMLDivElement | null>;
  pulls: ReturnType<typeof usePullDown>;
  /** The buttons, when there are some. */
  foot: ReactNode;
}

/** The window itself. It exists as long as one sees it. */
function Panel({ panelRef, panelProps, isStaged, body, pulls, title, size = 'md', actions, onDismiss, foot, children }: PanelProps) {
  const titleId = useId();
  const room = useRef<HTMLDivElement>(null);
  useAboveKeyboard(room, isStaged);
  useBehind(body);
  return (
    <div ref={room} className="nk-win-room">
      <NockerlSurface level={4} ref={panelRef} className="nk-win" data-size={size} role="dialog" aria-modal="true" aria-labelledby={titleId} {...panelProps}>
        <div className="nk-win__grip" aria-hidden="true" {...pulls} />
        <div className="nk-win__head" {...pulls}>
          <h2 className="nk-win__title" id={titleId}>
            {title}
          </h2>
          {actions && <div className="nk-win__actions">{actions}</div>}
          <NockerlIconButton className="nk-win__x" icon={<NockerlIcon path="M18 6 6 18M6 6l12 12" />} label="Close" onClick={() => awake(onDismiss)} variant="plain" size={32} />
        </div>
        <div ref={body} className={`nk-win__body${foot ? '' : ' nk-win__body--last'}`} tabIndex={-1}>
          <div className="nk-win__in">{children}</div>
        </div>
        {foot && <div className="nk-win__foot">{foot}</div>}
        <ComponentStyles name="window" css={NOCKERL_WINDOW_STYLES} />
      </NockerlSurface>
    </div>
  );
}

/**
 * A window for a form, or for something to look at. In the middle of a wide screen, and from below on a phone.
 *
 * No forwardRef: the panel belongs to NockerlOverlay, as it does in the dialog.
 */
export function NockerlWindow({
  open, title, onDismiss, confirmLabel, onConfirm, confirmDisabled = false, loading = false, loadingText, cancelLabel = 'Cancel', size, actions, stage, children,
}: NockerlWindowProps) {
  const button = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const confirm = (): void => onConfirm?.();
  const onKeyDown = useMainButton({ button, onConfirm: confirm, isOff: confirmLabel === undefined || confirmDisabled || loading, loading });
  const pulls = usePullDown({ open, onDismiss, isBelow: (panel) => isBelow(panel.parentElement!) });
  // In the middle the keyboard begins in the first field, or else where it can scroll. From below it begins at the window itself: a keyboard on the screen would
  // jump up at once, and hide half of the form.
  const begins = useMemo(
    () => ({
      get current(): HTMLElement | null {
        const its = body.current;
        return !its || isBelow(its.closest('.nk-win-room')!) ? null : (its.querySelector<HTMLElement>(FIELD) ?? its);
      },
    }),
    [],
  );
  const foot = confirmLabel !== undefined && (
    <>
      {cancelLabel !== null && <NockerlButton text={cancelLabel} variant="ghost" onClick={() => awake(onDismiss)} />}
      <NockerlButton ref={button} text={confirmLabel} variant="tertiary" onClick={() => awake(confirm)} disabled={confirmDisabled} loading={loading} loadingText={loadingText} />
    </>
  );
  return (
    <NockerlOverlay open={open} onDismiss={onDismiss} stage={stage} closeDurationMs={320} onKeyDown={onKeyDown} initialFocusRef={begins}>
      {({ panelRef, panelProps }) => (
        <Panel {...{ panelRef, panelProps, body, pulls, title, size, actions, onDismiss, foot }} isStaged={!!stage}>
          {children}
        </Panel>
      )}
    </NockerlOverlay>
  );
}

/** CONTAINER: any fields or words in its middle, and buttons beside its title. Its own buttons are ours. */
export const compose = {
  slots: { default: { accepts: '*', required: true }, actions: { accepts: '*' } },
} satisfies ComposeContract;

export default NockerlWindow;
