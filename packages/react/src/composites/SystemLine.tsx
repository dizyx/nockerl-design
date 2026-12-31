/**
 * NockerlSystemLine is a short line between the messages of a conversation, about the conversation itself:
 * "Context compacted", "Context cleared". It is quiet and gray, because nothing is wrong and nobody has to
 * do anything. Amber would say that something waits for an answer.
 *
 * With nothing but a text and a sign, the words stand in its middle. With more to say they stand at the left, and
 * a click opens it: both ends bend down, and the line becomes the edge of a box. Whatever has no room in the line
 * stands in that box in full.
 *
 * Like a message, it brings its space along, 16 above it. So put it into the same list, which leaves
 * nothing free between its items.
 */
import { forwardRef, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { HTMLAttributes, ReactNode, RefObject } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { CopyCorner } from '../behaviors/CopyCorner.js';
import { CutText } from '../behaviors/CutText.js';
import type { ComposeContract } from '../compose-contract.js';
import { isFilled } from '../isFilled.js';
import { cutOff, firstLine, goesOn } from '../oneLine.js';
import { ONLY_SAID } from '../onlySaid.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { spokenTime } from '../spokenTime.js';
import { isStill, play, pull, rises, wantsLessMotion, type Moving, type Spring } from '../spring.js';
import { unseen, unseenSaid } from '../unseen.js';
import { MUTED, TOOL_STATUS, type NockerlToolStatus } from './toolStatus.js';

export interface NockerlSystemLineProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onCopy'> {
  /** What happened, in normal words. */
  text: string;
  /** A small sign in front of the text, an svg. */
  icon?: ReactNode;
  /** How something is doing, like a job that runs in the background: a ring, a gray check, a red x. It takes the place of `icon`, and only this sign has a color. So the words have to say it, too: "Job failed". */
  status?: NockerlToolStatus | undefined;
  /** A few words about it, behind the text. When they have no room they end with "…", and the box has all of them. */
  line?: string | undefined;
  /** When it was, ready to read: "3:12 PM". */
  time?: string | undefined;
  /** What stands in the box, exactly as it was written. Of a long text it shows the first 12 lines, and a button for the rest. */
  fullText?: string | undefined;
  /** Whether it is open, when the caller keeps track of it. */
  expanded?: boolean | undefined;
  /** Whether it is open in the beginning. */
  defaultExpanded?: boolean | undefined;
  /** Called when somebody opens or closes it. */
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
  /** Shows a button at the top right in the box, and is called when somebody clicks on it. Write to the clipboard here. */
  onCopy?: (() => void | Promise<void>) | undefined;
  /** Anything else in the box, below the full text. It is only created while the box is open. */
  children?: ReactNode;
}

/** So many lines of a long text are shown at first. */
const LINES = 12;

const PAINT = 'color-mix(in srgb, currentColor 35%, transparent)';

