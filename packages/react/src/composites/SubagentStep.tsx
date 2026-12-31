/**
 * NockerlSubagentStep is one thing that a subagent did, in one line: a tool it used, what it thought, what it said, or
 * what it is doing right now. Before all of them stands its task.
 *
 * What has no room in the line opens in full with a click. In the opened list of all steps there is room, and every
 * step stands there in full from the beginning. Only the task stays closed there, because it is often long.
 */
import { forwardRef, useContext, useLayoutEffect, useState } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { comesAlong, CopyCorner } from '../behaviors/CopyCorner.js';
import { Opened } from '../behaviors/OpeningRow.js';
import type { ComposeContract } from '../compose-contract.js';
import { cutOff, cutsTheFirst, firstLine, goesOn } from '../oneLine.js';
import { ONLY_SAID } from '../onlySaid.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { SIGNS } from '../primitives/SignChip.js';
import { smallProse } from '../smallProse.js';
import { linesHigh, useUnfolds } from '../unfolds.js';
import { CYAN, ERROR, MUTED } from './toolStatus.js';
import { unseen, unseenSaid } from '../unseen.js';

/** `task` is what it was asked to do, `tool` a tool it used, `thought` what it thinks, `said` what it says, and `state` what it is doing right now. */
export type NockerlSubagentStepKind = 'task' | 'tool' | 'thought' | 'said' | 'state';
/** How a tool is doing. `writing` is for one whose input is still being written. */
export type NockerlSubagentStepStatus = 'done' | 'failed' | 'running' | 'writing';

export interface NockerlSubagentStepProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onCopy'> {
  /** What kind of step it is. It decides the sign. */
  kind: NockerlSubagentStepKind;
  /** How the tool is doing. */
  status?: NockerlSubagentStepStatus | undefined;
  /** In the letters for code: the name of the tool, or "running web_fetch · 4 tools". For a task, another word than "Task". */
  name?: string | undefined;
  /** Behind the name of a tool: its command, or its file. */
  line?: string | undefined;
  /** What it was asked to do, what it thinks or says, or a sentence beside the state. As text, or as any other content, with code in it. */
  text?: ReactNode;
  /** Another sign, in gray, for a line that only tells something: that the output was cut off, for example. */
  icon?: ReactNode;
  /** Shows a button that copies, at the end of a step that is open, and in the opened list of all steps. Write to the clipboard here. */
  onCopy?: (() => void | Promise<void>) | undefined;
}

const STATUS: Record<NockerlSubagentStepStatus, { tone: string; sign: ReactNode; word?: string | undefined; said: string }> = {
  done: { tone: MUTED, sign: SIGNS.check, said: 'Done' },
  failed: { tone: ERROR, sign: SIGNS.x, said: 'Failed' },
  running: { tone: CYAN, sign: SIGNS.ring, word: 'running', said: 'Running' },
  writing: { tone: CYAN, sign: SIGNS.ring, word: 'writing', said: 'Writing' },
};

