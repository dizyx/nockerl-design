// Flat ESLint config for @dizyx/nockerl-react (ESLint v9+). Mirrors the docs-site
// toolchain (eslint + @eslint/js + typescript-eslint, pinned to the same versions the
// repo already locks) and adds react-hooks, since this package IS a React component
// library. Run from this dir via the root `lint:react` script. Only src is linted;
// the generated dist output is ignored.
//
// Ruleset rationale:
//  - typescript-eslint `recommended` is the base (real correctness checks, no
//    type-aware/perf-heavy rules, keeping CI fast and matching the non-type-aware
//    posture the site config uses).
//  - no-unused-vars runs via @typescript-eslint (the base rule is off in recommended)
//    with a leading-underscore escape hatch, matching the codebase's intentional
//    "destructure-and-discard" convention (e.g. Switch pulls `label: _label` out of
//    `rest` so it can't leak onto the DOM node).
//  - react-hooks/rules-of-hooks = error (a violation is always a real bug);
//    exhaustive-deps = warn (advisory; the tree is currently clean).
//  - no-debugger = error, no-console limited to warn/error (the compose guard
//    legitimately console.warns on contract violations).
//  - no <style> written by hand: ComponentStyles is the one place for it.
//  - no dangerouslySetInnerHTML: a text that comes from elsewhere could run a script.
//  - an option that can be left out also takes undefined, for apps with exactOptionalPropertyTypes.
//  - no element of the page in an expect. This one asks the compiler, so only the tests are read with types.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import noElementInExpect from '../../scripts/eslint/no-element-in-expect.mjs';

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    languageOptions: {
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      // Unused-symbol detection: keep `_`-prefixed identifiers as intentional discards.
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
          ignoreRestSiblings: true,
        },
      ],
      // React Hooks correctness.
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      // General hygiene.
      'no-debugger': 'error',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'JSXOpeningElement[name.name="style"]',
          message: 'Use <ComponentStyles>. A <style> of its own is in the page once for every single component.',
        },
        {
          selector: ':matches(JSXAttribute[name.name="dangerouslySetInnerHTML"], Property[key.name="dangerouslySetInnerHTML"])',
          message: 'Take a ReactNode and render it. HTML in a text would run, also a script in it.',
        },
        {
          selector: 'CallExpression[callee.name="useEffect"] > :function :function TSNonNullExpression[expression.property.name="current"]',
          message: 'A part that goes has empty refs a moment before its useEffect ends. Take useLayoutEffect, or look whether there is still something in it.',
        },
        // ReactNode and unknown have it already.
        ...['TSPropertySignature[optional=true][typeAnnotation.typeAnnotation.type!=/^TS(Union|Unknown|Any)/]:not([typeAnnotation.typeAnnotation.typeName.name="ReactNode"])', 'TSPropertySignature[optional=true] > TSTypeAnnotation > TSUnionType:not(:has(TSUndefinedKeyword, TSTypeReference[typeName.name="ReactNode"]))'].map((selector) => ({
          selector,
          message: 'Write `name?: string | undefined`. Otherwise an app with exactOptionalPropertyTypes cannot pass a value that may be missing.',
        })),
      ],
    },
  },
  {
    files: ['src/ComponentStyles.tsx'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    files: ['**/*.test.{ts,tsx}'],
    languageOptions: { parserOptions: { project: './tsconfig.tests.json', tsconfigRootDir: import.meta.dirname } },
    plugins: { nockerl: { rules: { 'no-element-in-expect': noElementInExpect } } },
    rules: { 'nockerl/no-element-in-expect': 'error' },
  },
);