export const NOCKERL_SYSTEM_LINE_STYLES = `
/* As wide as a message, also where other things are only as wide as their words: its middle is the middle of the chat. */
.nk-sys { box-sizing: border-box; align-self: stretch; padding-top: var(--space-4); color: var(--color-on-canvas-muted);
  font: var(--type-body-small-font-weight) var(--type-body-small-font-size)/var(--type-body-small-line-height) var(--type-body-small-font-family); }
.nk-sys--middle { display: flex; align-items: center; gap: var(--space-3); }
.nk-sys--middle::before, .nk-sys--middle::after { content: ""; flex: 1 0 var(--space-4); height: var(--space-px); background: ${PAINT}; }
.nk-sys__words { min-width: 0; overflow-wrap: anywhere; text-align: center; text-wrap: balance; }
/* As high as a line of text, so that the sign stays beside the first one when the words break. */
.nk-sys__sign { display: inline-flex; align-items: center; height: var(--type-body-small-line-height); margin-right: 7px; vertical-align: top; }
.nk-sys__sign svg, .nk-sys__arrow svg { display: block; width: 13px; height: 13px; }

/* With more to say it is a row, with a box below it. The space above stays outside of this frame, so that it does not lie over the button of the line before. */
.nk-sys__frame { position: relative; }
/* Five values move when it opens: how far the box reaches below the line, how much of its edge and of the words one sees, where the line behind the words begins, and how far the arrow has turned. */
.nk-sys__row { --nk-sys-below: var(--space-0); --nk-sys-edge: 0; --nk-sys-words: 1; --nk-sys-from: var(--space-0); --nk-sys-turn: 0deg;
  --nk-sys-above: calc((var(--type-body-small-line-height) - var(--space-0-5)) / 2); --nk-sys-end: calc(var(--space-4) - var(--space-px));
  box-sizing: border-box; display: flex; align-items: center; gap: var(--space-2); height: var(--type-body-small-line-height); padding: 0 calc(var(--space-6) - var(--space-0-5)) 0 calc(var(--space-8) - var(--space-0-5)); }
.nk-sys__row--open { --nk-sys-below: var(--space-16); --nk-sys-edge: 1; --nk-sys-words: 0; --nk-sys-turn: 180deg; }

/* The button lies under the words, which let every click through. One can hit it half of the way to what stands above and below. */
.nk-sys__all { all: unset; position: absolute; top: calc(-1 * var(--space-2)); left: 0; width: 100%; height: calc(var(--type-body-small-line-height) + var(--space-4)); border-radius: var(--radius-control); cursor: pointer; }
.nk-sys__all ~ * { pointer-events: none; }
.nk-sys__all:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
.nk-sys__said { ${ONLY_SAID} }

.nk-sys__row .nk-sys__sign { flex: 0 0 auto; margin-right: 0; }
/* The words behind it give way first, and it only when those have no room at all. */
.nk-sys__kind, .nk-sys__what { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nk-sys__kind { color: color-mix(in srgb, var(--color-on-canvas) 78%, var(--color-on-canvas-muted)); font-weight: var(--font-weight-regular); }
.nk-sys__between { container: nk-sys-between / inline-size; position: relative; flex: 1 1 0; align-self: stretch; min-width: 0; display: flex; gap: var(--space-2); }
.nk-sys__time, .nk-sys__arrow { flex: 0 0 auto; white-space: nowrap; }
.nk-sys__arrow { transform: rotate(var(--nk-sys-turn)); }
.nk-sys__kind, .nk-sys__what, .nk-sys__time, .nk-sys__arrow { transition: color var(--motion-duration-fast); }
@media (hover: hover) { .nk-sys__all:hover ~ :is(.nk-sys__kind, .nk-sys__time, .nk-sys__arrow), .nk-sys__all:hover ~ .nk-sys__between .nk-sys__what { color: var(--color-on-canvas); } }

/* The line between the words and the time. A very short one would look like a dash. */
.nk-sys__line { container: nk-sys-line / inline-size; flex: 1 1 0; min-width: 0; margin-top: var(--nk-sys-above); }
.nk-sys__line::before { content: ""; display: block; height: var(--space-px); background: ${PAINT}; }
@container nk-sys-line (width < 0.75rem) { .nk-sys__line::before { visibility: hidden; } }
/* When the box begins with the words of the line, they leave it, and the line closes the gap behind them. */
.nk-sys__row--leaves .nk-sys__what { position: absolute; top: 0; left: 0; max-width: calc(100% - var(--space-2)); opacity: var(--nk-sys-words); }
.nk-sys__row--leaves .nk-sys__line { margin-left: var(--nk-sys-from); }
/* With room for hardly more than one letter, nobody sees any of them. The box has them all. */
@container nk-sys-between (width < 2rem) { .nk-sys__what--cut { position: absolute; top: 0; left: 0; max-width: calc(100% - var(--space-2)); visibility: hidden; } }

/* Both ends of the line and the box are the edge of one element, so there is nowhere a seam. Closed, it is as high as the line. A mask leaves out what nobody should see: the piece at the top where the words stand, and the sides and the bottom as long as the box is not there. */
.nk-sys__edge { --nk-sys-round: min(var(--radius-control), var(--nk-sys-below) / 2); --nk-sys-corner: max(var(--space-px), var(--nk-sys-round)); box-sizing: border-box; position: absolute; left: 0; right: 0; top: var(--nk-sys-above); bottom: max(var(--space-0), var(--type-body-small-line-height) / 2 - var(--nk-sys-below));
  border: var(--space-px) solid ${PAINT}; border-bottom-width: min(var(--space-px), var(--nk-sys-below)); border-radius: var(--nk-sys-round);
  mask: linear-gradient(black, black) 0 0 / calc(var(--space-6) - var(--space-0-5)) var(--nk-sys-corner) no-repeat, linear-gradient(black, black) 100% 0 / var(--nk-sys-end) var(--nk-sys-corner) no-repeat,
    linear-gradient(color-mix(in srgb, black calc(var(--nk-sys-edge) * 100%), transparent) 0 0) 0 100% / 100% calc(100% - var(--nk-sys-corner) + var(--space-0-5)) no-repeat; }
/* Where nothing opens, the end takes the room of the arrow, too. So the times of several lines stand in one column. Without a time, the line goes on to the end by itself. */
.nk-sys__row--flat { --nk-sys-end: calc(var(--space-8) + var(--space-0-5) + var(--space-px)); padding-right: calc(var(--space-10) + var(--space-0-5) + var(--space-px)); }
.nk-sys__row--through { --nk-sys-end: var(--space-0); padding-right: 0; }
.nk-sys__row--through .nk-sys__what { max-width: calc(100% - var(--space-12) - var(--space-0-5) - var(--space-px)); }

.nk-sys__in { box-sizing: border-box; display: flex; flex-direction: column; gap: var(--space-2); padding: calc(var(--space-2) + var(--space-0-5)) calc(var(--space-3) + var(--space-0-5)) calc(var(--space-3) + var(--space-0-5));
  color: var(--color-on-canvas); font: var(--font-weight-light) calc(var(--font-size-12) + var(--space-px))/var(--font-line-height-20) var(--font-family-sans); }
.nk-sys__in > * { min-width: 0; }
.nk-sys__full { margin: 0; white-space: pre-wrap; tab-size: 4; overflow-wrap: anywhere; }
/* Without a text of its own, the button that copies stands beside whatever comes first. */
.nk-sys__own { display: flow-root; }
.nk-sys__own > .nk-copies ~ * + * { margin-top: var(--space-2); }
/* After "Show less", one sees the line again, too. */
.nk-sys__in .nk-cut { scroll-margin-top: var(--space-10); }
@media (prefers-reduced-motion: reduce) { .nk-sys__kind, .nk-sys__what, .nk-sys__time, .nk-sys__arrow { transition: none; } }
`;

