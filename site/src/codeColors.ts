/**
 * codeColors.ts: the samples on these pages have the same six colors as a code block, and the same rules find their words.
 */
import { definePlugin, InlineStyleAnnotation } from '@astrojs/starlight/expressive-code';
import { codeColors, rulesFor } from '../../packages/react/src/codeColors';

export const samplesInColor = definePlugin({
  name: 'Colors of the code block',
  hooks: {
    performSyntaxAnalysis: ({ codeBlock }) => {
      const rules = rulesFor(codeBlock.language);
      if (!rules) return;
      const lines = codeColors(codeBlock.code, rules)(Infinity);
      codeBlock.getLines().forEach((line, i) => {
        let end = 0;
        for (const { text, kind } of lines[i] ?? []) {
          const inlineRange = { columnStart: end, columnEnd: (end += text.length) };
          if (kind) line.addAnnotation(new InlineStyleAnnotation({ inlineRange, color: `var(--color-code-${kind})`, italic: kind === 'comment', renderPhase: 'earliest' }));
        }
      });
    },
  },
});
