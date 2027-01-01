/**
 * NockerlTaskRow is one task in a list: its sign, its name, and a small line below it. All of it is one target. It has no ground and no edge,
 * so it stands on the card of a pane as well as on a page.
 */
import { forwardRef } from 'react';
import type { HTMLAttributes, ReactElement, ReactNode, Ref } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { isPlainClick } from '../asLink.js';
import type { ComposeContract } from '../compose-contract.js';
import { ONLY_SAID } from '../onlySaid.js';
import { passOn } from '../passOn.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { SIGNS } from '../primitives/SignChip.js';
import { NockerlTaskSign, PEAKS } from '../primitives/TaskSign.js';
import { useFollows } from '../follows.js';
import { hasTasks, isWaiting, itsSteps, STATE_SAID, stepsOf, type NockerlTask } from '../tasks.js';
import { useHold, type NockerlHoldPlace } from '../useHold.js';

/** How wide the sign is, how far behind it the words begin, and how much is free above and below them. */
export const [SIGN, BETWEEN, ABOVE] = [30, 14, 6];

export const NOCKERL_TASK_ROW_STYLES = `
/* Each row is as high as one with both lines. The sign and the words are one row of a grid that stands in the middle, also without a small line. */
.nk-tr { box-sizing: border-box; position: relative; isolation: isolate; display: grid; grid-template-columns: ${SIGN}px minmax(0, 1fr); column-gap: ${BETWEEN}px; align-content: center; align-items: start; width: 100%; min-height: calc(var(--font-line-height-20) + var(--space-0-5) + var(--font-line-height-16) + var(--space-3)); margin: 0; padding: ${ABOVE}px 0;
  border: 0; background: transparent; color: var(--color-on-card-muted); font-family: inherit; font-size: var(--font-size-12); font-weight: var(--font-weight-light); line-height: var(--font-line-height-16); text-align: start; text-decoration: none; text-transform: none; letter-spacing: normal;
  transition: transform .12s var(--motion-easing-standard); }
button.nk-tr { cursor: pointer; }
/* Both signs stay beside the first line when a name takes two. */
.nk-tr__sign, .nk-tr__hand { display: grid; place-items: center; height: calc(var(--font-line-height-20) + var(--space-0-5) + var(--font-line-height-16)); }
.nk-tr--bare :is(.nk-tr__sign, .nk-tr__hand) { height: var(--font-line-height-20); }
/* The hand lies over the end of the words, which keep away from it as long as the task waits. So when it goes, they have their room back at once. */
.nk-tr__says, .nk-tr__hand { grid-area: 1 / 2; min-width: 0; }
.nk-tr--waits .nk-tr__says { box-sizing: border-box; padding-inline-end: calc(18px + var(--space-4)); }
.nk-tr__hand { justify-self: end; color: var(--color-status-warning); }
.nk-tr__hand svg { display: block; width: 18px; height: 18px; stroke-width: 1.7; }
.nk-tr__name { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; font-size: var(--font-size-14); line-height: var(--font-line-height-20); color: var(--color-on-card); transition: color .25s var(--motion-easing-standard); }
.nk-tr--backlog .nk-tr__name, .nk-tr--done .nk-tr__name, .nk-tr--cancelled .nk-tr__name { color: var(--color-on-card-muted); }
.nk-tr--open .nk-tr__name.nk-tr__name { color: var(--color-accent-primary); }
.nk-tr__small { display: flex; flex-wrap: wrap; column-gap: var(--space-3); margin-top: var(--space-0-5); }
.nk-tr__small > span { min-width: 0; overflow-wrap: anywhere; }
/* On white, orange is too pale for a word, and on a dark card red is. So the word gets some of the ink there, and the flag keeps its own color. */
.nk-tr__flag { display: inline-flex; align-items: center; gap: 5px; color: color-mix(in srgb, var(--color-accent-warm) 80%, var(--color-on-card)); }
:where(.dark, :root[data-theme='dark']) .nk-tr__flag { color: var(--color-accent-warm); }
.nk-tr__flag svg { display: block; flex: none; color: var(--color-accent-warm); }
.nk-tr__flag.nk-tr__flag--urgent { color: var(--color-on-card-error); }
.nk-tr__flag--urgent svg { color: var(--color-status-error); }
.nk-tr__flag--urgent path { fill: currentColor; }
.nk-tr__said { ${ONLY_SAID} }
/* What lights up under a mouse is a little wider than the row, so the words stay where they are. */
.nk-tr::before { content: ""; position: absolute; z-index: -1; inset: 0 calc(-1 * var(--space-2)); border-radius: var(--radius-control); background: color-mix(in srgb, var(--color-on-card) 6%, transparent); opacity: 0; transition: opacity .12s; }
@media (hover: hover) { :is(a, button).nk-tr:hover::before { opacity: 1; } }
:is(a, button).nk-tr:active::before { opacity: 1; }
:is(a, button).nk-tr:active { transform: scale(.992); }
.nk-tr:focus-visible { outline: 0; }
.nk-tr:focus-visible::before { opacity: 1; outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
/* A long press is for the row, and not for its letters. */
.nk-tr--holds { -webkit-touch-callout: none; }
@media (pointer: coarse) { .nk-tr--holds { -webkit-user-select: none; user-select: none; } }
@media (prefers-reduced-motion: reduce) { .nk-tr, .nk-tr__name, .nk-tr::before { transition: none; } }
`;

