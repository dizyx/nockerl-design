/**
 * _OptionRow: one row in a list that opens, for the two drawings that have such a list: the combobox and the search field. The web has
 * neither part yet. The row looks like one in `NockerlSelect`.
 */
import type { ReactNode } from 'react';
import { NockerlIcon } from '@dizyx/nockerl-react';

export type OptionStatus = 'success' | 'warning' | 'error' | 'info' | 'idle';

export const STATUS_COLOR: Record<OptionStatus, string> = {
  success: 'var(--color-status-success)',
  warning: 'var(--color-status-warning)',
  error: 'var(--color-status-error)',
  info: 'var(--color-status-info)',
  idle: 'var(--color-dot-idle)',
};

export const OPTION_ROW_STYLES = `
/* The border is always there and only gets its color when the row is chosen, so no row changes its size. */
.nk-demo-opt { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-2) var(--space-3); box-sizing: border-box;
  min-height: var(--space-10); border-radius: var(--radius-control); border: var(--border-width-selection) solid transparent; cursor: pointer;
  color: var(--color-on-card); transition: background-color .1s, box-shadow .1s, border-color .1s, color .1s; }
/* Where the keyboard is. */
.nk-demo-opt--active { background: var(--color-surface-highlight);
  box-shadow: inset 0 0 0 var(--space-px) color-mix(in srgb, var(--color-accent-primary) 55%, transparent); }
/* Chosen: a cyan line around it, cyan words and a check. */
.nk-demo-opt--selected { color: var(--color-accent-primary);
  border-color: color-mix(in srgb, var(--color-accent-primary) calc(var(--border-opacity-selection) * 100%), transparent); }
.nk-demo-opt--disabled { opacity: .5; cursor: not-allowed; }
.nk-demo-opt__mark { flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; width: var(--space-4); }
.nk-demo-opt__mark svg { display: block; width: 18px; height: 18px; }
.nk-demo-opt__dot { width: 9px; height: 9px; border-radius: var(--radius-pill); }
.nk-demo-opt__text { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: var(--space-0-5); }
.nk-demo-opt__primary { font-size: var(--font-size-14); font-weight: var(--font-weight-label); line-height: var(--font-line-height-20);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.nk-demo-opt__primary mark { box-sizing: border-box; background: color-mix(in srgb, var(--color-accent-primary) 26%, transparent); color: inherit;
  border-radius: var(--radius-track); padding: 0 var(--space-px); }
.nk-demo-opt__secondary { font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
`;

export interface OptionRowProps {
  id: string;
  primary: ReactNode;
  secondary?: string | undefined;
  /** A dot at the start. `icon` takes its place. */
  status?: OptionStatus | undefined;
  icon?: ReactNode;
  selected?: boolean | undefined;
  active?: boolean | undefined;
  disabled?: boolean | undefined;
  onActivate: () => void;
  onSelect: () => void;
}

export function OptionRow({ id, primary, secondary, status, icon, selected = false, active = false, disabled = false, onActivate, onSelect }: OptionRowProps) {
  const looks = [active && 'nk-demo-opt--active', selected && 'nk-demo-opt--selected', disabled && 'nk-demo-opt--disabled'];
  return (
    <div
      id={id}
      role="option"
      aria-selected={selected}
      aria-disabled={disabled || undefined}
      className={['nk-demo-opt', ...looks].filter(Boolean).join(' ')}
      onMouseEnter={disabled ? undefined : onActivate}
      onMouseDown={(e) => e.preventDefault() /* the words stay in the field */}
      onClick={disabled ? undefined : onSelect}
    >
      {(icon || status) && (
        <span className="nk-demo-opt__mark" aria-hidden="true">
          {icon ?? <span className="nk-demo-opt__dot" style={{ background: STATUS_COLOR[status ?? 'idle'] }} />}
        </span>
      )}
      <span className="nk-demo-opt__text">
        <span className="nk-demo-opt__primary">{primary}</span>
        {secondary && <span className="nk-demo-opt__secondary">{secondary}</span>}
      </span>
      {selected && (
        <span className="nk-demo-opt__mark" aria-hidden="true">
          <NockerlIcon name="check" />
        </span>
      )}
    </div>
  );
}
