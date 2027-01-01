/**
 * test-warnings.ts: which text on the console is a warning of React.
 *
 * A warning inside a test makes that test red, so a new one cannot stand there unread. `test-setup.ts` does that, and
 * this is the list it goes by.
 */

/** Words that only stand in a warning of React, all in small letters. */
const TELLS = [
  'each child in a list',
  'react does not recognize',
  'invalid dom property',
  'received `',
  'cannot be a descendant',
  'hydration',
  'maximum update depth',
  'state update on',
  'encountered two children with the same key',
  'invalid hook call',
  'changing an uncontrolled input',
  'changing a controlled input',
];

/** Whether a text is a warning of React, and not something that the code under test has printed. */
export function isWarningOfReact(text: string): boolean {
  const low = text.toLowerCase();
  return text.startsWith('Warning:') || text.includes('act(') || TELLS.some((tell) => low.includes(tell));
}

/**
 * The text that somebody would read on the console. React passes a format such as `"An update to %s inside a test"`
 * and the name of the part as a value behind it.
 */
export function withValues(format: string, values: readonly unknown[]): string {
  let at = 0;
  const filled = format.replace(/%s/g, (flag) => (at < values.length ? String(values[at++]) : flag));
  const rest = values.slice(at).map((one) => String(one));
  return rest.length > 0 ? `${filled} ${rest.join(' ')}` : filled;
}
