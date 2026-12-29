/**
 * NockerlLanguageBadge is the first-class, HUE-FREE language tag (web parity with the
 * native NockerlLanguageBadge on both rails). A programming language is METADATA, never
 * status, so the tag carries NO hue: a quiet MONOSPACE lowercase pill (the neutral soft
 * badge, pill silhouette). This pill is the one home for the tag across CodeBlock,
 * the diff, and the Markdown code fence, so it reads identically everywhere.
 *
 * The label is normalized by the shared `nockerlLanguageLabel` contract (trim +
 * lowercase, blank → nothing), byte-identical to native, so 'TypeScript' → 'typescript'
 * on every surface. Renders nothing for a blank / absent language.
 *
 * Composes <NockerlBadge> internally (soft · neutral · mono). The FRAMEWORK default is
 * hue-free. No per-language color map ships here. The APP may still differentiate
 * languages by color via the optional `color` knob (its own mapping, e.g.
 * TS ≠ Kotlin ≠ Swift), and FOR THIS CASE a status hue is permitted (the one sanctioned
 * exception to "warm = status only", because a language color reads as identity
 * metadata, not state). Unset = the quiet neutral tag. `size` passes through.
 */
import { forwardRef } from 'react';
import type { HTMLAttributes } from 'react';
import { NockerlBadge, type NockerlBadgeSize } from './Badge.js';
import { nockerlLanguageLabel } from '../languageLabel.js';
import type { ComposeContract } from '../compose-contract.js';

export interface NockerlLanguageBadgeProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'color' | 'children'> {
  /** The name of the language, however it is written. Without one there is no badge. */
  language?: string | null | undefined;
  /** A color of your own for this language. Without it, the badge is gray. */
  color?: string | undefined;
  /** `sm` is 16 high, and `md` 20. */
  size?: NockerlBadgeSize | undefined;
}

/**
 * The hue-free language tag. `<NockerlLanguageBadge language="TypeScript" />` → a quiet
 * `typescript` mono pill. Renders `null` for a blank / absent language.
 */
export const NockerlLanguageBadge = forwardRef<HTMLSpanElement, NockerlLanguageBadgeProps>(function NockerlLanguageBadge(
  { language, color, size = 'sm', ...rest },
  ref,
) {
  const label = nockerlLanguageLabel(language);
  if (label === null) return null;
  return (
    <NockerlBadge {...rest} ref={ref} label={label} tone="neutral" variant="soft" mono size={size} {...(color ? { color } : {})} />
  );
});

/** LEAF: the language tag. It composes <NockerlBadge> (soft · neutral · mono, optional
 *  app-side color) INTERNALLY and exposes no caller slot (`language` is a string, not
 *  component content); renders no facsimile elements. Owns nothing. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default NockerlLanguageBadge;