const OPENS: Spring = { stiffness: 300, damping: 0.9 };
const CLOSES: Spring = { stiffness: 460, damping: 0.96 };

/**
 * What one sees at one moment. `at` goes from 0, closed, to 1, open. `high` is how far the open box reaches below the
 * line, and `words` how much room the words take that leave it, with the gap behind them.
 */
export function moment(at: number, high: number, words: number): Record<string, string> {
  const below = high * at;
  return {
    '--nk-sys-below': `${below}px`,
    '--nk-sys-edge': `${rises(below, 3, 16)}`,
    '--nk-sys-words': `${1 - rises(at, 0, 0.35)}`,
    '--nk-sys-from': `${words * (1 - rises(at, 0.1, 0.75))}px`,
    '--nk-sys-turn': `${180 * Math.min(1, at)}deg`,
  };
}

/** The words of a text, whatever stands between them. */
const wordsOf = (text: string): string => text.replace(/\s+/g, ' ').trim();
/**
 * Whether a text begins with the words of a line. An app often makes the line out of the text by itself. Then it has
 * spaces for the line breaks, and three dots at its end.
 */
export function beginsWith(text = '', line = ''): boolean {
  const words = wordsOf(line).replace(/ ?(…|\.{3})$/, '');
  return words !== '' && wordsOf(text).startsWith(words);
}

/**
 * Lets the box come and go. While it moves, the five values stand on the row, and the height on the box. At rest, the
 * style sheet knows them by itself. `there` says whether the box exists, also while it goes away.
 */
