### React

- **Whoever leaves a page with a `NockerlWidgetGrid` no longer finds an error in the console.** In its last moment the grid heard that it has no size any more, and looked for itself. The same could happen to a `NockerlNavLine` with a finger on one of its signs, and to an open `NockerlFilterPill`. Every part now has a test that takes its page away.
