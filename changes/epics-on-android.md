### React

- **The letters in a list of tasks are smaller,** as large as the ones of a chat: 14 for the name and 12 for the small line below it, with a sign of 30. They were 18 and 14, with a sign of 36. That is so in a `NockerlTaskList`, a `NockerlTaskRow` and `NockerlTaskProjects`, where the name of a project has 16 now. A `NockerlTaskSign` in its size `md` is 30 wide.
- **A task can hold others, like an epic.** With `tasks`, it has an arrow at the end of its row that shows and hides them, one step further in and on a thin line. "3 of 6" counts them, and `more` says how many the app does not give. As long as they are hidden and one of them waits, the epic has the yellow hand. All are closed at first: `onUnfoldedChange` says which ones are open, and `firstUnfolded` takes that.

### Android

- **The letters in a list of tasks are smaller,** as large as the ones of a chat: 16 for the name instead of 18. That is so in a `NockerlTaskList`, a `NockerlTaskRow` and `NockerlTaskProjects`, where the name of a project has 16 in every card.
- **A task can hold others, like an epic,** as on the web. With `tasks`, it has an arrow at the end of its row that shows and hides them, one step further in and on a thin line. "3 of 6" counts them, and `more` says how many the app does not give. As long as they are hidden and one of them waits, the epic has the yellow hand. All are closed at first: `onUnfoldedChange` says which ones are open, and `firstUnfolded` takes that.