function useBox(open: boolean, more: boolean): { there: boolean; row: RefObject<HTMLDivElement | null>; box: RefObject<HTMLDivElement | null> } {
  const [there, setThere] = useState(open);
  if (open && !there) setThere(true);
  const row = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const moving = useRef<Moving>({ at: open ? 1 : 0, speed: 0 });
  const stop = useRef<(() => void) | undefined>(undefined);
  const before = useRef({ open, more });

  useLayoutEffect(() => {
    const was = before.current;
    before.current = { open, more };
    if (was.open === open) return;
    stop.current?.();
    const to = open ? 1 : 0;
    const end = (): void => {
      moving.current = { at: to, speed: 0 };
      row.current!.removeAttribute('style');
      if (open) box.current!.removeAttribute('style');
      // React takes the box away a moment later. Without its style, it would be there in full until then.
      else setThere(false);
    };
    // Only somebody's click is worth a movement. When the window gets so wide that nothing is hidden any more, the box is gone at once.
    if (!was.more || !more || wantsLessMotion()) return end();

    const words = row.current!.querySelector<HTMLElement>('.nk-sys__what');
    const room = words && getComputedStyle(words).visibility === 'visible' ? words.offsetWidth + parseFloat(getComputedStyle(words.parentElement!).columnGap) : 0;
    // The line is in the middle of its row, so half of the row belongs to the box.
    const half = row.current!.offsetHeight / 2;
    let high = 0;
    const draw = (): void => {
      const at = Math.max(0, moving.current.at);
      high = (box.current!.firstElementChild as HTMLElement).offsetHeight + half;
      for (const [name, value] of Object.entries(moment(at, high, room))) row.current!.style.setProperty(name, value);
      box.current!.style.height = `${Math.max(0, high * at - half)}px`;
      box.current!.style.overflow = 'clip';
    };
    draw();
    const step = (): boolean => {
      pull(moving.current, to, open ? OPENS : CLOSES);
      return isStill(moving.current, to, high);
    };
    stop.current = play(step, draw, end);
  }, [open, more]);
  useEffect(() => () => stop.current?.(), []);

  return { there: there || open, row, box };
}

const classes = (...names: (string | false | undefined)[]): string => names.filter(Boolean).join(' ');

/** A text of nothing but spaces is as good as none. */
const filled = (text: string | undefined): string | undefined => (text?.trim() ? text : undefined);

function Sign({ icon, status }: { icon: ReactNode; status: NockerlToolStatus | undefined }) {
  const { tone, sign = icon } = status ? TOOL_STATUS[status] : { tone: MUTED };
  return (
    sign && (
      <span className="nk-sys__sign" style={tone === MUTED ? undefined : { color: tone }} aria-hidden="true">
        {sign}
      </span>
    )
  );
}

