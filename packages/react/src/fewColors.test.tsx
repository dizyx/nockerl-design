// A color is for what runs, what waits for somebody and what has failed. What went well is gray, and so is what somebody only reads.
import { expect, test } from 'bun:test';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  NockerlBadge, NockerlBanner, NockerlCallout, NockerlJobRow, NockerlProgressTrack, NockerlSessionChip, NockerlStatusDisc, NockerlStatusDot, NockerlSubagentCard, NockerlSubagentStep, NockerlSubagentTool,
  NockerlSystemLine, NockerlTextArea, NockerlTextField, NockerlThinking, NockerlToast, type NockerlBadgeTone,
} from './index.js';

const nothing = (): void => {};
/** The first color of this kind in a part, or in the rules that come with it. */
const colorIn = (part: ReactElement, kind = 'status-success|dot-active|thinking|family-[a-z-]+'): string | undefined => new RegExp(`var\\(--color-(${kind})\\)`).exec(renderToStaticMarkup(part))?.[1];

test.each([
  ['a toast', <NockerlToast intent="success" title="Copied" message="The link is there." onClose={nothing} />],
  ['a banner', <NockerlBanner intent="success" title="Version 3 is out" message="It can be installed." />],
  ['the coin of both', <NockerlStatusDisc intent="success" />],
  ['a job that is done', <NockerlJobRow title="Backup" state="success" />],
  ['a soft badge', <NockerlBadge label="Passed" variant="soft" tone="success" />],
  ['a field that is right', <NockerlTextField label="Address" value="garden" status="success" statusText="It is free" />],
  ['a larger field that is right', <NockerlTextArea label="Notes" value="Water it" status="success" statusText="Saved" />],
  ['something that is online', <NockerlStatusDot status="success" label="Online" />],
  ['a bar that is full', <NockerlProgressTrack value={100} tone="success" />],
  ['the open session', <NockerlSessionChip active dot="active" engineGlyph={null} name="Builder 1" ratio={0.4} onSelect={nothing} />],
  ['what an agent thinks', <NockerlThinking text="So" defaultExpanded />],
  ['a subagent, its steps and its calls', <NockerlSubagentCard title="Look around" latest={<NockerlSubagentStep kind="thought" text="Two more." />} steps={<p>One</p>} calls={<p>One</p>} />],
  ['a tool of a subagent', <NockerlSubagentTool name="grep" icon={null} status="done" />],
  ['a job that is done, as a line', <NockerlSystemLine text="Job done" status="done" line="48 passed" />],
])('%s has no green, purple or orange', (_name, part) => {
  expect(colorIn(part)).toBeUndefined();
});

test('a label is gray, because nobody can press it, and only one that warns has a color', () => {
  const style = (tone: NockerlBadgeTone): string => /style="([^"]*)"/.exec(renderToStaticMarkup(<NockerlBadge label="Draft" variant="soft" tone={tone} />))![1]!;
  const ground = 'background:color-mix(in srgb, var(--color-on-card-muted) 16%, var(--nk-badge-ground, transparent))';
  for (const tone of ['accent', 'info', 'success', 'neutral'] as const) expect(style(tone), tone).toContain(ground);
  // What stood out in cyan still does, with the ink of the card.
  expect([style('accent'), style('success')]).toEqual([style('info'), style('neutral')]);
  expect([style('accent'), style('neutral')].map((one) => one.includes('color:var(--color-on-card)'))).toEqual([true, false]);
  expect([style('warning').includes('--color-status-warning'), style('danger').includes('--color-status-error')]).toEqual([true, true]);
  // An app that gives it a color of its own has a reason for it.
  expect(renderToStaticMarkup(<NockerlBadge label="Draft" variant="soft" color="var(--color-accent-primary)" />)).toContain('var(--color-accent-primary) 16%');
});

test('what is online and a bar that is full are cyan, because they run or did until now', () => {
  expect(colorIn(<NockerlStatusDot status="success" />, 'dot-[a-z]+')).toBe('dot-streaming');
  expect(renderToStaticMarkup(<NockerlProgressTrack value={100} tone="success" />)).toBe(renderToStaticMarkup(<NockerlProgressTrack value={100} tone="accent" />));
});

test('a color of its own stays in the coin, and a tip keeps its green', () => {
  expect(renderToStaticMarkup(<NockerlStatusDisc intent="success" color="var(--color-status-success)" />)).not.toContain('class="nk-disc nk-disc--gray');
  expect(colorIn(<NockerlCallout tone="tip">Water it in the evening.</NockerlCallout>)).toBe('status-success');
});
