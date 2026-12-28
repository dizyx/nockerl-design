/**
 * NockerlSubagentStep is one thing that a subagent did, in one line: a tool it used, what it thought, or what it is
 * doing right now.
 *
 * What has no room in the line opens in full with a click. In the opened list of all steps there is room, and every
 * step stands there in full from the beginning.
 */
import { forwardRef, useContext, useLayoutEffect, useRef, useState } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { Opened } from '../behaviors/OpeningRow.js';
import type { ComposeContract } from '../compose-contract.js';
import { cutOff, firstLine, goesOn } from '../oneLine.js';
import { SIGNS } from '../primitives/SignChip.js';
import { CYAN, ERROR, MUTED, SUCCESS } from '../toolStatus.js';
import { unseen, unseenSaid } from '../unseen.js';

/** `tool` is a tool it used, `thought` what it thinks, and `state` what it is doing right now. */
export type NockerlSubagentStepKind = 'tool' | 'thought' | 'state';
/** How a tool is doing. `writing` is for one whose input is still being written. */
export type NockerlSubagentStepStatus = 'done' | 'failed' | 'running' | 'writing';

export interface NockerlSubagentStepProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** What kind of step it is. It decides the sign. */
  kind: NockerlSubagentStepKind;
  /** How the tool is doing. */
  status?: NockerlSubagentStepStatus;
  /** In the letters for code: the name of the tool, or "running web_fetch · 4 tools". */
  name?: string;
  /** Behind the name of a tool: its command, or its file. */
  line?: string;
  /** What it thinks, or a sentence beside the state. */
  text?: string;
  /** Another sign, in gray, for a line that only tells something: that the output was cut off, for example. */
  icon?: ReactNode;
}

const STATUS: Record<NockerlSubagentStepStatus, { tone: string; sign: ReactNode; word?: string; said: string }> = {
  done: { tone: SUCCESS, sign: SIGNS.check, said: 'Done' },
  failed: { tone: ERROR, sign: SIGNS.x, said: 'Failed' },
  running: { tone: CYAN, sign: SIGNS.dot, word: 'running', said: 'Running' },
  writing: { tone: CYAN, sign: SIGNS.dot, word: 'writing', said: 'Writing' },
};

export const NOCKERL_SUBAGENT_STEP_STYLES = `
.nk-step { position: relative; display: flex; align-items: flex-start; gap: var(--space-2); min-width: 0; padding: var(--space-0-5) 0; color: var(--color-on-card-muted); font: var(--font-weight-light) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); }
.nk-step__sign { flex: 0 0 auto; display: grid; place-items: center; width: calc(var(--space-3) + var(--space-px)); height: var(--font-line-height-16); color: var(--nk-step-tone); --nk-sign-tone: var(--nk-step-tone); }
.nk-step__sign svg { display: block; width: 100%; height: auto; }
/* The purple is too pale for a small sign on a light card. */
.nk-step__sign--thought { color: color-mix(in srgb, var(--color-thinking) 60%, var(--color-on-card)); }
:where(.dark, :root[data-theme='dark']) .nk-step__sign--thought { color: var(--color-thinking); }
.nk-step__words { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: pre; }
.nk-step__words--all { white-space: pre-wrap; overflow-wrap: anywhere; }
.nk-step__name, .nk-step__line { font-family: var(--font-family-mono); font-weight: var(--font-weight-regular); }
.nk-step__name { color: var(--color-on-card); }
.nk-step__name + .nk-step__text { margin-left: var(--space-2); }
.nk-step__word { flex: 0 0 auto; margin-left: auto; }
.nk-step__all { all: unset; position: absolute; inset: 0 calc(-1 * var(--space-1)); cursor: pointer; border-radius: var(--space-1); transition: background-color var(--motion-duration-fast); }
.nk-step__all:hover { background: color-mix(in srgb, var(--color-on-card) 5%, transparent); }
.nk-step__all:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-px)); }
.nk-step__said { position: absolute; width: var(--space-px); height: var(--space-px); overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (prefers-reduced-motion: reduce) { .nk-step__all { transition: none; } }
`;

/**
 * One step of a subagent.
 *
 * @example
 * <NockerlSubagentStep kind="tool" status="running" name="bash" line="bun test" />
 * <NockerlSubagentStep kind="thought" text="First the direct calls." />
 */
export const NockerlSubagentStep = forwardRef<HTMLDivElement, NockerlSubagentStepProps>(function NockerlSubagentStep({ kind, status = 'done', name, line, text, icon, className, ...rest }, ref) {
  const inFull = useContext(Opened);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const words = useRef<HTMLSpanElement>(null);
  const all = inFull || open;
  const more = goesOn(line) || goesOn(text);
  useLayoutEffect(() => {
    if (all) return;
    const look = (): void => setCut(more || cutOff(words.current!));
    look();
    const sizes = new ResizeObserver(look);
    sizes.observe(words.current!);
    return () => sizes.disconnect();
  }, [all, more, name, line, text]);
  const opens = !inFull && (open || cut);

  const tool = kind === 'tool' ? STATUS[status] : undefined;
  const [tone, sign] = icon ? [MUTED, icon] : tool ? [tool.tone, tool.sign] : kind === 'thought' ? [undefined, SIGNS.brain] : [CYAN, SIGNS.cog];
  const shown = (words: string): ReactNode => unseen(all ? words : firstLine(words));
  const said = unseenSaid([kind === 'thought' && text ? `Thought: ${text}` : undefined, name, line, kind === 'thought' ? undefined : text, tool?.said].filter(Boolean).join(', '));
  return (
    <div {...rest} ref={ref} className={['nk-step', className].filter(Boolean).join(' ')}>
      {opens ? <button type="button" className="nk-step__all" aria-expanded={open} aria-label={said} onClick={() => setOpen(!open)} /> : <span className="nk-step__said">{said}</span>}
      <span className={tone ? 'nk-step__sign' : 'nk-step__sign nk-step__sign--thought'} aria-hidden="true" style={tone ? ({ '--nk-step-tone': tone } as React.CSSProperties) : undefined}>
        {sign}
      </span>
      <span ref={words} className={all ? 'nk-step__words nk-step__words--all' : 'nk-step__words'} aria-hidden="true">
        {name && <span className="nk-step__name">{unseen(name)}</span>}
        {line && <span className="nk-step__line"> {shown(line)}</span>}
        {text && <span className="nk-step__text">{shown(text)}</span>}
      </span>
      {tool?.word && (
        <span className="nk-step__word" aria-hidden="true">
          {tool.word}
        </span>
      )}
      <ComponentStyles name="subagent-step" css={NOCKERL_SUBAGENT_STEP_STYLES} />
    </div>
  );
});

/** LEAF: everything in it is data. OWNS button: the line itself is the button, and looks like every other line. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default NockerlSubagentStep;