export const NOCKERL_SUBAGENT_STEP_STYLES = `
.nk-step { box-sizing: border-box; position: relative; display: flex; align-items: flex-start; gap: var(--space-2); min-width: 0; padding: var(--space-0-5) 0; color: var(--color-on-card-muted); font: var(--font-weight-light) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); --nk-copies-line: var(--font-line-height-16); }
.nk-step__sign { flex: 0 0 auto; display: grid; place-items: center; width: calc(var(--space-3) + var(--space-px)); height: var(--font-line-height-16); color: var(--nk-step-tone); }
.nk-step__sign svg { display: block; width: 100%; height: auto; }
.nk-step__words { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: pre; tab-size: 4; }
/* The three dots have the color of the box that cuts. When the name itself has no room, that is the one of the name. */
.nk-step__words--name { color: var(--color-on-card); }
.nk-step__words--all { white-space: pre-wrap; overflow-wrap: anywhere; }
.nk-step__name, .nk-step__line { font-family: var(--font-family-mono); font-weight: var(--font-weight-regular); }
.nk-step__name { color: var(--color-on-card); }
.nk-step__line, .nk-step__text { color: var(--color-on-card-muted); }
/* What it says to somebody is as easy to read as a reply. */
.nk-step--said > .nk-step__words, .nk-step--said > .nk-step__words > .nk-step__text { color: var(--color-on-card); }
.nk-step__name + .nk-step__text { margin-left: var(--space-2); }
.nk-step__word { flex: 0 0 auto; margin-left: auto; }
.nk-step__word + .nk-ico.nk-copies { margin-left: 0; }
/* Among all steps, its sign stands in one column with the signs in the boxes of the tools (SubagentTool.tsx), and most of them are there. */
.nk-step--listed > .nk-ico.nk-copies { margin-right: calc(var(--space-3) + var(--space-0-5) + var(--space-px)); }
.nk-step__all { all: unset; position: absolute; inset: 0 calc(-1 * var(--space-1)); cursor: pointer; border-radius: var(--space-1); transition: background-color var(--motion-duration-fast); }
.nk-step__all:hover { background: color-mix(in srgb, var(--color-on-card) 5%, transparent); }
.nk-step__all:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-px)); }
.nk-step__said { ${ONLY_SAID} }
@media (prefers-reduced-motion: reduce) { .nk-step__all { transition: none; } }

/* The task has an edge of its own and an arrow. Closed, it is one line, whatever stands in it. */
.nk-task { box-sizing: border-box; position: relative; display: flex; align-items: flex-start; gap: var(--space-2); min-width: 0; padding: calc(var(--space-1) + var(--space-0-5)) calc(var(--space-2) + var(--space-0-5)); border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-control);
  color: var(--color-on-card-muted); font: var(--font-weight-light) var(--font-size-12)/calc(var(--font-line-height-16) + var(--space-0-5)) var(--font-family-sans); --nk-task-line: calc(var(--font-line-height-16) + var(--space-0-5)); --nk-copies-line: var(--nk-task-line); }
.nk-task__word { flex: 0 0 auto; color: var(--color-on-card); font-weight: var(--font-weight-label); }
.nk-task__text { flex: 1 1 auto; min-width: 0; overflow: hidden; white-space: pre-wrap; tab-size: 4; overflow-wrap: anywhere; }
.nk-task__text > * { white-space: normal; }
/* The box behind code reaches 2 above and below the line. There is no other line that it could touch. */
.nk-task:not(.nk-task--open) .nk-task__text { box-sizing: border-box; height: calc(var(--nk-task-line) + var(--space-1)); margin-block: calc(-1 * var(--space-0-5)); padding-block: var(--space-0-5); text-overflow: ellipsis; }
.nk-task:not(.nk-task--open) .nk-task__text, .nk-task:not(.nk-task--open) .nk-task__text * { white-space: pre; overflow-wrap: normal; }
.nk-task:not(.nk-task--open) .nk-task__text :is(p, li) { overflow: clip visible; text-overflow: ellipsis; white-space: nowrap; }
.nk-task__arrow { flex: 0 0 auto; width: var(--icon-md); height: var(--icon-md); margin-top: var(--space-px); transition: transform var(--motion-duration-base); }
.nk-task__arrow svg { display: block; width: 100%; height: 100%; }
.nk-task--open .nk-task__arrow { transform: rotate(180deg); }
.nk-task__all { all: unset; position: absolute; inset: 0; cursor: pointer; border-radius: calc(var(--radius-control) - var(--space-px)); transition: background-color var(--motion-duration-fast); }
.nk-task__all:hover { background: color-mix(in srgb, var(--color-on-card) 5%, transparent); }
.nk-task__all:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
/* Open, its words lie above the button, so that somebody can select them and use a link in them. */
.nk-task--open .nk-task__text { position: relative; z-index: 1; }${smallProse('nk-task__text')}
.nk-task:not(.nk-task--open) .nk-task__text .nk-prose { --nk-prose-code-room: var(--space-0-5) var(--space-1); }
@media (prefers-reduced-motion: reduce) { .nk-task__all, .nk-task__arrow { transition: none; } }
`;

/** What a screen reader hears before the words. For the eye, the sign says it. */
const BEFORE: Partial<Record<NockerlSubagentStepKind, string>> = { thought: 'Thought', said: 'Says' };

const oneLine = (box: HTMLElement): number => linesHigh(box, 1);
/** It is one line at first, and its button comes and goes with the rest of it. */
const UNFOLDS = { closed: oneLine, along: (words: HTMLElement, at: number | undefined): void => comesAlong(words.parentElement!, at) };

/** What it was asked to do: one line in a frame. A click shows all of it. */
const Task = forwardRef<HTMLDivElement, Omit<NockerlSubagentStepProps, 'kind' | 'status' | 'line' | 'icon'>>(function Task({ name = 'Task', text, onCopy, className, ...rest }, ref) {
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const { there, box: words } = useUnfolds<HTMLDivElement>(open, UNFOLDS);
  useLayoutEffect(() => {
    if (there) return;
    const box = words.current!;
    const look = (): void => setCut(box.scrollHeight > box.clientHeight + 1 || cutOff(box));
    look();
    const sizes = new ResizeObserver(look);
    sizes.observe(box);
    return () => sizes.disconnect();
  }, [there, text, words]);
  const opens = there || cut;
  return (
    <div {...rest} ref={ref} className={['nk-task', there ? 'nk-task--open' : '', className].filter(Boolean).join(' ')}>
      {opens && <button type="button" className="nk-task__all" aria-expanded={open} aria-label={name} onClick={() => setOpen(!open)} />}
      <span className="nk-task__word" aria-hidden={opens}>
        {name}
      </span>
      <div ref={words} className="nk-task__text">
        {typeof text === 'string' ? unseen(text.trim()) : text}
      </div>
      {there && onCopy && <CopyCorner about={name} inRow onCopy={onCopy} />}
      {opens && (
        <span className="nk-task__arrow">
          <NockerlIcon name="chevronDown" />
        </span>
      )}
      <ComponentStyles name="subagent-step" css={NOCKERL_SUBAGENT_STEP_STYLES} />
    </div>
  );
});

