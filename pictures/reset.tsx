/**
 * reset.tsx: the page for reset.browser.ts. It has every scene of the pictures, and three with parts that have no picture but elements that a
 * browser gives a look of its own: buttons, paragraphs, lists, fields. And it reads style sheets.
 */
import './page';
import type { Scene } from './scene';
import { SCENES } from './scenes';
import { ON_TRIANGLES } from '../packages/react/src/onTriangles';
import {
  NockerlBottomSheet,
  NockerlButton,
  NockerlCalendar,
  NockerlCallout,
  NockerlChatInput,
  NockerlCheckbox,
  NockerlDivider,
  NockerlIcon,
  NockerlLink,
  NockerlListItem,
  NockerlNavItem,
  NockerlPagination,
  NockerlProse,
  NockerlRadioGroup,
  NockerlSelect,
  NockerlSlider,
  NockerlStatusDot,
  NockerlStepper,
  NockerlSubagentStep,
  NockerlSwitch,
  NockerlTable,
  NockerlTextArea,
  NockerlTextField,
  NockerlThinking,
  NockerlTodoWidget,
  NockerlToolCard,
} from '../packages/react/src/index';

const nothing = (): void => undefined;
const icon = <NockerlIcon path="M12 19h8M4 17l6-6-6-6" />;
const STEPS = [{ label: 'Pictures', description: 'Look at them' }, { label: 'Yes' }, { label: 'Release' }];
/** Two badges, as they stand on top of many readme files. */
const BADGE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='72' height='20'%3E%3Crect width='72' height='20' fill='%2330a46c'/%3E%3C/svg%3E";

const MORE: Scene[] = [
  {
    name: 'fields',
    widths: [411],
    // The bubble above the thumb comes out under the mouse.
    mouse: '.nk-sl__thumb',
    show: () => (
      <div className="column">
        <NockerlSlider label="Temperature" value={40} onChange={nothing} style={{ marginTop: 32 }} />
        <NockerlTextField label="Name" value="Nockerl" helperText="As it stands in the list" />
        <NockerlTextField label="Short name" value="nockerl" maxLength={12} helperText="Without spaces" />
        <NockerlTextArea label="What it is for" value={'One line\nand a second one'} helperText="For everybody" />
        <NockerlTextArea label="What should it do?" value="Water it" onMic={nothing} accessory={<NockerlButton size="sm" variant="ghost" text="Personal 2" />} />
        <NockerlTextArea label="What should it do?" value="" recording={{ phase: 'recording', elapsedLabel: '0:48', onCancel: nothing, onDone: nothing }} />
        <NockerlSelect label="Model" options={[{ value: 'a', label: 'coder-small' }]} value="a" onChange={nothing} helperText="On our own machines" />
        <NockerlChatInput value="What is new?" onValueChange={nothing} onSend={nothing} onMic={nothing} onAttach={nothing} />
        <NockerlCheckbox checked label="Ask first" description="Before anything is deleted" />
        <NockerlSwitch checked label="Sound" description="When a task is done" />
        <NockerlRadioGroup label="Size" value="s" options={[{ value: 's', label: 'Small' }, { value: 'l', label: 'Large' }]} />
      </div>
    ),
  },
  {
    name: 'words in a sheet',
    widths: [411],
    waitFor: '[role=dialog][data-shown=true]',
    show: () => (
      <div style={{ height: 800 }}>
        <NockerlBottomSheet open title="Nothing is running" onDismiss={nothing}>
          <p>Both tools are done.</p>
          <p>What they said stands in the chat.</p>
        </NockerlBottomSheet>
      </div>
    ),
  },
  {
    name: 'lists',
    widths: [411],
    show: () => (
      <div className="column">
        <div>
          <NockerlNavItem label="Tasks" icon={icon} active count={{ value: 3 }} />
          <NockerlNavItem label="Notes" icon={icon} count={{ value: 1, tone: 'attention' }} />
        </div>
        <div>
          <NockerlListItem primary="Version" value="2.5.0" chevron />
          <NockerlListItem primary="Closed" expandable details={<NockerlLink href="#closed">Nobody sees this one</NockerlLink>} />
          <NockerlListItem primary="Open" secondary="With a text" expandable expanded details={<NockerlLink href="#open">This one can be seen</NockerlLink>} />
        </div>
        <NockerlTable
          rows={['tokens', 'react']}
          columns={[{ key: 'name', header: 'Package', render: (name) => name }, { key: 'size', header: 'Size', align: 'end', mono: true, render: () => '12 kB' }]}
          footer={() => (
            <tr>
              <th scope="row">Together</th>
              <td>24 kB</td>
            </tr>
          )}
        />
        <NockerlStepper steps={STEPS} current={1} orientation="vertical" />
        <NockerlStepper steps={STEPS} current={1} orientation="horizontal" onStepClick={nothing} />
        <div className="row">
          <NockerlPagination page={2} pageCount={9} onChange={nothing} />
          <NockerlPagination page={2} pageCount={9} onChange={nothing} variant="compact" />
          <NockerlDivider orientation="vertical" />
          <NockerlStatusDot status="success" label="Online" />
          <NockerlStatusDot status="error" outline ariaLabel="Busy" />
        </div>
        <NockerlTodoWidget items={[{ label: 'Look at the pictures', state: 'done' }, { label: 'Say yes', state: 'pending' }]} />
        <NockerlCalendar view={{ y: 2026, m: 11 }} today={{ y: 2026, m: 11, d: 28 }} selected={{ y: 2026, m: 11, d: 30 }} onPick={nothing} />
      </div>
    ),
  },
  {
    name: 'words',
    widths: [411],
    show: () => (
      <div className="column">
        <NockerlProse>
          <p>
            <img src={BADGE} alt="" /> <img src={BADGE} alt="" />
          </p>
          <p>
            Two pictures stay in one line, as does a number<sup>1</sup>, H<sub>2</sub>O, <kbd>Esc</kbd>, <samp>ok</samp> and <small>small words</small>.
          </p>
          <blockquote>
            <h3>A heading in a quote</h3>
            <p>And a paragraph.</p>
          </blockquote>
          <ol>
            <li>One</li>
            <li>Two</li>
          </ol>
          <dl>
            <dt>Term</dt>
            <dd>What it is</dd>
          </dl>
          <pre>
            <code>{'if (yes) {\n\tgo();\n}'}</code>
          </pre>
          <section>
            <h2>Footnotes</h2>
            <ol>
              <li>Below everything</li>
            </ol>
          </section>
        </NockerlProse>
        {/* A tab is as wide as four letters. */}
        <NockerlThinking defaultExpanded text={'First\tthis, and then\n\tthat.'} />
        <NockerlToolCard icon={icon} name="Bash" line={'printf\tone'} fullText={'printf\tone\ntwo'} status="done" defaultExpanded />
        <NockerlToolCard icon={icon} name="Wake-up" secondLine={'to look\t\twhether the build is through, and to start the next one'} status="done" defaultExpanded />
        <NockerlSubagentStep kind="tool" name="bash" line={'printf\tone'} />
        <NockerlSubagentStep kind="task" text={'Look for\ttabs'} />
        <NockerlCallout title="Note">
          <p>
            Words with <code>code</code> in them.
          </p>
        </NockerlCallout>
      </div>
    ),
  },
];

