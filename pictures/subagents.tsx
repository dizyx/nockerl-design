/**
 * subagents.tsx: a page with the cards of some subagents in a reply. subagents.browser.ts says which.
 */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  NockerlMessage,
  NockerlProse,
  NockerlSubagentCall,
  NockerlSubagentCard,
  NockerlSubagentGroup,
  NockerlSubagentStep,
  NockerlSubagentTool,
  type NockerlSubagentCallProps,
  type NockerlSubagentCardProps,
  type NockerlSubagentStepProps,
  type NockerlSubagentToolProps,
} from '../packages/react/src/index';

const picture = document.getElementById('picture')!;
picture.className = 'chat';
const root = createRoot(picture);
/** A card as a test can write it: its steps, its tools and its calls as data. */
export type Card = Omit<NockerlSubagentCardProps, 'latest' | 'steps' | 'calls' | 'onStop'> & {
  latest?: NockerlSubagentStepProps[];
  steps?: NockerlSubagentStepProps[];
  tools?: Omit<NockerlSubagentToolProps, 'icon'>[];
  calls?: NockerlSubagentCallProps[];
  stops?: boolean;
  /** Its texts and its steps can be copied. */
  copies?: boolean;
  /** The words of the buttons below the opened steps. */
  actions?: string[];
  /** A prompt in paragraphs, as a parser for Markdown gives it: with a line break between two of them. */
  paragraphs?: string[];
};
let shown = 0;
let stopped = 0;
const clicked: string[] = [];

const copy = (what: string): void => void clicked.push(what);
const stepsOf = (steps: NockerlSubagentStepProps[] | undefined, copies: boolean) => steps?.map((step, i) => <NockerlSubagentStep key={i} {...(copies && { onCopy: () => copy(step.kind) })} {...step} />);
const promptOf = (paragraphs: string[]) => <NockerlProse density="compact">{paragraphs.flatMap((text, i) => [i > 0 && '\n', <p key={i}>{text}</p>])}</NockerlProse>;
const cardOf = ({ latest, steps, tools, calls, stops, copies = false, actions, paragraphs, ...card }: Card, i: number) => (
  <NockerlSubagentCard key={i} {...card} {...(paragraphs && { prompt: promptOf(paragraphs) })} {...(actions && { stepsActions: actions.map((label) => ({ label, onClick: () => void clicked.push(label) })) })} {...(copies && { onCopy: copy })} latest={stepsOf(latest, copies)} steps={(steps || tools) && [...(stepsOf(steps, copies) ?? []), ...(tools ?? []).map((tool, k) => <NockerlSubagentTool key={`tool ${k}`} {...tool} icon={<svg />} />)]} calls={calls?.map((call, k) => <NockerlSubagentCall key={k} {...call} />)} {...(stops && { onStop: () => void stopped++ })} />
);

/** Shows new cards, in a group or alone, and says how many milliseconds it took. */
async function show(cards: Card[], group: boolean): Promise<number> {
  await fonts;
  shown++;
  const start = performance.now();
  flushSync(() =>
    root.render(
      <NockerlMessage key={shown} from="agent">
        {group ? <NockerlSubagentGroup title={`Spawning ${cards.length} subagents`}>{cards.map(cardOf)}</NockerlSubagentGroup> : cards.map(cardOf)}
      </NockerlMessage>,
    ),
  );
  const took = performance.now() - start;
  await drawn();
  return took;
}

/** Two frames, for a card that measures its words again. */
async function drawn(): Promise<void> {
  for (let i = 0; i < 2; i++) await new Promise((next) => requestAnimationFrame(() => setTimeout(next)));
}

Object.assign(globalThis, { show, drawn, stopped: () => stopped, clicked });
