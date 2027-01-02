/**
 * narrow.tsx: a page with one part at a time, in little room, and with a long path in every text that an app may give it. narrow.browser.ts looks
 * whether something runs out of it.
 *
 * A label of one line is not here, such as the one of a button, a badge or a tab. Nobody puts a path into it.
 */
import { useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  NockerlApprovalContent,
  NockerlBanner,
  NockerlBottomSheet,
  NockerlButton,
  NockerlCallout,
  NockerlChanges,
  NockerlChatInput,
  NockerlCheckbox,
  NockerlCodeBlock,
  NockerlCombobox,
  NockerlDialog,
  NockerlDiff,
  NockerlDrawer,
  NockerlEmptyState,
  NockerlFileExplorer,
  NockerlFileLink,
  NockerlIcon,
  NockerlIconButton,
  NockerlInbox,
  NockerlJobRow,
  NockerlKeyValue,
  NockerlListItem,
  NockerlListboxOption,
  NockerlMessage,
  NockerlNavItem,
  NockerlNodeCell,
  NockerlNumberTiles,
  NockerlProse,
  NockerlRadioGroup,
  NockerlSearchField,
  NockerlSelect,
  NockerlSessionPanel,
  NockerlStepper,
  NockerlSubagentCall,
  NockerlSubagentCard,
  NockerlSubagentGroup,
  NockerlSubagentStep,
  NockerlSubagentTool,
  NockerlSurface,
  NockerlSwitch,
  NockerlSystemLine,
  NockerlTabs,
  NockerlTaskList,
  NockerlTaskRow,
  NockerlTextArea,
  NockerlTextField,
  NockerlThinking,
  NockerlToast,
  NockerlTodoWidget,
  NockerlToolCard,
  NockerlTree,
  type NockerlInboxEntry,
} from '../packages/react/src/index';
import { fonts } from './look';

const LONG = '/home/somebody/projects/website/packages/components/src/composites/SubagentCardWithEverything.tsx';
const nothing = (): void => undefined;
const icon = <NockerlIcon path="M12 19h8M4 17l6-6-6-6" />;
const one = [{ value: 'a', label: 'One' }];

/** Something that opens over the page needs a place there. */
function Stage({ children }: { children: (stage: HTMLElement | null) => ReactNode }) {
  const [stage, setStage] = useState<HTMLElement | null>(null);
  return (
    <div ref={setStage} style={{ position: 'relative', height: 500 }}>
      {children(stage)}
    </div>
  );
}

const MESSAGE: NockerlInboxEntry = { id: 'open', name: LONG, state: 'new', flag: 'urgent', outcome: LONG, from: LONG, ago: LONG, at: LONG, fresh: LONG, found: LONG, words: <p>{LONG}</p> };

