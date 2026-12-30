# Pictures

Every pull request takes pictures of the web components, in both themes, and compares them with the ones
in `approved/`. So nothing can look different without somebody noticing. Android has the same in
`packages/compose`.

The files `scenes*.tsx` say what is in the pictures.

## When the check is red

Something looks different, or it is new.

1. Download the file `pictures` below the run on GitHub and unpack it. It has every such picture before,
   after, and the difference, with each changed pixel in red.
2. Look at all of them, in both themes. Is this what should change, and nothing else?
3. If it is, run `bun run pictures:approve <folder>` and commit what it writes.
4. Write in the pull request what looks different now.

**Never approve a picture only to get a green check.**

## A new part

Add a scene to one of them. Put its states side by side into one picture, and not each into its own. A
part that changes with the width of the window gets the widths where it does. About a hundred pictures
are enough, and the whole run should stay below three minutes.

A part has to look the same in every app: with Tailwind, which takes a browser's own looks away, and without, and in whichever order the app loads
the style sheets. `reset.browser.ts` takes every scene in all of them and compares them. A part without a scene that uses paragraphs, lists or fields
goes into `reset.tsx`.

A part that draws a value, like a bar or a line, has to draw the right one. It goes into `drawn.tsx`, and `drawn.browser.ts` measures it.

A part has to bring each value that it reads, like `var(--nk-sd-surface)`, or say what counts without it. Otherwise a browser leaves out the whole
line, and nobody notices as long as the website here gives the value. `reset.browser.ts` looks for that in every scene, too.

A long path has to break, and may never run out of a part. A new one goes into `narrow.tsx`, with such a path in every text that an app gives it.

A moving thing stands still in a picture, so a scene does not have to stop it. Never show the time of day
or anything else that is different on every run.

## On another computer

```bash
(cd pictures && bunx playwright-core install chromium --only-shell)   # once
bun run build
bun run pictures button     # only this scene, or all of them without a name
```

The new pictures are in `pictures/out/after`. That is good for a quick look, but another computer may smooth
letters and corners in another way than GitHub's does. So only the check on GitHub counts, and only its
pictures can be approved.

`bun run pictures:browser` runs the tests that need a real browser, the files `*.browser.ts`. Each file has a process of its
own, because a second browser in the same one stalls at random when a lot of data goes through. With `2/3` behind it, it runs
every third file, beginning with the second one. GitHub does all of them in three jobs at the same time, beside the one that
takes the pictures.

## A new version of the browser

The version of `playwright-core` in `package.json` says which browser takes the pictures. Move it in a pull
request of its own, and expect small differences everywhere.
