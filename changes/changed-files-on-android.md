### Android

- **New: `NockerlChanges`,** what has changed in the files of a project, as on the web: how many files and lines, a mountain for each file, and below that a row for each of them. The file that is being written is a cyan peak, and sinks into a mountain when it is done. A tap on a row opens the file, and while somebody scrolls, no row moves below the finger.
- **A file can open with its change first.** `change` of a `NockerlFile` takes its text from before and the one of now, or lines that somebody has compared already. "Change", "Preview" and "Code" stand in the head of the window to choose from, and behind the folder stands how many lines are new and gone.
- **`NockerlCodeBlockSize.PAGE`,** for a `NockerlDiff` or a `NockerlCodeBlock` that fills its place: no bar, no edge, and larger letters.
- **The name of a file in the head of its window** reads from the left to the right, also in a language that is read from the right.
