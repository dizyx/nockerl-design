### React

- **New: `NockerlSessionPanel`,** for a new session, or for what one of them runs on. It opens out of the pill with the sessions: a `NockerlSessionChipsBar` has a `panel` now, and a small peak in the line below its row points at the session that it is about, with `panelAbout`. The plus turns into an x, and `onPanelClose` hears it. The name stands large in the panel and can be changed, and another `page` takes the place of the one before. The chat behind it stays usable, and the message box stays free below it. A `NockerlProjectPage` takes the same options and hands them on.
- **The open session never fades** in a `NockerlSessionChipsBar` with more sessions than have room. At some places, the end of the row faded through it.
