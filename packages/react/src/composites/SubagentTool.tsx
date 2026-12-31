/**
 * NockerlSubagentTool is one tool in the opened steps of a subagent, with everything that it was given and that came
 * back. For a tool of the agent itself there is NockerlToolCard.
 */
import { forwardRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { ONLY_SAID } from '../onlySaid.js';
import { SignChip } from '../primitives/SignChip.js';
import { NockerlSurface } from '../primitives/Surface.js';
import { TOOL_STATUS, type NockerlToolStatus } from './toolStatus.js';
import { unseen } from '../unseen.js';
import { NockerlCodeBlock } from './CodeBlock.js';

export interface NockerlSubagentToolProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** The name of the tool: "grep". */
  name: string;
  /** Its sign, an svg. */
  icon: ReactNode;
  /** What it was given. A text gets a box of its own. Anything else stands there as it is, like a slim `NockerlDiff`, or a slim `NockerlCodeBlock` with its `language`. */
  input?: ReactNode;
  /** What came back, as a text or as anything else. */
  result?: ReactNode;
  /** How the call is doing. A failed one has a thin red edge. */
  status?: NockerlToolStatus | undefined;
  /** Instead of a status, when there is none: "no result recorded". */
  note?: string | undefined;
}

/** So many lines of an input or a result are shown at first. Long ones break, so that nobody has to scroll sideways. */
const LINES = 12;

export const NOCKERL_SUBAGENT_TOOL_STYLES = `
.nk-surface.nk-subtool { display: flex; flex-direction: column; gap: calc(var(--space-1) + var(--space-0-5)); min-width: 0; padding: calc(var(--space-1) + var(--space-0-5)) var(--space-2) var(--space-2); color: var(--color-on-card); font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-16) var(--font-family-mono); }
.nk-surface.nk-subtool--failed { border-color: color-mix(in srgb, var(--color-status-error) 30%, var(--color-card-hairline)); }
.nk-subtool__head { box-sizing: border-box; display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-0-5) var(--space-2); padding: 0 var(--space-1); }
.nk-subtool__sign { flex: 0 0 auto; color: var(--color-on-card-muted); }
.nk-subtool__sign svg { display: block; width: var(--icon-sm); height: var(--icon-sm); }
.nk-subtool__name { flex: 1 1 0; min-width: 0; overflow-wrap: anywhere; }
.nk-subtool__note { color: var(--color-on-card-muted); }
.nk-subtool__how { display: flex; }
/* A little more room between the lines than in another slim box, because several of them stand below each other here. */
.nk-subtool .nk-code.nk-code--slim { --nk-code-line: calc(var(--font-line-height-16) + var(--space-px)); }
.nk-subtool .nk-code.nk-code--slim .nk-code__head { padding-top: calc(var(--space-1) + var(--space-px)); }
.nk-subtool .nk-code.nk-code--slim .nk-code__head + .nk-code__scroll { padding: var(--space-px) 0 calc(var(--space-2) - var(--space-px)); }
.nk-subtool__said { ${ONLY_SAID} }
`;

const boxOf = (name: string, content: ReactNode): ReactNode => (typeof content === 'string' ? <NockerlCodeBlock size="slim" wrap filename={name} code={content} maxLines={LINES} /> : content);

/**
 * A tool in the opened steps of a subagent.
 *
 * @example
 * <NockerlSubagentTool name="grep" icon={<SearchIcon />} input={JSON.stringify(input, null, 2)} result={output} status="done" />
 */
export const NockerlSubagentTool = forwardRef<HTMLElement, NockerlSubagentToolProps>(function NockerlSubagentTool({ name, icon, input, result, status = 'unknown', note, className, ...rest }, ref) {
  const { tone, sign, word, said } = TOOL_STATUS[status];
  return (
    <NockerlSurface {...rest} ref={ref} variant="panel" className={['nk-subtool', status === 'failed' ? 'nk-subtool--failed' : '', className].filter(Boolean).join(' ')}>
      <div className="nk-subtool__head">
        <span className="nk-subtool__sign" aria-hidden="true">
          {icon}
        </span>
        <span className="nk-subtool__name">{unseen(name)}</span>
        {note ? (
          <span className="nk-subtool__note">{note}</span>
        ) : (
          <>
            <span className="nk-subtool__said">{word ?? said}</span>
            {sign && (
              <span className="nk-subtool__how" aria-hidden="true">
                <SignChip tone={tone} sign={sign} word={word} />
              </span>
            )}
          </>
        )}
      </div>
      {boxOf('Input', input)}
      {boxOf('Result', result)}
      <ComponentStyles name="subagent-tool" css={NOCKERL_SUBAGENT_TOOL_STYLES} />
    </NockerlSurface>
  );
});

/** CONTAINER: what a tool was given and what came back can be any parts. */
export const compose = { slots: { input: { accepts: '*' }, result: { accepts: '*' } } } satisfies ComposeContract;

export default NockerlSubagentTool;
