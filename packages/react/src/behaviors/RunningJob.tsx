/**
 * RunningJob is one row in the list of the message box: something that still runs, or that comes later. It is an inner
 * part, and it is not published.
 *
 * When its words have no room they end with "…", and a click on them shows all of them. The row itself can lead
 * somewhere, and "Stop" stands beside the words that it belongs to.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { TOOL_FAMILY, type NockerlToolFamily } from '../toolFamily.js';
import { cutOff } from '../oneLine.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { SIGNS } from '../primitives/SignChip.js';
import { SmallButton } from '../primitives/SmallButton.js';
import { spokenTime } from '../spokenTime.js';
import { unseen, unseenSaid } from '../unseen.js';

/** Something that still runs, or that comes later. */
export interface NockerlRunningJob {
  /** The same one as long as it runs, so that its row stays while its time counts. */
  id: string;
  /** What it does. Words that have no room end with "…", and a click on them shows all of them. */
  line: string;
  /** Its sign, an svg. */
  icon?: ReactNode;
  /** What it is for, as on a tool card. It decides the color of the sign. Without it, that is gray. */
  family?: NockerlToolFamily | undefined;
  /** Ready to read: "4m 12s", or "in 10 min" for something that comes later. */
  time?: string | undefined;
  /** Something that comes again and again. A small sign stands beside its time. */
  repeats?: boolean | undefined;
  /** Shows "Stop", and is called when somebody clicks on it. */
  onStop?: (() => void) | undefined;
  /** Somebody has stopped it, and it has not answered yet. The button is off then, and says "Stopping". */
  stopping?: boolean | undefined;
  /** Called when somebody clicks on the row, to lead to the place where the job began. Without it, the row is no button. */
  onOpen?: (() => void) | undefined;
}

export const RUNNING_JOB_STYLES = `
.nk-job { position: relative; box-sizing: border-box; display: flex; align-items: center; gap: calc(var(--space-2) + var(--space-0-5)); min-height: calc(var(--space-10) + var(--space-1)); padding: var(--space-1) 0; color: var(--color-on-chrome);
  font: var(--font-weight-light) calc(var(--font-size-12) + var(--space-px))/calc(var(--font-line-height-16) + var(--space-0-5)) var(--font-family-sans); }
/* The whole row is one button. It reaches a little further than the words, and what can be clicked by itself lies above it. */
.nk-job__all { all: unset; position: absolute; inset: 0 calc(-1 * var(--space-2)); width: calc(100% + var(--space-4)); height: 100%; border-radius: var(--radius-control); cursor: pointer; transition: background-color var(--motion-duration-fast); }
.nk-job__all:hover { background: color-mix(in srgb, var(--color-on-chrome) 5%, transparent); }
.nk-job__all:focus-visible, .nk-job__more:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
.nk-job__said { position: absolute; width: var(--space-px); height: var(--space-px); overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.nk-job__all ~ :is(.nk-job__sign, .nk-job__time), .nk-job__all ~ .nk-job__words .nk-job__line { pointer-events: none; }

.nk-job__sign { position: relative; flex: 0 0 auto; display: grid; place-items: center; width: var(--space-6); height: var(--space-6); border-radius: var(--radius-pill); color: var(--color-core-black); }
.nk-job__sign svg { display: block; width: var(--icon-sm); height: var(--icon-sm); }
.nk-job__words { position: relative; flex: 1 1 0; min-width: 0; pointer-events: none; }
.nk-job__line { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nk-job__line--all { white-space: normal; overflow-wrap: anywhere; }
.nk-job__more { all: unset; position: absolute; inset: calc(-1 * var(--space-3)) 0; width: 100%; border-radius: var(--space-1); cursor: pointer; pointer-events: auto; }
.nk-job__time { position: relative; flex: 0 0 auto; display: inline-flex; align-items: center; gap: calc(var(--space-1) + var(--space-px)); color: var(--color-on-chrome-muted); font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-16) var(--font-family-mono); white-space: nowrap; }
.nk-job__time svg { display: block; width: var(--icon-xs); height: var(--icon-xs); }
.nk-job .nk-small { height: calc(var(--space-6) + var(--space-1)); gap: calc(var(--space-1) + var(--space-0-5)); padding: 0 calc(var(--space-2) + var(--space-0-5)); border-radius: calc(var(--space-2) + var(--space-0-5)); color: var(--color-on-chrome); }
.nk-job .nk-small::after { inset: calc(-1 * var(--space-2)) calc(-1 * var(--space-1)); }
.nk-job .nk-small:disabled { color: var(--color-on-chrome-muted); }
@media (prefers-reduced-motion: reduce) { .nk-job__all { transition: none; } }
`;

const REPEATS = <NockerlIcon path="m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3" />;

export function RunningJob({ line, icon, family = 'default', time, repeats = false, onStop, stopping = false, onOpen }: NockerlRunningJob) {
  const words = useRef<HTMLSpanElement>(null);
  const [cut, setCut] = useState(false);
  const [all, setAll] = useState(false);
  useLayoutEffect(() => {
    const look = (): void => setCut(cutOff(words.current!));
    look();
    const sizes = new ResizeObserver(look);
    sizes.observe(words.current!);
    return () => sizes.disconnect();
  }, [line]);
  const said = unseenSaid([line, time && spokenTime(time), repeats && 'repeats'].filter(Boolean).join(', '));

  return (
    <div className="nk-job">
      {onOpen ? <button type="button" className="nk-job__all" aria-label={said} onClick={onOpen} /> : <span className="nk-job__said">{said}</span>}
      <span className="nk-job__sign" style={{ background: TOOL_FAMILY[family] }} aria-hidden="true">
        {icon}
      </span>
      <span className="nk-job__words">
        <span ref={words} className={all ? 'nk-job__line nk-job__line--all' : 'nk-job__line'} aria-hidden="true">
          {unseen(line)}
        </span>
        {cut && !all && <button type="button" className="nk-job__more" aria-label={unseenSaid(`Show all of: ${line}`)} onClick={() => setAll(true)} />}
      </span>
      {(time || repeats) && (
        <span className="nk-job__time" aria-hidden="true">
          {repeats && REPEATS}
          {time}
        </span>
      )}
      {onStop && <SmallButton word={stopping ? 'Stopping' : 'Stop'} sign={SIGNS.square} label={unseenSaid(`${stopping ? 'Stopping' : 'Stop'}: ${line}`)} disabled={stopping} onClick={onStop} />}
      <ComponentStyles name="running-job" css={RUNNING_JOB_STYLES} />
    </div>
  );
}

/** LEAF: everything in it is data. OWNS button: the row is one, and the words that are cut off are another. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default RunningJob;