/** Cuts a selector where one of these letters stands outside of all brackets. */
function cut(selector: string, at: RegExp): string[] {
  const pieces = [''];
  let depth = 0;
  for (const letter of selector) {
    if (/[([]/.test(letter)) depth++;
    if (/[)\]]/.test(letter)) depth--;
    if (depth === 0 && at.test(letter)) pieces.push('');
    else pieces[pieces.length - 1] += letter;
  }
  return pieces;
}

/** The last element in a selector. The rule is about that one. */
const lastOf = (selector: string): string => cut(selector, /[ >+~]/).at(-1)!;

/** The selectors of a rule, one by one. ":is(th, td)" at the end of one are two. */
function selectorsOf(text: string): string[] {
  return cut(text, /,/).flatMap((one) => {
    const [selector, last] = [one.trim(), lastOf(one.trim())];
    const either = /:(?:is|where)\(((?:[^()]|\([^()]*\))*)\)/.exec(last);
    if (!either) return [selector];
    return cut(either[1]!, /,/).flatMap((name) => selectorsOf(selector.slice(0, -last.length) + name.trim() + last.replace(either[0], '')));
  });
}

/** How to recognize an element: by each of its classes, or by what comes after the last class, like "thead th". "nk-btn--sm" is one more class of a "nk-btn". */
function namesOf(selector: string, sheet: string): string[] {
  const drawn = /::[a-z-]+$/.exec(selector)?.[0] ?? '';
  const plain = selector.replace(/::[a-z-]+$|:(?:not|has|nth-[a-z-]+)\((?:[^()]|\([^()]*\))*\)|\[[^\]]*\]/g, '').replace(/:[a-z-]+/g, '');
  const classes = [...lastOf(plain).matchAll(/\.([\w-]+)/g)].flatMap(([, name]) => [name!, name!.split('--')[0]!]);
  return (classes.length > 0 ? classes : [`${sheet} ${plain.replace(/.*\.[\w-]+/, '')}`]).map((name) => name + drawn);
}

