### Android

- **New: `NockerlChanges`,** listing the files that have changed in a project, with mountains above, a cyan peak for a file being written, expandable rows after eight, and rows that hold still while scrolling or under a finger.
- **`NockerlFileViewer` opens a file with its change first** when given `NockerlFile.change` (`NockerlFileChange`), switching between Change, Preview, and Code, showing line counts or "new file" in the head, and waiting while the change loads.
- **`NockerlDiff` and `NockerlCodeBlock` support `NockerlCodeBlockSize.PAGE`**, filling their place without a bar or edge and scrolling on their own.