export interface NockerlTaskRowProps extends Omit<HTMLAttributes<HTMLElement>, 'children' | 'onClick' | 'onContextMenu'> {
  /** What it shows. */
  task: NockerlTask;
  /** It is open beside the list. Its name is cyan. */
  open?: boolean | undefined;
  /** Called with the `id` of the task on a tap. With an `href`, only a plain click does that, and any other one is for the browser. Without both, the row is only there to read. */
  onOpen?: ((id: string) => void) | undefined;
  /** Called on a long press, on the right button of the mouse, and on the menu key. The second value says where a menu belongs, for `openAt` of `NockerlMenu`. */
  onHold?: ((id: string, at: NockerlHoldPlace) => void) | undefined;
}

/** Lucide: flag */
export const FLAG = 'M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528';
const Said = ({ children }: { children: ReactNode }) => <span className="nk-tr__said">{children}</span>;
/** The yellow hand at the end of a task that waits. It grows there, and gets small again when somebody has answered. */
function Hand({ waits }: { waits: boolean }) {
  const { size = 0 } = useFollows({ size: { at: waits ? 1 : 0 } }, PEAKS, { pixels: 18 });
  return size > 0 && <span className="nk-tr__hand" style={size === 1 ? undefined : { transform: `scale(${size})`, opacity: size }}>{SIGNS.hand}</span>;
}

/**
 * One task. In a list, `NockerlTaskList` does this for all of them. A row alone counts the tasks below its own, and does not show them.
 *
 * @example
 * <NockerlTaskRow task={{ id: '12', name: 'Paint the shutters', state: 'inProgress', steps: { done: 3, of: 5 } }} onOpen={open} />
 */
export const NockerlTaskRow = forwardRef<HTMLElement, NockerlTaskRowProps>(function NockerlTaskRow({ task, open = false, onOpen, onHold, className, ...rest }, ref) {
  const { id, name, state, flag, number, note, href } = task;
  const all = itsSteps(task);
  const steps = stepsOf({ state, steps: all });
  const waits = isWaiting(task);
  const hold = useHold(onHold && ((at) => onHold(id, at)));
  const small = Boolean(flag || steps || number || note);
  const row = {
    ...rest,
    className: ['nk-tr', `nk-tr--${state}`, waits ? 'nk-tr--waits' : '', open ? 'nk-tr--open' : '', small ? '' : 'nk-tr--bare', onHold ? 'nk-tr--holds' : '', className].filter(Boolean).join(' '),
    'aria-current': open || undefined,
  };
  const inside = (
    <>
      <span className="nk-tr__sign">
        <NockerlTaskSign state={state} steps={all} waits={waits} hasTasks={hasTasks(task)} ariaLabel={null} />
      </span>
      <span className="nk-tr__says">
        <span className="nk-tr__name">{name}</span>
        <Said>
          , {STATE_SAID[state]}
          {waits && ', waits for you'}
        </Said>
        {small && (
          <span className="nk-tr__small">
            {flag && (
              <span className={`nk-tr__flag nk-tr__flag--${flag}`}>
                <Said>, </Said>
                <NockerlIcon path={FLAG} size={14} strokeWidth={1.7} />
                {flag === 'urgent' ? 'Urgent' : 'High'}
                <Said> priority</Said>
              </span>
            )}
            {steps && (
              <span>
                <Said>, </Said>
                {steps}
                <Said> done</Said>
              </span>
            )}
            {[number, note].map((words, i) => words && (
              <span key={i}>
                <Said>, </Said>
                {words}
              </span>
            ))}
          </span>
        )}
      </span>
      <Hand waits={waits} />
      <ComponentStyles name="task-row" css={NOCKERL_TASK_ROW_STYLES} />
    </>
  );
  const drawn: ReactElement = href ? (
    <a
      {...row}
      ref={ref as Ref<HTMLAnchorElement>}
      href={href}
      onClick={(event) => {
        if (!onOpen || !isPlainClick(event)) return;
        event.preventDefault();
        onOpen(id);
      }}
    >
      {inside}
    </a>
  ) : onOpen ? (
    <button {...row} ref={ref as Ref<HTMLButtonElement>} type="button" onClick={() => onOpen(id)}>
      {inside}
    </button>
  ) : (
    <div {...row} ref={ref as Ref<HTMLDivElement>}>
      {inside}
    </div>
  );
  return passOn(drawn, hold);
});

/** LEAF: one target, a button or a link, with its sign and its words. */
export const compose = { tier: 'leaf', owns: ['button', 'a'] } satisfies ComposeContract;

export default NockerlTaskRow;
