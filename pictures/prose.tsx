/**
 * prose.tsx: a page with a reply that has a table or a list in it. prose.browser.ts looks at them.
 */
import { fonts } from './look';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  NockerlCodeBlock,
  NockerlIcon,
  NockerlMessage,
  NockerlProse,
  NockerlProseTable,
  NockerlSubagentCall,
  NockerlSubagentStep,
  NockerlToolCard,
  type NockerlProseDensity,
} from '../packages/react/src/index';

const picture = document.getElementById('picture')!;
picture.className = 'chat';
const root = createRoot(picture);

async function show(text: ReactNode, density: NockerlProseDensity = 'compact'): Promise<void> {
  await fonts;
  flushSync(() =>
    root.render(
      <NockerlMessage from="agent">
        <NockerlProse density={density}>{text}</NockerlProse>
      </NockerlMessage>,
    ),
  );
  for (let i = 0; i < 4; i++) await new Promise((drawn) => requestAnimationFrame(() => setTimeout(drawn)));
}

const showTable = (columns: number) =>
  show(
    <NockerlProseTable label="Files">
      <tbody>
        <tr>
          {Array.from({ length: columns }, (_, i) => (
            <td key={i}>reconnect.ts</td>
          ))}
        </tr>
      </tbody>
    </NockerlProseTable>,
  );

/** Every heading with strong words, a link and code in it, in a message or in the card of a tool. */
const showHeadings = (where: NockerlProseDensity | 'card') => {
  const all = (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const).map((Level) => (
    <Level key={Level}>
      <strong>All of it</strong>, <a href="#link">a link</a> and <code>code</code>
    </Level>
  ));
  if (where !== 'card') return show(all, where);
  return show(
    <NockerlToolCard name="Fetch" icon={<NockerlIcon name="plus" />} status="done" defaultExpanded>
      <NockerlProse density="compact">{all}</NockerlProse>
    </NockerlToolCard>,
  );
};

/** The first point has its words right inside of it, the second one in a paragraph. That depends on the empty lines in the text. */
const showList = (density: NockerlProseDensity) =>
  show(
    <ol>
      <li>
        Install the packages:
        <NockerlCodeBlock code="bun install" />
      </li>
      <li>
        <p>Start it:</p>
        <NockerlCodeBlock code="bun run dev" />
      </li>
      <li>Open the page</li>
    </ol>,
    density,
  );

/** A file that somebody reads, with a chapter and a table. */
const showRead = () =>
  show(
    <>
      <h1>The title</h1>
      <p>The first words.</p>
      <h2>A chapter</h2>
      <p>More of them.</p>
      <NockerlProseTable>
        <tbody>
          <tr>
            <td>A cell</td>
          </tr>
        </tbody>
      </NockerlProseTable>
    </>,
    'page',
  );

const SIGN = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="16" height="16"%3E%3Ccircle cx="8" cy="8" r="8"/%3E%3C/svg%3E';
/** What a browser gives to a text by itself, and what the reset of a page can take away. */
const showEverything = () =>
  show(
    <>
      <ul>
        <li>
          A point
          <ol>
            <li>and a step in it</li>
          </ol>
        </li>
      </ul>
      <ol start={3}>
        <li>The third step</li>
      </ol>
      <ol type="a">
        <li>With letters</li>
      </ol>
      <p>
        It is <img src={SIGN} alt="green" /> now
      </p>
      <blockquote>
        <h3>Note</h3>
        <p>A heading in a quote.</p>
      </blockquote>
    </>,
  );

/** A point, a task that is done, one in a paragraph, and one that has a list of its own below it. */
const showTasks = (density: NockerlProseDensity) =>
  show(
    <ul>
      <li>
        <span>A point</span>
      </li>
      <li>
        <input type="checkbox" checked disabled readOnly /> <span>Done</span>
      </li>
      <li>
        <p>
          <input type="checkbox" checked disabled readOnly /> <span>Done, too</span>
        </p>
      </li>
      <li>
        <input type="checkbox" checked disabled readOnly /> <span>Release</span>
        <ul>
          <li>
            <input type="checkbox" disabled readOnly /> <span>Tell everybody</span>
          </li>
        </ul>
      </li>
    </ul>,
    density,
  );

const PATH = 'packages/react/src/composites/SubagentCard/SubagentCard.tsx';
/** Code that breaks, and code in two points of a list, right below each other. */
const CODE = (
  <>
    <p>
      It is in <code>{PATH}</code>
    </p>
    <ul>
      <li>
        <code>theme.ts</code>
      </li>
      <li>
        <code>units.ts</code>
      </li>
    </ul>
  </>
);
const showCode = (density: NockerlProseDensity) => show(CODE, density);
const showCodeInCard = () =>
  show(
    <NockerlToolCard icon={<NockerlIcon name="check" />} name="Search" status="done" defaultExpanded>
      <NockerlProse density="compact">{CODE}</NockerlProse>
    </NockerlToolCard>,
  );
/** What a subagent was asked to do, on a surface of its own. */
const showTask = () =>
  show(
    <NockerlSubagentStep
      kind="task"
      text={
        <NockerlProse density="compact">
          <p>
            Look at <code>localStorage</code>.
          </p>
          {CODE}
        </NockerlProse>
      }
    />,
  );

/** The settings of a model call, in a card that has little room for them. */
const showPlain = (width: number) =>
  show(
    <NockerlSubagentCall name="coder-small" defaultExpanded style={{ width }}>
      <NockerlProseTable plain label="Settings">
        <thead>
          <tr>
            <th>Setting</th>
            <th>Value</th>
            <th>Wire</th>
            <th>Source</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>reasoning_effort</td>
            <td>low</td>
            <td>sent</td>
            <td>client</td>
          </tr>
        </tbody>
      </NockerlProseTable>
    </NockerlSubagentCall>,
  );

Object.assign(globalThis, { showTable, showHeadings, showList, showTasks, showEverything, showPlain, showCode, showCodeInCard, showTask, showRead });
