import { expect, test } from 'bun:test';
import { isWarningOfReact, withValues } from './test-warnings';

test('a warning of React is one, and what a part prints is not', () => {
  const warnings = [
    'An update to NockerlFilterPill inside a test was not wrapped in act(...).',
    'Warning: Each child in a list should have a unique "key" prop.',
    'Warning: React does not recognize the `fullWidth` prop on a DOM element.',
    'Warning: Invalid DOM property `class`. Did you mean `className`?',
    'Error: Received `true` for a non-boolean attribute `open`.',
    'In HTML, <div> cannot be a descendant of <p>.',
    'Hydration failed because the server rendered HTML did not match the client.',
    'Maximum update depth exceeded.',
    "Can't perform a React state update on an unmounted component.",
    'Encountered two children with the same key, `a`.',
    'Invalid hook call. Hooks can only be called inside of the body of a function component.',
    'A component is changing an uncontrolled input to be controlled.',
    'A component is changing a controlled input to be uncontrolled.',
  ];
  const others = [
    'something went wrong',
    '',
    'not found: /tmp/a.png',
    'the clipboard is not there',
    'Error: expected 2, got 3',
  ];
  expect(warnings.filter((one) => !isWarningOfReact(one))).toEqual([]);
  expect(others.filter(isWarningOfReact)).toEqual([]);
});

test('the values behind a text of React stand in it, and what has no place goes behind it', () => {
  expect(withValues('An update to %s inside a test was not wrapped in act(...).', ['NockerlFilterPill'])).toBe(
    'An update to NockerlFilterPill inside a test was not wrapped in act(...).',
  );
  expect(withValues('Warning: %s and %s.', ['one', 2])).toBe('Warning: one and 2.');
  expect(withValues('Warning: %s.', [])).toBe('Warning: %s.');
  expect(withValues('Warning: one.', ['extra'])).toBe('Warning: one. extra');
  expect(withValues('no value here', ['a', 'b'])).toBe('no value here a b');
});
