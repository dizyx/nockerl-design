/**
 * NockerlPanelRow marks a row inside a session panel that can become a session when the panel closes.
 * It has no look of its own; the app puts what belongs in the row inside it, such as a NockerlTextArea.
 */
import type { ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { PANEL_ROW_ATTR } from '../forkFlight.js';

export const NOCKERL_PANEL_ROW_STYLES = `
.nk-prow { display: contents; }
`;

export interface NockerlPanelRowProps {
  /** Identifies the row inside the panel. A session that arrives with the same `from` as the panel closes flies out of this row. */
  id: string;
  /** What stands in the row, such as a `NockerlTextArea`. */
  children?: ReactNode;
}

export function NockerlPanelRow({ id, children }: NockerlPanelRowProps) {
  return (
    <div className="nk-prow" {...{ [PANEL_ROW_ATTR]: id }}>
      {children}
      <ComponentStyles name="panel-row" css={NOCKERL_PANEL_ROW_STYLES} />
    </div>
  );
}

/** CONTAINER: marks a panel row for fork flight without adding a visual box of its own. */
export const compose = {
  slots: { default: { accepts: '*' } },
} satisfies ComposeContract;

export default NockerlPanelRow;
