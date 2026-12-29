#!/usr/bin/env bun
/**
 * code-rules.ts: the rules for code in color as Kotlin. They stand in `packages/react/src/codeRules.ts`, and Android reads
 * the same ones, letter for letter.
 *
 * Usage:  bun run code:rules
 */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { groupsOf } from '../packages/react/src/codeColors';
import { CODE_RULES, SAME_RULES } from '../packages/react/src/codeRules';

export const KOTLIN_FILE = join(import.meta.dir, '../packages/compose/nockerl-design-components/src/main/kotlin/com/dizyx/nockerl/design/components/CodeRules.kt');

/** What belongs together in a regular expression, like `\\n` and `\\u00c0`, with what Kotlin wants in front of it. */
const LETTER = String.raw`(?:\\\\(?:u[0-9a-f]{4}|\\.|[^\\])|\\.|[^\\])`;
/** It goes on in a new line in front of a bracket or a `|`, so no word is cut into two. */
const PIECE = new RegExp(`[|([]?${LETTER}(?:(?![|([])${LETTER})*`, 'gu');

/** A text as a Kotlin string, in as many lines as ktlint wants. */
function literal(text: string, indent: string): string {
  const lines = [''];
  for (const piece of text.replace(/[\\"$]/g, '\\$&').match(PIECE)!) {
    if (lines.at(-1) !== '' && indent.length + lines.at(-1)!.length + piece.length > 110) lines.push('');
    lines[lines.length - 1] += piece;
  }
  return lines.map((line) => `"${line}"`).join(` +\n${indent}    `);
}

function rule({ kind, group, find }: ReturnType<typeof groupsOf>[number]): string {
  const indent = ' '.repeat(16);
  const inOneLine = `${indent}CodeRule("${kind}", ${group}, ${literal(find, '')}),`;
  if (inOneLine.length <= 120 && !inOneLine.includes('\n')) return inOneLine;
  return [`${indent}CodeRule(`, `${indent}    "${kind}",`, `${indent}    ${group},`, `${indent}    ${literal(find, `${indent}    `)},`, `${indent}),`].join('\n');
}

export const kotlin = (): string => `package com.dizyx.nockerl.design.components

/*
 * Which word of a code gets which color. These are the rules of the web: \`bun run code:rules\` writes this file from
 * packages/react/src/codeRules.ts, and a test says when it is old.
 */

/**
 * All rules of a language, with a \`|\` between them, are one regular expression, and each is a [group] of it. So the
 * first one that fits at a place counts. Its [kind] is one of the six colors. \`plain\` stays gray, and \`>css\` leaves
 * what it has found to the rules of that language.
 */
internal class CodeRule(
    val kind: String,
    val group: Int,
    val find: String,
)

internal val CodeRules: Map<String, List<CodeRule>> =
    mapOf(
${Object.keys(CODE_RULES)
  .map((language) => `        "${language}" to\n            listOf(\n${groupsOf(language).map(rule).join('\n')}\n            ),`)
  .join('\n')}
    )

/** Languages that have the rules of another one. */
internal val SameCodeRules: Map<String, String> =
    mapOf(
${Object.entries(SAME_RULES)
  .map(([language, same]) => `        "${language}" to "${same}",`)
  .join('\n')}
    )
`;

if (import.meta.main) {
  await writeFile(KOTLIN_FILE, kotlin());
  console.log(`wrote the rules of ${Object.keys(CODE_RULES).length} languages to ${KOTLIN_FILE}`);
}
