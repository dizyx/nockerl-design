/**
 * NockerlSubagentCall is one call of a model in the opened "Model calls" of a subagent: how it went, when it was, on
 * which model, and what is known about it. All of its facts stand inside.
 *
 * Its rows break when there is no room, so nothing is ever cut off.
 */
import { forwardRef, useState } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import { Unfolds } from '../behaviors/Unfolds.js';
import type { ComposeContract } from '../compose-contract.js';
import { isFilled } from '../isFilled.js';
import { ONLY_SAID } from '../onlySaid.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { MoreButton } from '../primitives/MoreButton.js';
import { SignChip } from '../primitives/SignChip.js';
import { NockerlSurface } from '../primitives/Surface.js';
import { softInk } from '../softInk.js';
import { ERROR, TOOL_STATUS, type NockerlToolStatus } from './toolStatus.js';

export interface NockerlSubagentCallProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** The model: "coder-small". */
  name: string;
  /** Behind the model, in gray: "local · iteration 3". */
  line?: string | undefined;
  /** How the call is doing. */
  status?: NockerlToolStatus | undefined;
  /** Another word for the status: "OK". */
  statusText?: string | undefined;
  /** When it was, ready to read: "2:03:41 PM". */
  when?: string | undefined;
  /** What is known about it, in one line: "first output 640ms · 8.4s". */
  facts?: string | undefined;
  /** What went wrong. */
  error?: string | undefined;
  /** Whether the call is open, when the caller keeps track of it. */
  expanded?: boolean | undefined;
  /** Whether the call is open in the beginning. */
  defaultExpanded?: boolean | undefined;
  /** Called when somebody opens or closes the call. */
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
  /** Everything else about it: its values, its settings. It is only created while the call is open. */
  children?: ReactNode;
  /** What was sent and what came back, word for word. It opens below everything else, and is only created then. */
  record?: ReactNode;
  /** The words that open the record: "What was sent to the model". */
  recordLabel?: string | undefined;
}

export const NOCKERL_SUBAGENT_CALL_STYLES = `
.nk-surface.nk-call { min-width: 0; padding: var(--space-2) calc(var(--space-2) + var(--space-0-5)); color: var(--color-on-card); font: var(--font-weight-light) var(--font-size-12)/calc(var(--font-line-height-16) + var(--space-0-5)) var(--font-family-sans); overflow-wrap: anywhere; }
.nk-call__top { position: relative; }
/* The whole upper part is the button, up to the edges of the card. */
.nk-call__all { all: unset; position: absolute; inset: calc(-1 * var(--space-2)) calc(-1 * (var(--space-2) + var(--space-0-5))); cursor: pointer; border-radius: calc(var(--radius-panel) - var(--space-px)); transition: background-color var(--motion-duration-fast); }
.nk-call__all:hover { background: color-mix(in srgb, var(--color-on-card) 5%, transparent); }
.nk-call__all:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
.nk-call__head { display: flex; align-items: flex-start; gap: var(--space-2); }
.nk-call__first { flex: 1 1 auto; min-width: 0; display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-1) var(--space-2); font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-16) var(--font-family-mono); }
.nk-call__gray { color: var(--color-on-card-muted); }
.nk-call__red { color: ${softInk(ERROR)}; }
.nk-call__more { margin-top: var(--space-1); }
.nk-call__arrow { flex: 0 0 auto; width: var(--icon-md); height: var(--icon-md); margin-top: var(--space-0-5); color: var(--color-on-card-muted); transition: transform var(--motion-duration-base); }
.nk-call__arrow svg { display: block; width: 100%; height: 100%; }
.nk-call--open .nk-call__arrow { transform: rotate(180deg); }
.nk-call__in { box-sizing: border-box; display: flex; flex-direction: column; gap: calc(var(--space-2) + var(--space-0-5)); margin-top: var(--space-2); padding-top: var(--space-2); border-top: var(--space-px) solid var(--color-card-hairline); }
.nk-call__in > * { min-width: 0; }
.nk-call__in > p { margin: 0; }
/* The words begin where everything else begins, and end where their arrow ends. */
.nk-call__record { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-2); margin-top: calc(-1 * (var(--space-1) + var(--space-0-5))); }
.nk-call__record > :not(.nk-more) { align-self: stretch; min-width: 0; }
.nk-call__said { ${ONLY_SAID} }
@media (prefers-reduced-motion: reduce) { .nk-call__all, .nk-call__arrow { transition: none; } }
`;

/**
 * One call of a model.
 *
 * @example
 * <NockerlSubagentCall name="coder-small" line="local · iteration 3" when="2:03:41 PM" status="done" statusText="OK" facts="8.4s · 412 out" />
 */
export const NockerlSubagentCall = forwardRef<HTMLElement, NockerlSubagentCallProps>(function NockerlSubagentCall(
  { name, line, status = 'unknown', statusText, when, facts, error, record, recordLabel = 'Record', expanded, defaultExpanded = false, onExpandedChange, className, children, ...rest },
  ref,
) {
  const [ownOpen, setOwnOpen] = useState(defaultExpanded);
  const [recordOpen, setRecordOpen] = useState(false);
  const hasRecord = isFilled(record);
  const filled = isFilled(children) || hasRecord;
  const open = filled && (expanded ?? ownOpen);
  const { tone, sign, word, said } = TOOL_STATUS[status];
  const shownWord = statusText ?? word;
  const sentence = [name, line, when, shownWord ?? said, facts, error].filter(Boolean).join(', ');
  const toggle = (): void => {
    setOwnOpen(!open);
    onExpandedChange?.(!open);
  };
  return (
    <NockerlSurface {...rest} ref={ref} variant="panel" className={['nk-call', open ? 'nk-call--open' : '', className].filter(Boolean).join(' ')}>
      <div className="nk-call__top">
        <div aria-hidden="true">
          <div className="nk-call__head">
            <span className="nk-call__first">
              {(sign || shownWord) && <SignChip tone={tone} sign={sign} word={shownWord} />}
              {when && <span className="nk-call__gray">{when}</span>}
              <span>
                {name}
                {line && <span className="nk-call__gray"> · {line}</span>}
              </span>
            </span>
            {filled && (
              <span className="nk-call__arrow">
                <NockerlIcon name="chevronDown" />
              </span>
            )}
          </div>
          {facts && <div className="nk-call__more nk-call__gray">{facts}</div>}
          {error && <div className="nk-call__more nk-call__red">{error}</div>}
        </div>
        {filled ? <button type="button" className="nk-call__all" aria-expanded={open} aria-label={sentence} onClick={toggle} /> : <span className="nk-call__said">{sentence}</span>}
      </div>
      <Unfolds open={open}>
        {() => (
          <div className="nk-call__in">
            {children}
            {hasRecord && (
              <div className="nk-call__record">
                <MoreButton words={recordLabel} open={recordOpen} onClick={() => setRecordOpen(!recordOpen)} />
                <Unfolds open={recordOpen}>{() => record}</Unfolds>
              </div>
            )}
          </div>
        )}
      </Unfolds>
      <ComponentStyles name="subagent-call" css={NOCKERL_SUBAGENT_CALL_STYLES} />
    </NockerlSurface>
  );
});

/** CONTAINER: inside it takes any parts. OWNS button: the whole upper part of the card is one. */
export const compose = { slots: { default: { accepts: '*' }, record: { accepts: '*' } }, owns: ['button'] } satisfies ComposeContract;

export default NockerlSubagentCall;
