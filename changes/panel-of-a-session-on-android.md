### Android

- **New: `NockerlSessionPanel`,** what opens below the session row inside `NockerlSessionChipsBar`: editable session name (proposal for new sessions, inline rename for existing ones), first `choice` that moves into the head from 600 dp on, optional `trailing`, round start button, and animated `page` transitions.
- **`NockerlSessionChipsBar` and `NockerlProjectPage` take `panel`, `panelAbout`, `onPanelClose`, and `panelFreeBelow`,** opening the pill downward with a straight-sided peak pointing at the target session while turning the plus into a held gray x and keeping the pill visible on a phone while a panel is open.
