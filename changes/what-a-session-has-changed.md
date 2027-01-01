### React

- **New: `NockerlChanges`,** the files that have changed in a project, the newest first. Above them stand how many files and lines that are, and a mountain for each file: the higher it is, the more has changed. The one that is being written right now is a cyan peak, and sinks into its mountain when it is done. A click on a row opens the file. Its large number has a new token, on every platform: `--font-size-40`.
- **A `NockerlFileViewer` can begin with what has changed in a file.** `change` has the text from before and the one from now, or says why there is nothing to compare. "Change" and "Code" stand in the head of the window then, and how many lines are new and gone. A new file says so behind its folder, and one that is gone has only its change.
- **`NockerlTree` and `NockerlFileExplorer` have `quiet`:** gray, and without a card. For all files, below the few that have changed.
- **`NockerlDiff` has `size="page"`.** It fills the place in which it stands, without a head and without an edge.
