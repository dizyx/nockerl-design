# Changes

The notes of the next version, as long as it is not out. Every pull request that changes something for an app has a file of its own here, so two of them never write into the same place.

```md
### React

- **New: `NockerlWindow`,** for something longer than a question: a form, a task to look at, a list to choose from.

### Android

- **A `NockerlSlider` can say a value in words,** with `valueText`: "off" instead of 0.
```

- **The name of the file** is the one of the branch: `changes/a-window-for-a-form.md`.
- **The headings** are `Every platform`, `React`, `Android` and `Swift`, and only the ones that the change is about.
- **Each point is one line.** It begins with what is new, in bold, and says what that means for an app. Something that an app has to change stands there, too.

`bun scripts/changes.ts` shows all of them together. With the next version, `bun run bump` moves them into [CHANGELOG.md](../CHANGELOG.md) and deletes the files here.