const Line = forwardRef<HTMLDivElement, NockerlSubagentStepProps>(function Line({ kind, status = 'done', name, line, text, icon, onCopy, className, ...rest }, ref) {
  const inFull = useContext(Opened);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const [nameCut, setNameCut] = useState(false);
  const { there, box: words } = useUnfolds<HTMLSpanElement>(open, UNFOLDS);
  const all = inFull || there;
  const more = goesOn(line) || (typeof text === 'string' && goesOn(text));
  useLayoutEffect(() => {
    if (all) return;
    const look = (): void => {
      const box = words.current!;
      setCut(more || cutOff(box));
      setNameCut(cutsTheFirst(box, box.querySelector('.nk-step__name')));
    };
    look();
    const sizes = new ResizeObserver(look);
    sizes.observe(words.current!);
    return () => sizes.disconnect();
  }, [all, more, name, line, text, words]);
  const opens = !inFull && (there || cut);

  const tool = kind === 'tool' ? STATUS[status] : undefined;
  const [tone, sign] = icon ? [MUTED, icon] : tool ? [tool.tone, tool.sign] : kind === 'thought' ? [MUTED, SIGNS.brain] : kind === 'said' ? [MUTED, SIGNS.speech] : [CYAN, SIGNS.cog];
  const shown = (words: string): ReactNode => unseen(all ? words : firstLine(words));
  // Your own content is read as it stands there. Everything else is one sentence.
  const [spoken, own] = typeof text === 'string' ? [text, false] : [undefined, Boolean(text)];
  const before = BEFORE[kind];
  const said = own && before ? `${before}: ` : unseenSaid([before && spoken ? `${before}: ${spoken}` : undefined, name, line, before ? undefined : spoken, tool?.said].filter(Boolean).join(', '));
  return (
    <div {...rest} ref={ref} className={['nk-step', kind === 'said' && 'nk-step--said', inFull && 'nk-step--listed', className].filter(Boolean).join(' ')}>
      {opens ? <button type="button" className="nk-step__all" aria-expanded={open} aria-label={said} onClick={() => setOpen(!open)} /> : (!own || before) && <span className="nk-step__said">{said}</span>}
      <span className="nk-step__sign" aria-hidden="true" style={{ '--nk-step-tone': tone } as React.CSSProperties}>
        {sign}
      </span>
      <span ref={words} className={['nk-step__words', all ? 'nk-step__words--all' : nameCut && 'nk-step__words--name'].filter(Boolean).join(' ')} aria-hidden={own ? undefined : true}>
        {name && <span className="nk-step__name">{unseen(name)}</span>}
        {line && <span className="nk-step__line"> {shown(line)}</span>}
        {text && <span className="nk-step__text">{typeof text === 'string' ? shown(text) : text}</span>}
      </span>
      {tool?.word && (
        <span className="nk-step__word" aria-hidden="true">
          {tool.word}
        </span>
      )}
      {all && onCopy && <CopyCorner about={name ?? (kind === 'said' ? 'What it says' : before ?? 'Step')} inRow onCopy={onCopy} />}
      <ComponentStyles name="subagent-step" css={NOCKERL_SUBAGENT_STEP_STYLES} />
    </div>
  );
});

/**
 * One step of a subagent.
 *
 * @example
 * <NockerlSubagentStep kind="tool" status="running" name="bash" line="bun test" />
 * <NockerlSubagentStep kind="thought" text="First the direct calls." />
 * <NockerlSubagentStep kind="said" text="Two files use the storage." />
 */
export const NockerlSubagentStep = forwardRef<HTMLDivElement, NockerlSubagentStepProps>(function NockerlSubagentStep(props, ref) {
  if (props.kind !== 'task') return <Line {...props} ref={ref} />;
  const { kind, status, line, icon, ...task } = props;
  return <Task {...task} ref={ref} />;
});

/** CONTAINER: a task can have any words in it. OWNS button: the line itself is the button, and looks like every other line. */
export const compose = { slots: { text: { accepts: '*' } }, owns: ['button'] } satisfies ComposeContract;

export default NockerlSubagentStep;