const PARTS: Record<string, ReactNode> = {
  callout: <NockerlCallout title={LONG}>{LONG}</NockerlCallout>,
  'callout, a quote': <NockerlCallout tone="quote">{LONG}</NockerlCallout>,
  banner: <NockerlBanner title={LONG} message={LONG} actionLabel="Retry" onAction={nothing} dismissible />,
  toast: <NockerlToast title={LONG} message={LONG} onClose={nothing} />,
  'text field': <NockerlTextField label={LONG} value="x" helperText={LONG} maxLength={20} />,
  'text field with an error': <NockerlTextField label="File" value="x" errorText={LONG} />,
  'text area': <NockerlTextArea label={LONG} value="x" errorText={LONG} maxLength={20} />,
  'field for a prompt': <NockerlTextArea label={LONG} value={LONG} onMic={nothing} accessory={<NockerlButton size="sm" variant="ghost" text="Studio" />} />,
  'recording in a field': <NockerlTextArea label="Task" value="" recording={{ phase: 'error', errorMessage: LONG, onCancel: nothing, onDone: nothing, onRetry: nothing }} />,
  select: <NockerlSelect label={LONG} options={[{ value: 'a', label: LONG }]} value="a" onChange={nothing} helperText={LONG} />,
  'select with an error': <NockerlSelect label="x" options={one} value="a" onChange={nothing} errorText={LONG} />,
  'search field': <NockerlSearchField label={LONG} value={LONG} onChange={nothing} placeholder={LONG} />,
  combobox: <NockerlCombobox label={LONG} options={[{ value: 'a', label: LONG }]} value="a" onChange={nothing} helperText={LONG} />,
  'combobox with chips': <NockerlCombobox label={LONG} options={[{ value: 'a', label: LONG }]} multiple value={['a']} onChange={nothing} errorText={LONG} />,
  'number tiles': <NockerlNumberTiles label="x" numbers={[{ id: 'a', label: LONG, own: 1, value: 2, min: 0, max: 200, step: 0.01 }, { id: 'b', label: 'x', own: 0, min: 0, max: 1, step: 1 }]} onChange={() => undefined} onReset={() => undefined} />,
  'radio group': <NockerlRadioGroup label={LONG} value="a" options={[{ value: 'a', label: LONG, description: LONG }]} />,
  'radio group in a row': <NockerlRadioGroup label="x" orientation="horizontal" value="a" options={[{ value: 'a', label: LONG }, ...one]} />,
  'radio cards': <NockerlRadioGroup label="x" variant="card" value="a" options={[{ value: 'a', label: LONG, description: LONG }]} />,
  'radio tiles': (
    <NockerlRadioGroup label={LONG} variant="tile" value="a" options={[{ value: 'a', label: LONG, icon, used: 0.5, description: LONG, state: 'warning', note: LONG, noteIcon: icon }, { value: 'b', label: LONG, disabledBecause: LONG }]} />
  ),
  'session panel': (
    <NockerlSessionPanel title={LONG} onTitleChange={nothing} onStart={nothing}>
      <p>{LONG}</p>
    </NockerlSessionPanel>
  ),
  checkbox: <NockerlCheckbox checked label={LONG} description={LONG} />,
  switch: <NockerlSwitch checked label={LONG} description={LONG} />,
  'list item': <NockerlListItem primary={LONG} secondary={LONG} expandable expanded details={LONG} />,
  option: <NockerlListboxOption id="x" primary={LONG} secondary={LONG} />,
  'job row': <NockerlJobRow title={LONG} detail={LONG} time="2m" state="running" />,
  'nav item': <NockerlNavItem label={LONG} icon={icon} count={{ value: 3 }} />,
  stepper: <NockerlStepper orientation="vertical" current={0} steps={[{ label: LONG, description: LONG }]} />,
  'approval content': <NockerlApprovalContent title={LONG} subtitle={LONG} />,
  'tasks below each other': <NockerlTaskList label={LONG} tasks={[{ id: 'a', name: LONG, state: 'todo', waits: true, tasks: [{ id: 'b', name: LONG, state: 'todo', number: LONG, tasks: [{ id: 'c', name: LONG, state: 'inReview', waits: true, note: LONG }] }] }]} firstUnfolded={['a', 'b']} onOpen={nothing} />,
  task: <NockerlTaskRow task={{ id: 'a', name: LONG, state: 'inProgress', steps: { done: 3, of: 5 }, flag: 'high', number: LONG, note: LONG }} onOpen={nothing} />,
  inbox: <NockerlInbox firstOpen="open" count={1204} entries={[MESSAGE, { ...MESSAGE, id: 'closed' }]} onShow={nothing} onRead={nothing} onArchive={nothing} onSearch={nothing} onClose={nothing} hasFailed onRetry={nothing} />,
  'search in an inbox': <NockerlInbox entries={[]} search={LONG} onSearch={nothing} filters={[{ id: 'a', name: 'Project', chosen: 'b', choices: [{ id: 'b', name: LONG }] }]} />,
  'to-do list': <NockerlTodoWidget title={LONG} items={[{ label: LONG, state: 'running', detail: LONG }]} />,
  tabs: <NockerlTabs label="x" tabs={[{ value: 'a', label: 'One', panel: LONG }]} value="a" />,
  dialog: (
    <Stage>
      {(stage) => (
        <NockerlDialog open stage={stage} onDismiss={nothing} onConfirm={nothing} title={LONG}>
          <p>{LONG}</p>
        </NockerlDialog>
      )}
    </Stage>
  ),
  'bottom sheet': (
    <Stage>
      {(stage) => (
        <NockerlBottomSheet open stage={stage} onDismiss={nothing} title={LONG} subtitle={LONG}>
          {LONG}
        </NockerlBottomSheet>
      )}
    </Stage>
  ),
  drawer: (
    <Stage>
      {(stage) => (
        <NockerlDrawer open stage={stage} onDismiss={nothing} title={LONG} subtitle={LONG}>
          {LONG}
        </NockerlDrawer>
      )}
    </Stage>
  ),
  card: <NockerlSurface>{LONG}</NockerlSurface>,
  'node cell': <NockerlNodeCell name={LONG} status="success" footer={LONG} />,
  'empty state': <NockerlEmptyState icon={icon} title={LONG} description={LONG} />,
  'empty file explorer': <NockerlFileExplorer title={LONG} nodes={[]} expandedIds={new Set()} emptyTitle={LONG} emptyMessage={LONG} />,
  changes: <NockerlChanges files={[{ path: LONG, added: 1240, removed: 310, isWriting: true }, { path: LONG.replace('tsx', 'ts'), from: LONG, added: 12, state: 'gone' }]} onOpen={nothing} />,
  tree: <NockerlTree nodes={[{ id: 'a', kind: 'file', name: LONG }]} expandedIds={new Set()} ariaLabel="x" />,
  message: <NockerlMessage from="agent" status="failed" statusText={LONG} meta={[LONG]}>{LONG}</NockerlMessage>,
  'notice at the message box': <NockerlChatInput value={LONG} onValueChange={nothing} onSend={nothing} onMic={nothing} notice={{ line: LONG, fullText: LONG, isError: true, expanded: true, onDismiss: nothing }} />,
  'plan at the message box': <NockerlChatInput value={LONG} onValueChange={nothing} onSend={nothing} onMic={nothing} plan={{ expanded: true, items: [{ id: 'a', label: LONG, state: 'running', detail: LONG }, { id: 'b', label: LONG, state: 'blocked', detail: LONG }] }} />,
  'message box': <NockerlChatInput value={LONG} onValueChange={nothing} onSend={nothing} onMic={nothing} running={{ line: LONG, time: '3:30 PM', expanded: true, jobs: [{ id: 'a', icon, line: LONG, time: '4m 12s', onStop: nothing }] }} />,
  'system line': <NockerlSystemLine text={LONG} />,
  'open system line': <NockerlSystemLine icon={icon} text={LONG} line={LONG} time="3:12 PM" fullText={`${LONG} ${LONG}`} onCopy={nothing} defaultExpanded />,
  'system line with a status': <NockerlSystemLine status="failed" text="Job failed" line={LONG} time="3:12 PM" fullText={LONG} onCopy={nothing} defaultExpanded />,
  thinking: <NockerlThinking defaultExpanded label={LONG} detail={LONG} text={LONG} onCopy={nothing} />,
  'thinking from a parser': (
    <NockerlThinking
      defaultExpanded
      text={
        <NockerlProse density="compact">
          <ul>
            <li>{LONG}</li>
            <li>
              <input type="checkbox" disabled readOnly /> {LONG}
            </li>
          </ul>
        </NockerlProse>
      }
      onCopy={nothing}
    />
  ),
  'tool card': <NockerlToolCard icon={icon} name={LONG} line={LONG} labels={[LONG]} secondLine={LONG} status="done" time="2s" defaultExpanded />,
  'tool card with an address': <NockerlToolCard icon={icon} name="Fetch" line={LONG} secondLine={{ text: LONG, href: '#a' }} status="done" time="2s" defaultExpanded />,
  facts: <NockerlKeyValue items={[{ label: LONG, value: LONG }]} />,
  diff: <NockerlDiff path={LONG} before="a" after={LONG} wrap />,
  'code block': <NockerlCodeBlock filename={LONG} code={LONG} wrap />,
  subagent: <NockerlSubagentCard title={LONG} type={LONG} model={LONG} place={LONG} id={LONG} status="done" time="1s" tokens={LONG} prompt={LONG} result={LONG} error={LONG} stepsLabel="Steps" stepsFact={LONG} steps="x" onStop={nothing} stopError={LONG} />,
  'subagent group': <NockerlSubagentGroup title={LONG} label={LONG} facts={LONG} />,
  'subagent steps': (
    <>
      <NockerlSubagentStep kind="tool" name={LONG} />
      <NockerlSubagentStep kind="tool" name={LONG} line={LONG} />
      <NockerlSubagentStep kind="tool" name="Read" line={LONG} />
      <NockerlSubagentStep kind="thought" text={LONG} />
    </>
  ),
  'subagent tool': <NockerlSubagentTool icon={icon} name={LONG} input={LONG} result={LONG} status="done" />,
  'subagent call': <NockerlSubagentCall name={LONG} line={LONG} facts={LONG} when="2:03 PM" status="done" />,
  'name of a file': (
    <p>
      It stands in <NockerlFileLink path={LONG} line={120} lastLine={140} onOpen={nothing} />, and nobody has looked at it.
    </p>
  ),
  text: (
    <NockerlProse>
      <h2>{LONG}</h2>
      <p>{LONG}</p>
      <ul>
        <li>{LONG}</li>
      </ul>
      <blockquote>{LONG}</blockquote>
    </NockerlProse>
  ),
};

