// bun test preload: a happy-dom document for the *.dom.test.tsx behavior tests.
// Registers window/document/etc. as globals and flags the React act() environment.
// Additive: the pure-logic *.test.ts files never touch these globals.
// This gateway environment runs with NODE_ENV=production, which would make `react` resolve
// its production build, where `act` does not exist. Tests are tests: force the test env
// BEFORE anything imports react (this preload is the first module bun test evaluates).
process.env['NODE_ENV'] = 'test';

import { afterEach } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { isWarningOfReact, withValues } from './scripts/test-warnings.ts';

GlobalRegistrator.register();
(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true;

// In the newest browsers, whatever scrolls gives back a Promise. An effect that hands it on gives it to React as the function that cleans up, and with the next
// change the whole app is gone. TypeScript still says `void` there. So every test runs with the new answer.
for (const name of ['scroll', 'scrollTo', 'scrollBy', 'scrollIntoView'] as const) {
  const before = Element.prototype[name] as (...args: unknown[]) => void;
  Object.defineProperty(Element.prototype, name, {
    configurable: true,
    writable: true,
    value(this: Element, ...args: unknown[]): Promise<void> {
      before.apply(this, args);
      return Promise.resolve();
    },
  });
}

// A warning of React makes the test red. Nobody reads them where they stand, so a new and important one would not be
// seen either. Everything else goes on to the console as it did before.
const printed: string[] = [];
const error = console.error.bind(console);
console.error = (...args: unknown[]): void => {
  const [first, ...values] = args;
  const said = typeof first === 'string' ? withValues(first, values) : '';
  if (isWarningOfReact(said)) {
    printed.push(said);
    return;
  }
  error(...args);
};

afterEach(() => {
  const warned = printed.splice(0);
  if (warned.length > 0) {
    throw new Error(`React printed ${warned.length} warning(s) in this test:\n\n${warned.join('\n\n')}`);
  }
});
