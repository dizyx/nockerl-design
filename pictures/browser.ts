/**
 * browser.ts: runs the tests that need a real browser, one file after the other. Each file has a process of its own, because a second browser in the same one
 * stalls at random when a lot of data goes through.
 *
 *   bun run pictures:browser        all of them
 *   bun run pictures:browser 2/3    every third one, beginning with the second. So GitHub does all of them in three jobs at the same time.
 */
import { Glob } from 'bun';

const [part, of] = (Bun.argv[2] ?? '1/1').split('/').map(Number) as [number, number | undefined];
if (!of || !(part >= 1 && part <= of)) throw new Error(`"${Bun.argv[2]}" is no part of them. It has to look like 2/3.`);
const files = [...new Glob('*.browser.ts').scanSync(import.meta.dir)].sort().filter((_, i) => i % of === part - 1);

// One that fails says nothing about the others, so all of them run.
const failed = files.filter((file) => Bun.spawnSync([process.execPath, 'test', `./${file}`], { cwd: import.meta.dir, stdio: ['inherit', 'inherit', 'inherit'] }).exitCode !== 0);
console.log(failed.length ? `\n✗ ${failed.length} of ${files.length} files failed: ${failed.join(', ')}` : `\n✓ ${files.length} passed`);
process.exit(failed.length ? 1 : 0);