const root = createRoot(document.getElementById('picture')!);
async function draw(content: ReactNode): Promise<void> {
  await fonts;
  flushSync(() => root.render(content));
  for (let i = 0; i < 2; i++) await new Promise((next) => requestAnimationFrame(() => setTimeout(next)));
}

/** What is wrong with a few words that end here, or null. */
function wrongWith(right: number, element: Element, box: Element): string | null {
  for (let around = element; around !== box; around = around.parentElement!) {
    const { overflowX, textOverflow } = getComputedStyle(around);
    const place = around.getBoundingClientRect();
    if (overflowX === 'visible' || right <= place.right + 0.5) continue;
    // One pixel wide is for a screen reader. Dots say that there is more, and a box that scrolls has all of it.
    return place.width <= 1 || textOverflow === 'ellipsis' || overflowX === 'auto' ? null : 'is cut off';
  }
  return right > box.getBoundingClientRect().right + 0.5 ? 'runs out' : null;
}

/** Shows a part, 340 wide. */
async function shown(name: string): Promise<HTMLElement> {
  await draw(
    <div key={name} id="box" style={{ width: 340 }}>
      {PARTS[name]}
    </div>,
  );
  return document.getElementById('box')!;
}

/** Which words of a part run out of it, or are cut off without dots. */
async function runsOut(name: string): Promise<string[]> {
  const box = await shown(name);
  const found = new Set<string>();
  const words = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (words.nextNode()) {
    const element = words.currentNode.parentElement!;
    range.selectNodeContents(words.currentNode);
    const wrong = element.closest('style') ? null : wrongWith(range.getBoundingClientRect().right, element, box);
    if (wrong) found.add(`${element.className || element.tagName} ${wrong}`);
  }
  return [...found];
}

