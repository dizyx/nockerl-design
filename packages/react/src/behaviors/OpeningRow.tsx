/**
 * OpeningRow is a row of a card that opens something below itself: the steps of a subagent, or its model calls. It is
 * an inner part, and it is not published.
 *
 * What is inside is only created while the row is open.
 */
import { createContext, useState } from 'react';
import type { ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { NockerlButton } from '../primitives/Button.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { smallProse } from '../smallProse.js';
import { Unfolds } from './Unfolds.js';

/** Whether something stands in a row that was opened. There is room for all of it then. */
export const Opened = createContext(false);

/** What can be done about what stands in the row. */
export interface RowAction {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  disabled?: boolean | undefined;
}

export interface OpeningRowProps {
  sign: ReactNode;
  word: string;
  /** Beside the word, in gray. */
  fact?: ReactNode;
  /** Small buttons below everything that the row opens. */
  actions?: RowAction[] | undefined;
  children: ReactNode;
}

export const OPENING_ROW_STYLES = `
.nk-opens { box-sizing: border-box; border-top: var(--space-px) solid var(--color-card-hairline); }
.nk-opens__all { all: unset; box-sizing: border-box; cursor: pointer; display: flex; align-items: center; gap: var(--space-2); width: 100%; min-height: calc(var(--space-6) + var(--space-1) - var(--space-px)); padding: var(--space-1) 0; border-radius: var(--space-1);
  color: var(--color-on-card); font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); transition: background-color var(--motion-duration-fast); }
.nk-opens__all:hover { background: color-mix(in srgb, var(--color-on-card) 5%, transparent); }
.nk-opens__all:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
/* The orange is too pale for a small sign on a light card. */
.nk-opens__sign { flex: 0 0 auto; color: color-mix(in srgb, var(--color-family-agent) 65%, var(--color-on-card)); }
:where(.dark, :root[data-theme='dark']) .nk-opens__sign { color: var(--color-family-agent); }
.nk-opens__sign svg { display: block; width: var(--icon-sm); height: var(--icon-sm); }
.nk-opens__fact { min-width: 0; color: var(--color-on-card-muted); font-weight: var(--font-weight-light); overflow-wrap: anywhere; }
.nk-opens__fact code { font-family: var(--font-family-mono); font-size: inherit; font-weight: var(--font-weight-regular); }
.nk-opens__arrow { flex: 0 0 auto; width: var(--icon-md); height: var(--icon-md); margin-left: auto; color: var(--color-on-card-muted); transition: transform var(--motion-duration-base); }
.nk-opens__all[aria-expanded="true"] .nk-opens__arrow { transform: rotate(180deg); }
.nk-opens__arrow svg { display: block; width: 100%; height: 100%; }

/* What belongs to the row is set in, with a thin line beside it. */
.nk-opens__in { box-sizing: border-box; display: flex; flex-direction: column; gap: calc(var(--space-1) + var(--space-0-5)); margin-bottom: var(--space-2); padding: var(--space-0-5) 0 var(--space-0-5) calc(var(--space-3) + var(--space-0-5)); border-left: var(--space-px) solid var(--color-divider);
  color: var(--color-on-card); font: var(--font-weight-light) var(--font-size-12)/1.5 var(--font-family-sans); }
.nk-opens__in > * { min-width: 0; }
.nk-opens__in > p { margin: 0; overflow-wrap: anywhere; }
.nk-opens__actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--space-2); }${smallProse('nk-opens__in')}
@media (prefers-reduced-motion: reduce) { .nk-opens__all, .nk-opens__arrow { transition: none; } }
`;

export function OpeningRow({ sign, word, fact, actions = [], children }: OpeningRowProps) {
  const [open, setOpen] = useState(false);
  return (
    <div className="nk-opens">
      <button type="button" className="nk-opens__all" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="nk-opens__sign">{sign}</span>
        <span>{word}</span>
        {fact && <span className="nk-opens__fact">{fact}</span>}
        <span className="nk-opens__arrow">
          <NockerlIcon name="chevronDown" />
        </span>
      </button>
      <Unfolds open={open}>
        {() => (
          <div className="nk-opens__in">
            <Opened.Provider value>{children}</Opened.Provider>
            {actions.length > 0 && (
              <div className="nk-opens__actions">
                {actions.map(({ label, icon, onClick, disabled = false }) => (
                  <NockerlButton size="xs" key={label} text={label} leadingIcon={icon} disabled={disabled} onClick={onClick} />
                ))}
              </div>
            )}
          </div>
        )}
      </Unfolds>
      <ComponentStyles name="opening-row" css={OPENING_ROW_STYLES} />
    </div>
  );
}

/** CONTAINER: it takes any parts. OWNS button: it is a row as wide as the card, and no NockerlButton. */
export const compose = { slots: { default: { accepts: '*' } }, owns: ['button'] } satisfies ComposeContract;

export default OpeningRow;