const probe = document.body.appendChild(document.createElement('div'));
/** Whether a rule has a padding or an edge. A length of the part itself is not known here, so it counts as 1. */
function takesRoom(style: CSSStyleDeclaration): boolean {
  probe.style.cssText = style.cssText.replace(/var\(--nk-[\w-]+\)/g, '1px');
  const now = getComputedStyle(probe);
  return ['top', 'right', 'bottom', 'left'].some((side) => parseFloat(now.getPropertyValue(`padding-${side}`)) + parseFloat(now.getPropertyValue(`border-${side}-width`)) > 0);
}

/** How many rules have a padding or an edge, and which of them are about an element that is not measured with both. */
function measure(sheets: Record<string, string>): { rules: number; left: string[] } {
  const measured = new Set<string>();
  const found: { rule: string; names: string[] }[] = [];
  const walk = (rules: CSSRuleList, sheet: string): void => {
    for (const rule of rules) {
      if (rule instanceof CSSStyleRule) {
        const about = selectorsOf(rule.selectorText).map((selector) => namesOf(selector, sheet));
        if (rule.style.boxSizing === 'border-box') about.flat().forEach((name) => measured.add(name));
        if (takesRoom(rule.style)) found.push(...about.map((names) => ({ rule: `${sheet}: ${rule.selectorText}`, names })));
      }
      if ('cssRules' in rule) walk(rule.cssRules as CSSRuleList, sheet);
    }
  };
  for (const [name, text] of Object.entries(sheets)) {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(text);
    walk(sheet.cssRules, name);
  }
  return { rules: found.length, left: found.filter(({ names }) => !names.some((name) => measured.has(name))).map(({ rule }) => rule) };
}

/** What a rule adds to an element: something drawn, like "::before", or a state, like ":hover". */
const EXTRA = /::[a-z-]+|(?<![(,\s>+~]):(?:hover|active|focus|focus-visible|focus-within)\b/g;

/** Whether an element belongs to a `@scope`: below its start, and with none of its ends in between. */
function belongs(element: Element, { start, end }: CSSScopeRule): boolean {
  for (let at: Element | null = element; at; at = at.parentElement) {
    if (at.matches(start!)) return true;
    if (end && at.matches(end)) return false;
  }
  return false;
}

/**
 * Which lines of ours read a value that nobody gives. Then a browser leaves out the whole line, as if nobody had written it. The last line about
 * the same property counts, as in our sheets a special case comes after the general one. A state counts as if it was on.
 */
function read(): { lines: number; missing: string[] } {
  const last = new Map<Element, Map<string, string>>();
  const walk = (rules: CSSRuleList, parent: string, scope: CSSScopeRule | null): void => {
    for (const rule of rules) {
      if (rule instanceof CSSMediaRule && !matchMedia(rule.conditionText).matches) continue;
      if (rule instanceof CSSScopeRule) walk(rule.cssRules, `:is(${rule.start})`, rule);
      else if (rule instanceof CSSStyleRule) {
        const own = rule.selectorText.replace(/&|:scope\b/g, parent);
        const selector = own.replace(EXTRA, '');
        const lines = cut(rule.style.cssText, /;/).map((line) => line.trim()).filter((line) => line !== '' && !line.startsWith('--'));
        for (const element of lines.length > 0 && CSS.supports(`selector(:is(${selector}))`) ? document.querySelectorAll(selector) : []) {
          if (scope && !belongs(element, scope)) continue;
          const of = last.get(element) ?? new Map<string, string>();
          last.set(element, of);
          const style = getComputedStyle(element);
          for (const line of lines) {
            // What asks for the triangles is left out everywhere else, and that is what it is for.
            const missing = [...line.replace(ON_TRIANGLES, '').matchAll(/var\((--[\w-]+)\)/g)].some(([, name]) => style.getPropertyValue(name!) === '');
            of.set((own.match(EXTRA)?.join('') ?? '') + line.slice(0, line.indexOf(':')), missing ? `${own} { ${line} }` : '');
          }
        }
        walk(rule.cssRules, `:is(${own})`, scope);
      } else if ('cssRules' in rule) walk(rule.cssRules as CSSRuleList, parent, scope);
    }
  };
  for (const sheet of document.styleSheets) if ((sheet.ownerNode as HTMLElement).dataset['href']?.includes('nockerl-')) walk(sheet.cssRules, '', null);
  const lines = [...last.values()].flatMap((of) => [...of.values()]);
  return { lines: lines.length, missing: [...new Set(lines.filter(Boolean))] };
}

SCENES.push(...MORE);
Object.assign(globalThis, { scenes: SCENES.map(({ name, widths, high, waitFor, mouse, focus }) => ({ name, widths, high, waitFor, mouse, focus })), measure, read });
