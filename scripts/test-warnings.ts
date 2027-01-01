/**
 * test-warnings.ts: which of the messages that React prints on its way out is a warning.
 *
 * The tests of the web parts hold React to it: a warning that React prints makes the test red, so a new one cannot
 * stand there unread. `test-setup.ts` does that, and this is the list that it knows.
 */

/** A part of a message that only a warning of React has. The case of it says nothing. */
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

/** Whether a text that React printed is one of its warnings, and not something else that the code under it printed. */
export function isWarningOfReact(text: string): boolean {
  const low = text.toLowerCase();
  return text.startsWith('Warning:') || text.includes('act(') || TELLS.some((tell) => low.includes(tell));
}

/**
 * A text of React with the values behind it put in. React calls `console.error` with a format such as
 * `"An update to %s inside a test"` and the name of the part as the first value, and only the two together read.
 */
export function withValues(format: string, values: readonly unknown[]): string {
  let at = 0;
  const filled = format.replace(/%s/g, (flag) => (at < values.length ? String(values[at++]) : flag));
  const rest = values.slice(at).map((one) => String(one));
  return rest.length > 0 ? `${filled} ${rest.join(' ')}` : filled;
}