/** Where the three dots of a cut line have another color than the words that they cut. They always have the one of the box that cuts. */
async function dots(name: string): Promise<{ cut: number; wrong: string[] }> {
  const box = await shown(name);
  const range = document.createRange();
  const wrong: string[] = [];
  let cut = 0;
  for (const line of box.querySelectorAll('*')) {
    const { textOverflow, color, fontSize } = getComputedStyle(line);
    if (textOverflow !== 'ellipsis' || line.scrollWidth <= line.clientWidth) continue;
    const end = line.getBoundingClientRect().right;
    let last = line;
    const words = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    while (words.nextNode()) {
      range.selectNodeContents(words.currentNode);
      const { left, width } = range.getBoundingClientRect();
      // The dots take the place of the last letters.
      if (width > 0 && left < end - parseFloat(fontSize)) last = words.currentNode.parentElement!;
    }
    cut++;
    const its = getComputedStyle(last).color;
    if (its !== color) wrong.push(`${line.className}: ${color}, and ${last.className} is ${its}`);
  }
  return { cut, wrong };
}

/** How wide icon buttons are in a row that is far too narrow for them. */
async function widths(sizes: number[]): Promise<number[]> {
  await draw(
    <div id="box" style={{ display: 'flex', width: 60 }}>
      {sizes.map((size) => (
        <NockerlIconButton key={size} icon={icon} label="x" size={size} />
      ))}
      <span style={{ whiteSpace: 'nowrap' }}>and a few words</span>
    </div>,
  );
  return [...document.querySelectorAll('#box > button')].map((button) => button.getBoundingClientRect().width);
}

Object.assign(globalThis, { parts: Object.keys(PARTS), runsOut, dots, widths });
