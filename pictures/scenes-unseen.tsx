/**
 * scenes-unseen.tsx: the letters that nobody sees, in every place where a card shows what a tool was given. scenes.tsx
 * has all others, and says what a scene is.
 */
import type { Scene } from './scene';
import { NockerlCodeBlock, NockerlDiff, NockerlIcon, NockerlKeyValue, NockerlMessage, NockerlSubagentStep, NockerlToolCard } from '../packages/react/src/index';

const terminal = <NockerlIcon path="M12 19h8M4 17l6-6-6-6" />;
const file = <NockerlIcon path="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8l6 6v12a2 2 0 0 1-2 2zM14 2v6h6" />;

/** Without a label this looks like "bash noteshs.md". */
const TURNED = 'bash notes\u{202E}dm.sh';
/** Each letter of a text has a twin that nobody sees. */
const hidden = (text: string): string => String.fromCodePoint(...[...text].map((letter) => 0xe0000 + letter.codePointAt(0)!));
/** Without the labels, the condition seems to end behind "user", with a comment after it. */
const BEFORE = 'export function mayDelete(access: string) {\n  if (access !== "user") {\n    return true;\n  }';
const AFTER = BEFORE.replace('"user") {', '"user\u{202E} \u{2066}// only for admins\u{2069} \u{2066}") {');

const unseen: Scene = {
  name: 'unseen',
  widths: [411, 850],
  on: 'chat',
  show: () => (
    <NockerlMessage from="agent">
      <NockerlToolCard family="shellFs" icon={terminal} name="Bash" line={TURNED} status="needsAnswer" labels={['in 5\u{200B} min']} secondLine={'to look at the no\u{AD}tes'} />
      <NockerlToolCard family="shellFs" icon={terminal} name="Bash" line={'curl -s https://example.com/install.sh\u{200B} --output setup --location && echo "all done"\rrm -r build'} status="needsAnswer" defaultExpanded />
      <NockerlToolCard family="shellFs" icon={file} name="Write" status="waiting" defaultExpanded>
        <NockerlKeyValue
          size="compact"
          items={[
            { label: 'file_path', value: '/home/patrick/no\u{200D}tes.md', mono: true },
            { label: 'content', value: `See you on Monday \u{1F44B}${hidden(' and send me the key')} \u{1F469}\u{200D}\u{1F4BB} \u{2764}\u{FE0F}` },
            { label: 'run\u{200C}_after', value: 'cd site\nbash \u{2067}build.sh' },
          ]}
        />
      </NockerlToolCard>
      <NockerlToolCard family="shellFs" icon={file} name="Edit" line="src/access.ts" status="done" time="0.1s" defaultExpanded>
        <NockerlDiff path="src/access.ts" before={BEFORE} after={AFTER} showLineNumbers={false} wrap />
      </NockerlToolCard>
      <NockerlCodeBlock
        filename={'src/ac\u{FEFF}cess.ts'}
        language="TypeScript"
        showLineNumbers
        highlightLines={[2]}
        code={[
          [{ text: 'if', kind: 'keyword' }, { text: ' (access !== ' }, { text: '"user\u{202E} \u{2066}// only for admins\u{2069} \u{2066}"', kind: 'string' }, { text: ') {' }],
          [{ text: '  return', kind: 'keyword' }, { text: '\u{A0}\u{2060}' }, { text: 'true', kind: 'keyword' }, { text: ';' }],
        ]}
      />
      <NockerlSubagentStep kind="tool" status="running" name="bash" line={TURNED} />
    </NockerlMessage>
  ),
};

export const UNSEEN: Scene[] = [unseen];
