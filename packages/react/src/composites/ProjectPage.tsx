/**
 * NockerlProjectPage is the page of one project: the chat with its open session, all of its sessions in a pill above that, and beside it a pane with what
 * belongs to the whole project, like its tasks and its files.
 *
 * It knows which of them has room. In a wide window the tasks stand in the pane, and in a smaller one a click in the pill brings the same from below, so
 * they never stand in both. On a phone the pill is there at the newest message, and makes room while somebody reads what came before it. Beside a
 * NockerlNavLine it goes by the whole window and not by what the names of that leave, so nothing disappears when somebody brings those out.
 */
import { useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { NavPages } from '../behaviors/NavPages.js';
import { PaneHead, wordId } from '../behaviors/PaneHead.js';
import { PAGE_KEEPS, usePane } from '../behaviors/usePane.js';
import { useReadsOn } from '../behaviors/useReadsOn.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { NavFrameContext } from '../navFrame.js';
import { focusIsLost } from '../opening.js';
import type { NockerlSession, NockerlTool } from '../sessions.js';
import { NockerlBottomSheet } from './BottomSheet.js';
import { NockerlPane } from './Pane.js';
import { NockerlSessionChipsBar } from './SessionChipsBar.js';

export interface NockerlProjectPageProps {
  /** The name of the project. It stands in the upper edge of the pill, unless all names of a `NockerlNavLine` stand beside the page. */
  name: string;
  /** All sessions of the project, in the order in which they stand in the pill. */
  sessions: readonly NockerlSession[];
  /** The `id` of the open one. */
  open: string;
  /** Somebody goes to a session, with its `id`. Also to the open one. */
  onOpen: (id: string) => void;
  /** The plus behind the last session, for a new one. Without this, there is none. */
  onAdd?: (() => void) | undefined;
  /** What can be done with a session, with its `id`: a long press on it, the right button of the mouse, or the menu key. */
  onHold?: ((id: string) => void) | undefined;
  /** What opens out of the pill below its row, like a `NockerlSessionPanel`. As long as it is there, the pill is open, and stays on a phone, too. */
  panel?: ReactNode;
  /** The `id` of the session that the panel is about, or `'new'` for the plus. A small peak points there. */
  panelAbout?: string | undefined;
  /** Somebody closes the panel: a click on the x, or Escape. The app takes `panel` away. */
  onPanelClose?: (() => void) | undefined;
  /** So much stays free in the window below the panel, for the message box. Without it, 96. */
  panelFreeBelow?: number | undefined;
  /** What belongs to the whole project, like its tasks and its files. */
  tools?: readonly NockerlTool[] | undefined;
  /**
   * The `id` of the open one of them. In a window from 1240 on it stands in a pane beside the chat. A smaller window shows it only when somebody asks for
   * it: not in the beginning, and not when a window gets smaller.
   */
  tool?: string | undefined;
  /**
   * Opens `tool` in the sheet right away in a window below 1240, such as when an address leads directly to a tool. Without it, a tool that is already set
   * at the beginning stays closed there until somebody asks for it.
   */
  defaultToolSheet?: boolean | undefined;
  /** Somebody wants to see this one. Without an `id` he has put it away. */
  onTool?: ((id: string | undefined) => void) | undefined;
  /** What stands in the pane, for the `id` of a tool. */
  toolPage?: ((id: string) => ReactNode) | undefined;
  /** Something of the open tool is open itself, like one task. This word stands in the head of the pane then, and leads back: "Tasks". */
  back?: string | undefined;
  /** A click on that word. */
  onBack?: (() => void) | undefined;
  /** More buttons in the head of the pane, like a plus for a new task. */
  actions?: ReactNode;
  /** The chat with the open session. A function hears how much room the pill takes at the top, so that the first message can begin below it. */
  children: ReactNode | ((top: number) => ReactNode);
  /** A class for the page. */
  className?: string | undefined;
  /** Its style. By itself, it takes all the room that its parent has. */
  style?: CSSProperties | undefined;
}

/** So far from the top the edge of the pill is. On a phone the peak of the line points at its name, and 6 are free between the two. */
const PILL_AT = { side: 26, across: 44 };
/** How high the pill is, with the name in its edge. What a session runs on takes a little more. */
const PILL = 65;
const RUNS_ON = 17;
/** A label in the upper edge stands so far out of the pill. */
const LABEL = 11;
const FREE = 16;
/** The card and what is free around it. */
const PANE = { wide: 432, widest: 472 };

export const NOCKERL_PROJECT_PAGE_STYLES = `
.nk-pp { position: relative; box-sizing: border-box; display: flex; width: 100%; height: 100%; overflow: clip; color: var(--color-on-canvas); }
.nk-pp__first { position: relative; flex: 1 1 0; min-width: 0; }
.nk-pp__pill { box-sizing: border-box; position: absolute; z-index: 1; inset-block-start: ${PILL_AT.side - LABEL}px; inset-inline: 0; display: flex; justify-content: center; padding-inline: var(--space-4); pointer-events: none; transition: transform .32s var(--motion-easing-standard); }
.nk-pp--small .nk-pp__pill { inset-block-start: ${PILL_AT.across - LABEL}px; padding-inline: var(--space-3); }
/* Somebody reads what came before. The pill goes up behind the line, where the page ends, and comes from there. The keyboard still finds it, and brings it back. */
.nk-pp__pill--away { transform: translateY(calc(-100% - ${PILL_AT.across}px)); }
.nk-pp__place { position: relative; flex: 0 0 auto; width: 0; }
/* usePane.ts says how wide it is, but only when what is in the pane has measured itself already. So whoever is there from the beginning has its width from here. */
.nk-pp__place--wide { width: min(${PANE.wide}px, 100% - ${PAGE_KEEPS}px); }
.nk-pp__place--widest { width: min(${PANE.widest}px, 100% - ${PAGE_KEEPS}px); }
.nk-pp__pane { box-sizing: border-box; position: absolute; inset-block: 0; inset-inline-start: 0; display: flex; flex-direction: column; width: var(--nk-pp-pane, 100%); padding: var(--space-4); }
@media (prefers-reduced-motion: reduce) { .nk-pp__pill { transition: none; } }
`;

type Size = 'small' | 'middle' | 'wide' | 'widest';
const sizeOf = (width: number): Size => (width < 600 ? 'small' : width < 1240 ? 'middle' : width < 1440 ? 'wide' : 'widest');
const NO_TOOLS: readonly NockerlTool[] = [];

export function NockerlProjectPage({ name, sessions, open, onOpen, onAdd, onHold, panel, panelAbout, onPanelClose, panelFreeBelow, tools = NO_TOOLS, tool, defaultToolSheet = false, onTool, toolPage, back, onBack, actions, children, className, style }: NockerlProjectPageProps) {
  const whole = useRef<HTMLDivElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const frame = useContext(NavFrameContext);
  const [own, setOwn] = useState<Size>();
  useLayoutEffect(() => {
    const one = whole.current!;
    const look = (): void => {
      if (one.clientWidth > 0) setOwn(sizeOf(one.clientWidth));
    };
    look();
    const sizes = new ResizeObserver(look);
    sizes.observe(one);
    return () => sizes.disconnect();
  }, []);
  const size = frame ? (frame.isAcross ? 'small' : sizeOf(frame.width)) : own;
  const isSmall = size === 'small';
  const paneWidth = size === 'wide' || size === 'widest' ? PANE[size] : undefined;
  const hasPane = paneWidth !== undefined;

  // What is open there. While it goes, it still shows what it had.
  const its = tools.find(({ id }) => id === tool);
  const [shown, setShown] = useState(its?.id);
  if (its && its.id !== shown) setShown(its.id);
  // From below it only comes when somebody asks for it, or right away when `defaultToolSheet` is set.
  const [asked, setAsked] = useState(() => ({ tool, hasPane, is: defaultToolSheet && tool !== undefined }));
  // What says what the project is. It has no sign in the pill: a click on the name opens it.
  const about = tools.find((one) => one.isAbout);
  const aboutId = about?.id;
  const aboutLabel = about?.label;
  const pillTools = useMemo(() => (about ? tools.filter((one) => !one.isAbout) : tools), [tools, about]);
  if (asked.tool !== tool || asked.hasPane !== hasPane) setAsked({ tool, hasPane, is: !hasPane && asked.tool !== tool });
  const isInPane = hasPane && !!its;
  const isInSheet = size !== undefined && !hasPane && !!its && asked.is;
  const isAboutOpen = aboutId !== undefined && its?.id === aboutId && (isInPane || isInSheet);
  const isDrawn = usePane({ whole, place, isThere: isInPane, width: size && (paneWidth ?? PANE.wide) });

  const isAsking = sessions.filter(({ state }) => state === 'asks').length;
  const hasPanel = panel !== undefined && panel !== null && panel !== false;
  // Another session, one more that waits for an answer, and a panel bring the pill back.
  const [was, setWas] = useState({ open, isAsking, hasPanel, round: 0 });
  if (was.open !== open || was.isAsking !== isAsking || was.hasPanel !== hasPanel)
    setWas({ open, isAsking, hasPanel, round: was.round + Number(was.open !== open || isAsking > was.isAsking || hasPanel) });
  const { isAway, comesBack, hears } = useReadsOn(isSmall && !hasPanel, was.round);

  const isHisDoing = useRef(false);
  const puts = (id: string | undefined): void => {
    isHisDoing.current = true;
    setAsked({ ...asked, is: id !== undefined });
    onTool?.(id);
  };
  // The line does the same with the open name while the names stand beside the page.
  const toggleAbout = useRef<() => void>(() => {});
  toggleAbout.current = () => puts(isAboutOpen ? undefined : aboutId);
  const setAbout = frame?.setAbout;
  useEffect(() => {
    if (!setAbout || aboutId === undefined || aboutLabel === undefined) return;
    return setAbout({ isOpen: isAboutOpen, label: aboutLabel, toggle: () => toggleAbout.current() });
  }, [setAbout, aboutId, aboutLabel, isAboutOpen]);
  // A tool goes from the pill into the pane, and back. The keyboard goes with it, but only when somebody has done that.
  useEffect(() => {
    if (!isHisDoing.current) return;
    isHisDoing.current = false;
    if (!focusIsLost() || isInSheet) return;
    const page = whole.current!;
    const find = (what: string): HTMLElement | null => page.querySelector<HTMLElement>(what);
    if (isInPane) {
      (find('.nk-pp__pane [role="tab"][tabindex="0"]') ?? find('.nk-pp__pane button'))?.focus({ preventScroll: true });
    } else if (shown !== undefined && shown === aboutId) {
      // The name of the project is the sign of the tool that says what it is. With all names beside the page, it stands there.
      if (frame?.hasNames && frame.focusOpen) frame.focusOpen();
      else find('.nk-edge--upper button')?.focus({ preventScroll: true });
    } else {
      find(`[data-tool="${CSS.escape(shown ?? '')}"]`)?.focus({ preventScroll: true });
    }
  }, [isInPane, isInSheet, shown, aboutId, frame]);

  const runsOn = sessions.find(({ id }) => id === open)?.runsOn;
  const top = PILL_AT[isSmall ? 'across' : 'side'] + PILL + (runsOn ? RUNS_ON : 0) + FREE;
  const head = { pages: tools, onOpen: puts, back, onBack, actions };
  const sheetId = useId();
  return (
    <div className={['nk-pp', isSmall && 'nk-pp--small', className].filter(Boolean).join(' ')} style={style} ref={whole}>
      <div className="nk-pp__first" {...hears}>
        <div className={`nk-pp__pill${isAway ? ' nk-pp__pill--away' : ''}`} onFocusCapture={comesBack}>
          <NockerlSessionChipsBar
            sessions={sessions}
            open={open}
            onOpen={onOpen}
            title={name}
            onTitle={aboutId === undefined ? undefined : () => toggleAbout.current()}
            onAdd={onAdd}
            onHold={onHold}
            tools={isInPane ? NO_TOOLS : pillTools}
            tool={isInSheet ? tool : undefined}
            onTool={puts}
            panel={panel}
            panelAbout={panelAbout}
            onPanelClose={onPanelClose}
            panelFreeBelow={panelFreeBelow}
          />
        </div>
        <NavPages open={open}>{() => (typeof children === 'function' ? children(top) : children)}</NavPages>
      </div>
      <div className={`nk-pp__place${isInPane ? ` nk-pp__place--${size}` : ''}`} ref={place}>
        {isDrawn && shown !== undefined && (
          <div className="nk-pp__pane" inert={!isInPane}>
            <NockerlPane {...head} open={shown} onDismiss={() => puts(undefined)}>
              {(id) => toolPage?.(id)}
            </NockerlPane>
          </div>
        )}
      </div>
      {!hasPane && shown !== undefined && (
        <NockerlBottomSheet open={isInSheet} onDismiss={() => puts(undefined)} detent="most" title={tools.find(({ id }) => id === shown)?.label ?? name} head={<PaneHead {...head} open={shown} bodyId={sheetId} />}>
          <div id={sheetId} {...(tools.length > 1 && back === undefined && { role: 'tabpanel', 'aria-labelledby': wordId(sheetId, shown) })}>
            {toolPage?.(shown)}
          </div>
        </NockerlBottomSheet>
      )}
      <ComponentStyles name="project-page" css={NOCKERL_PROJECT_PAGE_STYLES} />
    </div>
  );
}

/** CONTAINER: a chat of the app in the middle, and what stands in the pane comes from it, too. */
export const compose = { slots: { default: { accepts: '*' }, panel: { accepts: '*' }, actions: { accepts: '*' } } } satisfies ComposeContract;

export default NockerlProjectPage;
