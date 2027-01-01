/**
 * RunningJob is one row in the list of the message box: something that still runs, or that comes later. It is an inner
 * part, and it is not published.
 *
 * When its words have no room they end with "…", and a click on them unfolds the rest. The row itself can lead
 * somewhere, and "Stop" stands beside the words that it belongs to.
 */
import { useLayoutEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import type { NockerlToolFamily } from '../toolFamily.js';
import { cutOff } from '../oneLine.js';
import { ONLY_SAID } from '../onlySaid.js';
import { NockerlButton } from '../primitives/Button.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { SIGNS } from '../primitives/SignChip.js';
import { spokenTime } from '../spokenTime.js';
import { linesHigh, useUnfolds } from '../unfolds.js';
import { unseen, unseenSaid } from '../unseen.js';
import { watchSizes } from '../watchSizes.js';

/** Something that still runs, or that comes later. */
export interface NockerlRunningJob {
  /** The same one as long as it runs, so that its row stays while its time counts. */
  id: string;
  /** What it does. Words that have no room end with "…", and a click on them shows all of them. */
  line: string;
  /** Its sign, an svg. */
  icon?: ReactNode;
  /**
   * Outdated: the tile of every tool is gray since 2.9, so this changes nothing any more.
   * @deprecated The tile of every tool is gray.
   */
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
.nk-job__said { ${ONLY_SAID} }
.nk-job__all ~ :is(.nk-job__sign, .nk-job__time), .nk-job__all ~ .nk-job__words .nk-job__line { pointer-events: none; }

.nk-job__sign { position: relative; flex: 0 0 auto; display: grid; place-items: center; width: var(--space-6); height: var(--space-6); }
.nk-job__sign:not(.nk-job__sign--bare) { border-radius: var(--radius-pill); background: var(--color-card-surface3); color: var(--color-on-card); }
.nk-job__sign:not(.nk-job__sign--bare) svg { display: block; width: var(--icon-sm); height: var(--icon-sm); }
.nk-job__words { position: relative; flex: 1 1 0; min-width: 0; pointer-events: none; }
.nk-job__line { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; transition: color .25s var(--motion-easing-standard); }
.nk-job--muted .nk-job__line { color: var(--color-on-chrome-muted); }
.nk-job__line--all { white-space: normal; overflow-wrap: anywhere; }
.nk-job__detail { display: block; margin-top: var(--space-0-5); color: var(--color-on-chrome-muted); font: var(--font-weight-light) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); overflow-wrap: anywhere; }
.nk-job__more { all: unset; position: absolute; inset: calc(-1 * var(--space-3)) 0; width: 100%; border-radius: var(--space-1); cursor: pointer; pointer-events: auto; }
.nk-job__time { position: relative; flex: 0 0 auto; display: inline-flex; align-items: center; gap: calc(var(--space-1) + var(--space-px)); color: var(--color-on-chrome-muted); font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-16) var(--font-family-mono); white-space: nowrap; }
.nk-job__time svg { display: block; width: var(--icon-xs); height: var(--icon-xs); }
.nk-job .nk-btn--xs { height: calc(var(--space-6) + var(--space-1)); gap: calc(var(--space-1) + var(--space-0-5)); padding: 0 calc(var(--space-2) + var(--space-0-5)); border-radius: calc(var(--space-2) + var(--space-0-5)); color: var(--color-on-chrome); }
.nk-job .nk-btn--xs::after { inset: calc(-1 * var(--space-2)) calc(-1 * var(--space-1)); }
.nk-job .nk-btn--xs:disabled { color: var(--color-on-chrome-muted); }
@media (prefers-reduced-motion: reduce) { .nk-job__all, .nk-job__line { transition: none; } }
`;

// Lucide: repeat.
const REPEATS = <NockerlIcon path="m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3" />;

/** Extra internal options shared with plan rows so both lists use one row part. */
export interface LineRowProps extends NockerlRunningJob {
  /** Renders the sign directly without the round gray tile (for NockerlTaskSign). */
  bareSign?: boolean | undefined;
  /** Mutes the main label (for done and pending plan steps). */
  muted?: boolean | undefined;
  /** A second quiet line below the label. */
  detail?: string | undefined;
  /** Spoken label for a screen reader; defaults to the running job wording. */
  said?: string | undefined;
}

export function RunningJob({ line, icon, time, repeats = false, onStop, stopping = false, onOpen, bareSign = false, muted = false, detail, said: customSaid }: LineRowProps) {
  const [cut, setCut] = useState(false);
  const [all, setAll] = useState(false);
  const { box: words } = useUnfolds<HTMLSpanElement>(all, { can: cut, closed: (text) => linesHigh(text, 1) });
  useLayoutEffect(() => {
    const look = (): void => setCut(cutOff(words.current!));
    return watchSizes(look, words.current);
  }, [line, words]);
  const said = unseenSaid(customSaid ?? [line, time && spokenTime(time), repeats && 'repeats'].filter(Boolean).join(', '));

  return (
    <div className={muted ? 'nk-job nk-job--muted' : 'nk-job'}>
      {onOpen ? <button type="button" className="nk-job__all" aria-label={said} onClick={onOpen} /> : <span className="nk-job__said">{said}</span>}
      <span className={bareSign ? 'nk-job__sign nk-job__sign--bare' : 'nk-job__sign'} aria-hidden="true">
        {icon}
      </span>
      <span className="nk-job__words">
        <span ref={words} className={all ? 'nk-job__line nk-job__line--all' : 'nk-job__line'} aria-hidden="true">
          {unseen(line)}
        </span>
        {detail && (
          <span className="nk-job__detail" aria-hidden="true">
            {unseen(detail)}
          </span>
        )}
        {cut && !all && (
          <button
            type="button"
            className="nk-job__more"
            aria-label={unseenSaid(`Show all of: ${line}`)}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setAll(true)}
          />
        )}
      </span>
      {(time || repeats) && (
        <span className="nk-job__time" aria-hidden="true">
          {repeats && REPEATS}
          {time}
        </span>
      )}
      {onStop && <NockerlButton size="xs" text={stopping ? 'Stopping' : 'Stop'} leadingIcon={SIGNS.stop} ariaLabel={unseenSaid(`${stopping ? 'Stopping' : 'Stop'}: ${line}`)} disabled={stopping} onClick={onStop} />}
      <ComponentStyles name="running-job" css={RUNNING_JOB_STYLES} />
    </div>
  );
}

/** LEAF: everything in it is data. OWNS button: the row is one, and the words that are cut off are another. */
export const compose = { tier: 'leaf', owns: ['button'] } satisfies ComposeContract;

export default RunningJob;