/** A line with more to say. */
const Row = forwardRef<HTMLDivElement, NockerlSystemLineProps>(function Row({ text, icon, status, line, time, fullText, expanded, defaultExpanded = false, onExpandedChange, onCopy, className, children, ...rest }, ref) {
  const kind = useRef<HTMLSpanElement>(null);
  const what = useRef<HTMLSpanElement>(null);
  const [cut, setCut] = useState({ text: false, line: false });
  const lineGoesOn = goesOn(line);
  // It finds out by itself what has no room, and again when the width changes or its letters load late.
  useLayoutEffect(() => {
    const look = (): void => {
      const now = { text: cutOff(kind.current!), line: what.current !== null && (cutOff(what.current) || lineGoesOn) };
      setCut((was) => (was.text === now.text && was.line === now.line ? was : now));
    };
    look();
    const sizes = new ResizeObserver(look);
    for (const one of [kind.current, what.current]) if (one) sizes.observe(one);
    return () => sizes.disconnect();
  }, [text, line, lineGoesOn]);

  // A full text that only says the line again is nothing to see, as long as the whole line is there.
  const more = isFilled(children) || (fullText !== undefined && fullText.trim() !== line?.trim()) || cut.text || cut.line;
  const [ownOpen, setOwnOpen] = useState(defaultExpanded);
  const open = more && (expanded ?? ownOpen);
  const toggle = (): void => {
    setOwnOpen(!open);
    onExpandedChange?.(!open);
  };
  const { there, row, box } = useBox(open, more);
  const repeats = useMemo(() => beginsWith(fullText, line), [fullText, line]);
  const leaves = there && (repeats || cut.line);
  const said = unseenSaid([text, line && firstLine(line), time && spokenTime(time)].filter(Boolean).join(', '));
  /** What stands above the full text, because it has no room in the line. */
  const texts = [...(cut.text ? [['text', text] as const] : []), ...(cut.line && !repeats ? [['line', line!] as const] : [])];
  const copies = onCopy && <CopyCorner about={text} onCopy={onCopy} />;

  return (
    <div {...rest} ref={ref} className={classes('nk-sys', className)}>
      <div className="nk-sys__frame">
        <div ref={row} className={classes('nk-sys__row', open && 'nk-sys__row--open', leaves && 'nk-sys__row--leaves', !more && 'nk-sys__row--flat', !more && !time && 'nk-sys__row--through')}>
          {more ? <button type="button" className="nk-sys__all" aria-expanded={open} aria-label={said} onClick={toggle} /> : <span className="nk-sys__said">{said}</span>}
          <Sign icon={icon} status={status} />
          <span ref={kind} className="nk-sys__kind" aria-hidden="true">
            {unseen(text)}
          </span>
          <span className="nk-sys__between" aria-hidden="true">
            {line && (
              <span ref={what} className={classes('nk-sys__what', cut.line && 'nk-sys__what--cut')}>
                {unseen(firstLine(line))}
              </span>
            )}
            <span className="nk-sys__line" />
          </span>
          {time && (
            <span className="nk-sys__time" aria-hidden="true">
              {time}
            </span>
          )}
          {more && (
            <span className="nk-sys__arrow">
              <NockerlIcon name="chevronDown" />
            </span>
          )}
          <span className="nk-sys__edge" />
        </div>
        {there && (
          <div ref={box} inert={!open}>
            <div className="nk-sys__in">
              {texts.map(([name, words], i) => (
                <p key={name} className="nk-sys__full">
                  {i === 0 && copies}
                  {unseen(words)}
                </p>
              ))}
              {fullText && (
                <CutText lines={LINES} more={(count) => `Show all ${count.toLocaleString('en-US')} lines`} about={unseenSaid(text)} corner={texts.length === 0 && copies}>
                  {unseen(fullText)}
                </CutText>
              )}
              {copies && !fullText && texts.length === 0 ? (
                <div className="nk-sys__own">
                  {copies}
                  {children}
                </div>
              ) : (
                children
              )}
            </div>
          </div>
        )}
      </div>
      <ComponentStyles name="system-line" css={NOCKERL_SYSTEM_LINE_STYLES} />
    </div>
  );
});

/**
 * A line from the system.
 *
 * @example
 * <NockerlSystemLine text="Context cleared" icon={<EraserIcon />} />
 * <NockerlSystemLine text="Check-in" icon={<ClockIcon />} line="Look whether the tests are done" time="3:30 PM" fullText={prompt} />
 * <NockerlSystemLine text="Job failed" status="failed" line="Write down the times" time="3:06 PM" fullText={reason} />
 */
export const NockerlSystemLine = forwardRef<HTMLDivElement, NockerlSystemLineProps>(function NockerlSystemLine(
  { text, icon, status, line, time, fullText, expanded, defaultExpanded, onExpandedChange, onCopy, className, children, ...rest },
  ref,
) {
  const says = { line: filled(line), time: filled(time), fullText: filled(fullText) };
  if (says.line || says.time || says.fullText || isFilled(children))
    return (
      <Row {...rest} {...says} ref={ref} text={text} icon={icon} status={status} expanded={expanded} defaultExpanded={defaultExpanded} onExpandedChange={onExpandedChange} onCopy={onCopy} className={className}>
        {children}
      </Row>
    );
  return (
    <div {...rest} ref={ref} className={classes('nk-sys nk-sys--middle', className)}>
      <span className="nk-sys__words">
        <Sign icon={icon} status={status} />
        {unseen(text)}
      </span>
      <ComponentStyles name="system-line" css={NOCKERL_SYSTEM_LINE_STYLES} />
    </div>
  );
});

/** CONTAINER: the box takes any parts. OWNS button: the whole row is one, and it looks like a line and not like a button. */
export const compose = { slots: { default: { accepts: '*' } }, owns: ['button'] } satisfies ComposeContract;

export default NockerlSystemLine;
