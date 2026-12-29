/**
 * NockerlApprovalContent, the APPROVAL ANATOMY: the one shared
 * content shape every agent-console approval renders (tool-call, plan, ask-user),
 * deliberately HOST-AGNOSTIC. It is pure content: no overlay, no scrim, no host
 * chrome. Mount it inside a NockerlBottomSheet (title on the sheet, actions PINNED in
 * the sheet's footer slot), a NockerlDialog (actions via the dialog's own CTAs), or an
 * inline panel (title + actions inline). The RATIFIED stance (2026-07-05 adjudication
 * addendum) is one anatomy, platform-idiomatic hosts: web desktop/pointer hosts inline
 * panels (Panel/Dialog grammar), compact/touch web widths + Android host the
 * BottomSheet. The component works in all of them unchanged.
 *
 * Anatomy (top-down): optional TITLE row (for hosts without their own header) →
 * PREVIEW slot (a tool card, a text, a diff) → OPTIONS slot (RadioGroup /
 * Checkbox / TextField rows) → RISK-NOTE slot (a Banner / Callout) → optional inline
 * ACTIONS row.
 *
 * `NockerlApprovalActions` is exported SEPARATELY as the ratified CTA grammar (Dialog
 * canon: outline confirm · ghost cancel · destructive = outline-red; never a filled
 * primary on a lifted surface), so sheet hosts can pin it in the footer while panel
 * hosts render it inline. One grammar, any host.
 *
 * TOKEN-REACTIVE; literals are pure geometry. No backticks in STYLES.
 */
import type { ReactNode } from 'react';
import { NockerlButton } from '../primitives/Button.js';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';

export interface NockerlApprovalActionsProps {
  /** The words on the button that says yes: "Approve", "Submit". */
  confirmLabel?: string | undefined;
  /** The words on the other button. `null` leaves it out. */
  cancelLabel?: string | null | undefined;
  /** `primary` gives the button that says yes a cyan edge, and `destructive` a red one, for something that cannot be taken back. With `neutral`, both of them look the same, so that nobody clicks on yes out of habit. */
  tone?: 'primary' | 'destructive' | 'neutral' | undefined;
  /** Called when somebody says yes. */
  onConfirm: () => void;
  /** Called when somebody says no. Without it there is no such button. */
  onCancel?: (() => void) | undefined;
  /** Blocks the button that says yes, for example until somebody has chosen something. */
  confirmDisabled?: boolean | undefined;
  /** More answers, between the two: "Always allow". */
  others?: { label: string; onClick: () => void }[] | undefined;
}

export interface NockerlApprovalContentProps {
  /** A heading, for a place that has none of its own. */
  title?: string | undefined;
  /** A line below the heading. */
  subtitle?: string | undefined;
  /** What somebody approves: a tool card, a command, a diff, or a plan as a text. */
  preview?: ReactNode;
  /** What he has to choose first: radio buttons, checkboxes, a text field. */
  options?: ReactNode;
  /** A warning, as a `NockerlBanner` or a `NockerlCallout`. */
  riskNote?: ReactNode;
  /** The buttons, `NockerlApprovalActions`. Leave them out in a sheet or a dialog, because those have a place of their own for them. */
  actions?: ReactNode;
  /** Extra class. */
  className?: string | undefined;
}

// A quiet content column: the SLOTS carry the real components; this recipe only
// spaces them and voices the optional title row. Actions right-align (the CTA row).
export const NOCKERL_APPROVAL_CONTENT_STYLES = `
.nk-ac { display: flex; flex-direction: column; gap: var(--space-3); min-width: 0; overflow-wrap: break-word; }
.nk-ac__head { display: flex; flex-direction: column; gap: var(--space-0-5); }
.nk-ac__title { margin: 0; font-size: var(--font-size-16); font-weight: var(--font-weight-medium);
  line-height: var(--font-line-height-24); color: var(--color-on-card); }
.nk-ac__sub { font-size: var(--font-size-12); line-height: var(--font-line-height-16); color: var(--color-on-card-muted); }
.nk-ac__actions { display: flex; justify-content: flex-end; align-items: center; gap: var(--space-2); margin-top: var(--space-1); }
`;

/** Two answers that look the same: a gray edge, and the same width. */
const APPROVAL_ACTIONS_STYLES = `
.nk-btn.nk-ac__even { flex: 1 1 0; max-width: calc(3 * var(--space-16)); border-color: var(--color-divider); white-space: nowrap; }
`;

/**
 * The answers to a question: no, yes, and more between them if there are any. They stand in the foot of a sheet, in
 * `actions` of NockerlApprovalContent, or below the question in the message box.
 */
export function NockerlApprovalActions({
  confirmLabel = 'Approve',
  cancelLabel = 'Deny',
  tone = 'primary',
  onConfirm,
  onCancel,
  confirmDisabled = false,
  others = [],
}: NockerlApprovalActionsProps) {
  const isEven = tone === 'neutral';
  const even = isEven ? 'nk-ac__even' : undefined;
  return (
    <>
      {cancelLabel !== null && onCancel && <NockerlButton text={cancelLabel} variant="ghost" className={even} onClick={onCancel} />}
      {others.map(({ label, onClick }) => (
        <NockerlButton key={label} text={label} variant="ghost" className={even} onClick={onClick} />
      ))}
      <NockerlButton
        text={confirmLabel}
        variant={isEven ? 'ghost' : tone === 'destructive' ? 'destructive' : 'tertiary'}
        className={even}
        onClick={onConfirm}
        disabled={confirmDisabled}
      />
      {isEven && <ComponentStyles name="approval-actions" css={APPROVAL_ACTIONS_STYLES} />}
    </>
  );
}

/**
 * The approval anatomy: [title?] → preview → options → risk note → [inline actions?].
 * Pure content. Mount it in a sheet, a dialog, or a panel unchanged.
 */
export function NockerlApprovalContent({ title, subtitle, preview, options, riskNote, actions, className }: NockerlApprovalContentProps) {
  return (
    <div className={['nk-ac', className].filter(Boolean).join(' ')}>
      {(title || subtitle) && (
        <div className="nk-ac__head">
          {title && <h3 className="nk-ac__title">{title}</h3>}
          {subtitle && <span className="nk-ac__sub">{subtitle}</span>}
        </div>
      )}
      {preview}
      {options}
      {riskNote}
      {actions && <div className="nk-ac__actions">{actions}</div>}
      <ComponentStyles name="approval-content" css={NOCKERL_APPROVAL_CONTENT_STYLES} />
    </div>
  );
}

// CONTAINER: pure slots (preview / options / riskNote / actions all accept anything;
// the views are CONFIGS of these slots per the component-vs-view rule). The actions
// row composes real NockerlButtons (the ratified Dialog CTA grammar). No owns.
export const compose = {
  slots: {
    preview: { accepts: '*', required: false },
    options: { accepts: '*', required: false },
    riskNote: { accepts: '*', required: false },
    actions: { accepts: '*', required: false },
  },
} satisfies ComposeContract;

export default NockerlApprovalContent;
