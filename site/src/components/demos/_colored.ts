/**
 * _colored: colored code for the demos. An app takes the pieces from its highlighter. Here they are written
 * by hand: words between two bars have the color of the letter in front of them, as in `k|const| a = n|1|`.
 */
import type { NockerlCodePiece } from '@dizyx/nockerl-react';

const KINDS = { k: 'keyword', f: 'function', s: 'string', n: 'number', t: 'type', c: 'comment' } as const;

export const colored = (code: string): NockerlCodePiece[][] =>
  code.split('\n').map((line) =>
    line
      .split(/([kfsntc]\|[^|]*\|)/)
      .filter(Boolean)
      .map((text) => (/^[kfsntc]\|.*\|$/.test(text) ? { text: text.slice(2, -1), kind: KINDS[text[0] as keyof typeof KINDS] } : { text })),
  );
