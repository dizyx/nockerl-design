# Changelog

What changed in each version, for somebody upgrading. Every platform shares one version number, so each entry says which platforms it affects. The same notes are on the [Releases page](https://github.com/dizyx/nockerl-design/releases).

## 2.24.1

Released 2027-01-02. One repair for a wide card, and nothing else.

### Every platform

- **The name of an open part in `NockerlCutCard` keeps its distance to the line above it,** on React and Android, when the parts lie below each other in a wide card, as on an unfolded phone. The line comes down further there, and it came close to the name or even ran through it. Up to a width of 419 nothing changes.

## 2.24.0

Released 2027-01-02. A whole page can be one card now, cut into its parts by slanted lines, and Android has rows for settings. The page of a filter gets fainter towards its pill. The rest are small repairs, and no app has to change anything.

### Every platform

- **New: `NockerlCutCard`,** one card that is cut into parts by slanted lines. A closed part shows only its name and its sign, along the slant. A tap opens it in its place, and both turn straight and cyan. Below 980 of its own width the parts lie below each other, and from there on beside each other. It is for React and Android.
- **The names in `NockerlGroundChoice` lie along the slant** when the grounds lie below each other, and the chosen one turns straight. On React and Android.
- **The page of a filter gets fainter towards the pill,** on React and Android, so the words of a card no longer stand right beside the words of the pill. At the end of the page and while the pill has fallen off it, the page is whole again. An app has nothing to do for it.
- **The row of sessions fades only as far as something stands behind its edge,** on React and Android. So a row that is a few pixels too long no longer covers its plus.
- **`NockerlProjectPage` has `defaultToolOpen`,** on React and Android: it opens `tool` in the beginning also where that comes from below, as for an address that leads right to a tool.
- **A `NockerlNavGroup` can have an `id`,** on React and Android. With it, the list of all projects stays at the same organization when that gets another name, and two of them can have the same one. `onEditGroup` calls with that `id`, and with the name where there is none.
- **The tag of an open message box keeps its place when there is little room,** on React and Android. It never goes away, and it never touches the one beside it. Its arrow comes when there is room for it, and no other tag goes away or gets shorter for it. Only "2 running" can become its number.

### React

- **A quiet `NockerlSelect` at the end of a `NockerlListItem`** has its arrow in one line with the other controls there.
- **The `id` of an app counts** in `NockerlTextArea`, `NockerlTextField` and `NockerlCheckbox`. Before, the label and the words below the field pointed to another one.
- **`NockerlFacetedBackground` is sharp in a browser that only pretends to be a phone,** as in tests with a scale of 2. On a real screen nothing changes.

### Android

- **`NockerlCutCard` is the page itself:** it scrolls, with `contentPadding`, with `scrollState`, and with `above` for what scrolls away with it. Closed parts fill the rest of the screen. In something that scrolls already, it is as high as its parts need.
- **New: `NockerlListItem`,** a flat row for settings and lists: a sign, one or two lines of words, controls at its end, an arrow, a tone for what is dangerous, and a thin line between two of them. A screen reader says it as one, and the controls in it stay on their own.
- **`NockerlSelect` and `NockerlCombobox` have `optionEnabled`,** for an option that nobody can choose right now. It is gray, the keys go past it, and a screen reader says so. What is chosen already can be one of these.
- **`NockerlTextArea` and `NockerlSearchField` say their name to a screen reader,** also when the placeholder says the same.

## 2.23.1

Released 2027-01-02. Only repairs, and no app has to change anything. Most of them belong to the choice of a ground, above all on the Mac. On Android, an open message box comes to rest when nothing on it moves.

### Every platform

- **The longest name fits in `NockerlGroundChoice`,** also where its strips stand beside each other in a narrow place. Between 560 and 637 the open strip is a little wider than before, and from there on nothing has changed.

### React

- **The focus ring of `NockerlGroundChoice` is as thick at the lower edge as everywhere else.** Beside each other, it was three times as thick there.

### Android

- **The label of a `NockerlChip` stays on one line.** Where a chip had no room for it, a word was broken in the middle ("Disab", and "led" below it). Now it ends with three dots.
- **`NockerlGroundChoice` has room for larger letters.** With letters 1.3 times as large, its strips stand beside each other from 728 dp on, and the open one is wide enough for its name.
- **The message box comes to rest while it is open.** On a narrow phone with a question, a plan, something that runs and "Stop" on its line, an open list of what runs asked for a new picture again and again, for as long as it was open. The same happened when the last job ended just while the box went over to the plan. That costs no battery any more.

### Swift

- **While a strip of `NockerlGroundChoice` opens, its picture is there from the beginning.** Before, one could see plain cyan, and the name twice. Now the name turns from standing to lying, as on the web.
- **The focus ring of `NockerlGroundChoice` only comes with a key:** with Tab or an arrow, and not after a click or when a window opens. It moves neither the picture nor the name any more.
- **VoiceOver says what is chosen in `NockerlGroundChoice` and in `NockerlTabs`.** It always said the last one before. Each of them is still one stop for Tab, and a click gives it the keyboard.
- **The Delete key closes the open tab of `NockerlTabs`,** when its tabs can be closed, as on the web. Until now the key of a Mac did nothing.

## 2.23.0

Released 2027-01-02. A select can be nothing but words and an arrow, for the last line of another field. The files of a project have their tree on Android, too. A row that leads to another website says so by itself, and the three dots of the line light up for the page behind them.

### React

- **A quiet `NockerlSelect` (`quiet`), and `note` on `NockerlSelectOption`.** Closed, a quiet select is only the chosen words, an optional gray `note`, and a small arrow, for places that already have a ground of their own such as the last line of a `NockerlTextArea`. `note` also shows behind the chosen name in a normal select.
- **A row of `NockerlWidgetRows` and `NockerlWidgetTable` tells by itself when its address leads to another website:** leaving `external` out checks the address against the origin of the page, so `hrefOf` on `NockerlWidget` gets the external sign and a new tab without extra props. Explicit `external: true` and `external: false` still count as given.
- **The three dots of `NockerlNavLine` turn cyan when the open page stands behind them,** across the top and at the side, while keeping their unread count.

### Android

- **New: `NockerlTree`,** for things in things, like the files of a project: a tap on a folder opens or closes it, and a tap on a file chooses it and hands over its row, so that a `NockerlFileViewer` can grow out of it. On Android a tree is always the quiet one: gray and thin, without a card and without a color for a type of file.
- **A quiet `NockerlSelect` (`quiet = true`).** Closed, it shows only the chosen words, their note from `optionWhenChosen`, and a small arrow with a 48dp touch target that adds no height to its line, while opening the same list 6dp below.
- **New: `isExternal` at `NockerlWidget`,** so an app can mark rows and table rows of `body` and `largeBody` that lead to another website by the `id` the server sent.
- **The three dots of `NockerlNavLine` turn cyan when the open page stands behind them,** across the top and at the side, matching the web.
- **Names in `NockerlPageHead` keep all the height they need** in every look and at larger font scales, so `didOverflowHeight` stays `false` without shifting any pixel.

## 2.22.0

Released 2027-01-02. The ground behind everything is a new one, and there are eight of it to choose from. What a project is has a place of its own, a fork flies into the pill, and the logo of a program can be the sign of its session. The web gets a search field and a combobox, and the message box on Android shows what a session has planned.

### React

- **The ground is another one, and there are eight of it:** Plates comes without anything else, and Folded paper, Lines, Mountains, Terraces, Twist, Needles or Ribbons can take its place. `ground` chooses one for a `NockerlFacetedBackground`, and `data-ground` on `<html>` chooses it for the whole page.
- **It moves evenly,** 30 pictures a second from the graphics chip, and no gray jumps to the next one. After two minutes without anybody there it comes to rest, so a page that stays open costs nothing.
- **A message sends a wave through the ground.** `NockerlChatInput` does that by itself, and an app calls `nockerlWave('answer')` when an answer comes.
- **New: `NockerlGroundChoice`,** for the settings, right below light and dark. It is one picture, cut into eight, and the chosen ground opens. `NOCKERL_GROUND_LIST` has their names.
- **A fork flies.** A session that has found two ideas gets a row for each of them in its panel, and one tap starts a session for each row. Every row then goes up into the pill and is the chip of its session from that moment on. `NockerlPanelRow` marks such a row, and `from` at a `NockerlSession` says which one it has come out of. The app gives the new sessions and takes `panel` away in one go. Without `from`, a session grows into the pill as before.
- **The arrow of a `NockerlSessionPanel` can stand below its rows,** with `foot`. What an app gives there stands at the start of a last line, like the button for another row, and the arrow of `onStart` stands at its end. The line stays in view while the rows scroll.
- **New: the logo of a program can be the sign of a session,** with `harness` (`NockerlHarness`: a `name` and a `logo`) at `NockerlSession` and `NockerlSessionChip`. A ring turns around it while the session works, and a cyan dot at its corner says that something is new. The yellow hand and the red x take its place. A screen reader says the name of the program right behind the name of the session.
- **What a project is has a place of its own.** A `NockerlTool` with `isAbout: true` has no sign in the pill. A click on the name of the project opens it, in `NockerlProjectPage`, or in the open row of `NockerlNavLine` while the names stand beside the page, and a second click closes it.
- **The list with all projects can lead to an organization,** with `onEditGroup` at `NockerlNavLine`: a pencil stands behind the name of the open one.
- **New: `NockerlSearchField`,** for a list that gets shorter while somebody types: an x and Escape clear it, a hint says which key leads there, and a ring turns while the app still looks. It is a field or a pill, in two sizes.
- **New: `NockerlCombobox`,** for one or several out of a long list. Somebody types, and only what fits stays in the list, also without the accents. Entries can have groups and a dot that says how each one is doing, and with `multiple` the chosen ones stand in the field as chips.
- **New: `title` at `NockerlPageHead`,** for a page in a page, like one server of a list. With `back`, the name of the page stands as its heading below the way back, on two lines at most.
- **A task with tasks below it has a sign of its own.** Two short lines stand below the line of its sign, and they grow out of the middle as soon as it gets the first task. They look the same in every state. A row in a list does that by itself, also when only `more` counts its tasks. A `NockerlTaskSign` that stands alone takes `hasTasks`, and a screen reader says "with tasks below it".
- **The pill of the sessions is as wide as its words need:** from a width of 600 on, a label at its edge has 35 free on each side, and the chips stand in the middle. So a project with one session says in full what that session runs on.
- **An open `NockerlListItem` shows all of its name,** on as many lines as it needs. Its first line holds its place, and the others come out below it while the row opens.
- **A row of `NockerlWidgetRows` and `NockerlWidgetTable` can lead to another website,** with `external`: a small sign stands behind its name, and a click opens a tab of its own.
- **A logo can stand before the words of a field of `NockerlOpeningFields`,** as an `<svg>` or an `<img>`. It keeps its own colors and is as large as every other sign there.
- **A file that is only being written is no button yet** in `NockerlChanges`. It becomes one with its first line, and the cursor stays where it is.
- **All headings of a `NockerlTable` stand on one line.** The ones with an arrow in front of them, above numbers, stood 3 pixels higher than the others.
- **A short message of the inbox has no broken size in its style any more** (`--nk-ibw-end: undefinedpx`). Nobody saw it on the page, only with the tools of the browser.

### Android

- **The ground is another one, and there are eight of it,** the same as on the web: Plates comes without anything else, and Folded paper, Lines, Mountains, Terraces, Twist, Needles or Ribbons can take its place. `ground` at `NockerlTheme` chooses one for the whole app, and `ground` at a `NockerlFacetedBackground` for one place. `NockerlGround.of(id)` finds the one that an app has saved.
- **It moves evenly,** 30 pictures a second, and the main thread only draws a finished mesh. After two minutes without anybody there it comes to rest, and then nothing runs any more. Before Android 14, and where no graphics chip draws, it stands still.
- **A message sends a wave through the ground.** `NockerlChatInput` does that by itself, and an app calls `LocalNockerlWaves.current.answer()` when an answer comes.
- **New: `NockerlGroundChoice`,** for the settings, right below light and dark. It is one picture, cut into eight, and the chosen ground opens. From a width of 560 on, the eight stand beside each other, and below that on top of each other.
- **The package brings a baseline profile for the ground,** so it is quick from the first start of an app on.
- **A fork flies.** A session that has found two ideas gets a row for each of them in its panel, and one tap starts a session for each row. Every row then goes up into the pill and is the chip of its session from that moment on. `Modifier.nockerlPanelRow(id)` marks such a row, and `from` at a `NockerlSession` says which one it has come out of. The app gives the new sessions and takes `panel` away in one go. Without `from`, a session grows into the pill as before.
- **The arrow of a `NockerlSessionPanel` can stand below its rows,** with `foot`, as on the web.
- **New: the logo of a program can be the sign of a session,** with `harness` (`NockerlHarness`: a `name` and a `logo`, drawn in its own colors) at `NockerlSession`. It looks and sounds as it does on the web.
- **What a project is has a place of its own,** as on the web: a `NockerlTool` with `isAbout = true` has no sign in the pill, and a tap on the name of the project opens it.
- **The list with all projects can lead to an organization,** with `onEditGroup` at `NockerlNavLine`: a pencil stands behind the name of the open one.
- **New: `plan` (`NockerlPlan`) at `NockerlChatInput`,** what a session has planned, and how far it is. A tag on the line of the message box says "3 of 5" beside a small peak, and a tap opens the list of its steps, which follows the one that runs.
- **New: `title` at `NockerlPageHead`,** for a page in a page, like one server of a list. With `back`, the name of the page stands as its heading below the way back, on two lines at most.
- **A task with tasks below it has a sign of its own,** as on the web: two short lines below the line of its sign. A row in a list does that by itself, and a `NockerlTaskSign` that stands alone takes `hasTasks`.
- **The pill of the sessions is as wide as its words need:** from a width of 600 on, a label at its edge has 35 free on each side, and the chips stand in the middle. So a project with one session says in full what that session runs on.
- **A row of `NockerlWidgetRows` and `NockerlWidgetTable` can lead to another website,** with `external`: a small sign stands behind its name, and TalkBack says that it leads there.
- **A logo can stand before the words of a `NockerlOpeningField`,** with `logo`. It keeps its own colors and takes the place of `icon`.
- **A `NockerlButton` takes something behind its words,** with `trailingContent`, as with `trailingIcon` on the web: a small arrow that says that a menu opens, for example. Long words make room for it.
- **An app can put the cursor into the message box,** with `focusRequester` at `NockerlChatInput`: when a message comes back because somebody wants to change it, for example. At the `modifier`, the focus went to whatever takes it first, and with a keyboard that was a tag on the line.
- **A file that is only being written is no button yet** in `NockerlChanges`. It becomes one with its first line, and the focus stays where it is.
- **The tags on the line of a message box keep their words in a narrower box,** as on the web. Before, each of them kept some room for the arrow that it only has while the box is open.

### Swift

- **The ground is another one, and there are eight of it,** the same as on the web: Plates comes without anything else, and Folded paper, Lines, Mountains, Terraces, Twist, Needles or Ribbons can take its place. `ground` chooses one for a `NockerlFacetedBackground`, and `.nockerlGround(_:)` for everything inside a view. `NockerlGround.of(_:)` finds the one that an app has saved.
- **On the Mac it moves evenly,** 30 pictures a second, drawn by Metal. After two minutes without a key or the mouse it comes to rest, and nothing is drawn while its window is hidden, covered or minimized.
- **New: `NockerlWaves`,** for a wave through every ground that can be seen. `NockerlWaves.shared.sent(from:)` is for a message that goes out, from a point in global coordinates, and `.answer(from:)` for one that comes. Without a point, a wave begins at the lower edge.
- **New: `NockerlGroundChoice`,** for the settings, right below light and dark. It is one picture, cut into eight, and the chosen ground opens. The arrow keys and VoiceOver treat it as one group.

## 2.21.4

Released 2027-01-01. Seven repairs for the web and Android, most of them for a phone. Nothing has to change in an app, and for Swift nothing is different.

### Every platform

- **The open session leaves room for the others at the edge of a `NockerlSessionChipsBar`.** One with a long name took all of a narrow row, and nobody could get to whoever was behind it. Now the edge pushes it together, down to 40 percent of what one sees of the row.
- **On a phone, the pill of a `NockerlProjectPage` is there at the newest message, and away while somebody reads what came before.** Until now it was the other way round. It comes back at the newest message, already on the way there when somebody goes down a long way at once, and when a session waits for an answer.
- **It goes the same way as it comes:** up behind the line, and out from there. Before, it only faded.
- **The peak of a line across the top no longer touches the name of the pill.** 6 are free between the two.

### React

- **What scrolls in a `NockerlPane` cannot be moved sideways any more.** The ground of a row reached beyond its edge, so a finger or a trackpad could move the whole list to and fro by 8.

### Android

- **The peak of a `NockerlNavLine` across the top takes a finger, too.** Until now only the strip above it did, and a pull that began on the peak went to the page.
- **The pill also comes back when the app itself brings the chat to the newest message,** when a `NockerlProjectPage` has its list in `messages`.

## 2.21.3

Released 2027-01-01. Four repairs: one for the web and Android, and three for the web alone. Nothing has to change in an app, and for Swift nothing is different.

### Every platform

- **A `NockerlSessionChipsBar` keeps its height without a session and without a plus.** As long as an app waited for its sessions, it was a thin strip, and then it jumped.

### React

- **The tiles of a `NockerlRadioGroup` stay inside a narrow grid or flex row.** In there, the group never got narrower than 180 for each tile, so three of them reached out of a phone.
- **The words at the head of a page stand at the edge, also when the font comes late.** The letters that stand there until then are wider. The row had moved to the side for them and stayed there, so the first word was cut.
- **A press on a `NockerlFilterPill` that is still opening does not close it any more.** Until its mountain stands, a browser gives a press on the place of a row to the page behind.

## 2.21.2

Released 2027-01-01. Two repairs: one for the web and Android, and one for the web alone. Nothing has to change in an app, and for Swift nothing is different.

### Every platform

- **What stands on the edge of the sessions is there to the last letter,** also around a single one with a short name. From a width of 600 on, the model and the account in the lower edge of a `NockerlSessionChipsBar` could be cut down to "O…" there. Now a label reaches out of such a short pill at both ends.

### React

- **The arrow of a link that leads out never stands alone in the next line.** It stays beside the last word of the `NockerlLink`, and goes to the next line together with it.

## 2.21.1

Released 2027-01-01. Only repairs, nothing new: three of them, all on the web. Nothing has to change in an app, and for Android and Swift nothing is different.

### React

- **Whoever leaves a page with a `NockerlWidgetGrid` no longer finds an error in the console.** In its last moment the grid heard that it has no size any more, and looked for itself. The same could happen to a `NockerlNavLine` with a finger on one of its signs, and to an open `NockerlFilterPill`. Every part now has a test that takes its page away.
- **Three segments with signs have room on a narrow phone,** when a `NockerlSegmentedControl` is as wide as what is around it (`fullWidth`). Before, the last word was cut off in the panel of a session at a width of 390.
- **The filter of a page stands at its right place after a jump of the window.** When a window got wide at once, a `NockerlFilterPill` right inside of what scrolls stood 4 pixels too low on a page that is not full, and 4 too high the other way round.

## 2.21.0

Released 2027-01-01. Android has the panel out of the pill with the sessions, the page with widgets that somebody can arrange, the list of files that have changed, and a field for a prompt with a microphone. On the web, the line of the message box shows the plan of a session, and the rows of a list in a window begin where its title begins. Nothing has to change in an app, and for Swift nothing is different.

### React

- **A field for a prompt can rest at its first lines,** with `restRows`: while nobody writes in it, it shows only that many lines and the last one ends with "…", and a click shows all of the words again.
- **A place at the end of the first line of a `NockerlTextArea`,** with `corner`, for example for a cross that takes the field away when there are several. It fades while somebody speaks, and the words keep their lines.
- **New: `plan` at `NockerlChatInput`,** what a session has planned, and how far it is. A tag on the line of the message box says "3 of 5" beside a small peak, and a click opens the list of its steps, which follows the one that runs.
- **The rows of a list in a `NockerlWindow` begin where its title begins.** They need no card there, and the ground under the mouse reaches 12 further on both sides. An app that has pulled its rows outward by hand can take that out.

### Android

- **New: `NockerlChanges`,** what has changed in the files of a project, as on the web: how many files and lines, a mountain for each file, and below that a row for each of them. The file that is being written is a cyan peak, and sinks into a mountain when it is done. A tap on a row opens the file, and while somebody scrolls, no row moves below the finger.
- **A file can open with its change first.** `change` of a `NockerlFile` takes its text from before and the one of now, or lines that somebody has compared already. "Change", "Preview" and "Code" stand in the head of the window to choose from, and behind the folder stands how many lines are new and gone.
- **`NockerlCodeBlockSize.PAGE`,** for a `NockerlDiff` or a `NockerlCodeBlock` that fills its place: no bar, no edge, and larger letters.
- **The name of a file in the head of its window** reads from the left to the right, also in a language that is read from the right.
- **New: `NockerlTextArea`,** a field for a text of several lines. With `onMic` it has a microphone, and the recording runs in the field itself: the pill with the time stands where the words will be, with "Cancel" before it and a check behind it. The field keeps its height while somebody speaks, and grows when the words come. `accessory` has a place beside the microphone, `corner` one at the end of the first line, and with `restLines` a field rests at its first lines until somebody taps it. `NockerlTextField` stays as it is.
- **New: `NockerlSessionPanel`,** for a new session, or for what one of them runs on, as on the web. It opens out of the pill with the sessions: a `NockerlSessionChipsBar` has a `panel` now, and a small peak in the line below its row points at the session that it is about, with `panelAbout`. The plus turns into an x, and `onPanelClose` hears it, "Back" and Escape. The name stands large in the panel and can be changed, and another `page` takes the place of the one before. The chat behind it stays usable, and below it `panelFreeBelow` stays free for the message box. A `NockerlProjectPage` takes the same options and hands them on, and on a phone the pill stays as long as its panel is open.
- **The open session never fades** in a `NockerlSessionChipsBar` with more sessions than have room. At some places, the end of the row faded through it.
- **New: `NockerlWidgetGrid`,** a page with many small cards, as on the web: squares, tall ones, wide ones, and large ones that are both. As many stand beside each other as have room, on a phone always two, and each one goes to the first place where it fits. What a filter takes away fades, and the others glide to their new places. With `onAdd`, the last place has a plus. Only the cards near the window exist, so sixty cost no more than those.
- **A tap makes a card larger,** with `grows` at its `NockerlWidgetGridItem` and `largeBody` at the `NockerlWidget`. It grows in its place, its neighbors make room, and the page scrolls along. A tap on its head or Escape makes it small again. Whatever stands in both sizes glides from one place to the other: words, signs, bars and graphs. Up to four things stand below each other in a large one, and long lists scroll in it. `nockerlWidgetLargeBody(json)` reads them out of what a server has sent, and `large` with `onLarge` lets the app keep which ones are large.
- **The cards of `NockerlWidgetGrid` can be moved and taken away,** with `onOrder` and `onRemove`, as on the web. Whoever holds a card lifts it, the others make room for it, and the page scrolls along at its edges. Whoever holds it and lets go without moving it gets its menu, with "Take away". It works with a mouse, with the keyboard and with TalkBack, too.
- **Shift with F10 opens the menu of a row,** as the menu key does. Not every keyboard has that key.

## 2.20.0

Released 2027-01-01. A panel opens out of the pill with the sessions, for a new one and for what one of them runs on. A list with mountains shows what has changed in the files of a project, and a file opens with its change. What an app writes into the page behind a dialog sleeps with it, and the dialog keeps the focus. All of that is for the web. On Android, the head of a page can search. Nothing has to change in an app.

### React

- **New: `NockerlSessionPanel`,** for a new session, or for what one of them runs on. It opens out of the pill with the sessions: a `NockerlSessionChipsBar` has a `panel` now, and a small peak in the line below its row points at the session that it is about, with `panelAbout`. The plus turns into an x, and `onPanelClose` hears it. The name stands large in the panel and can be changed, and another `page` takes the place of the one before. The chat behind it stays usable, and the message box stays free below it. A `NockerlProjectPage` takes the same options and hands them on.
- **The open session never fades** in a `NockerlSessionChipsBar` with more sessions than have room. At some places, the end of the row faded through it.
- **New: `NockerlChanges`,** the files that have changed in a project, the newest first. Above them stand how many files and lines that are, and a mountain for each file: the higher it is, the more has changed. The one that is being written right now is a cyan peak, and sinks into its mountain when it is done. A click on a row opens the file. Its large number has a new token, on every platform: `--font-size-40`.
- **A `NockerlFileViewer` can begin with what has changed in a file.** `change` has the text from before and the one from now, or says why there is nothing to compare. "Change" and "Code" stand in the head of the window then, and how many lines are new and gone. A new file says so behind its folder, and one that is gone has only its change.
- **`NockerlTree` and `NockerlFileExplorer` have `quiet`:** gray, and without a card. For all files, below the few that have changed.
- **`NockerlDiff` has `size="page"`.** It fills the place in which it stands, without a head and without an edge.
- **A button or a field that the app writes into the page while a dialog, a drawer or a photo is open sleeps with it.** It can no longer be clicked, take the focus by itself or be found by a screen reader, as with the browser's own dialog. And the dialog keeps the focus, so a key goes where it went before.
- **New: `nockerlIsCovered()`,** so a shortcut of the app can do nothing while a dialog, a drawer or a photo lies above the page. The window hears its keys anyway, as it does with a dialog of the browser.

### Android

- **A `NockerlPageHead` can search,** with `onSearch`, as on the web. A magnifier stands in front of its buttons then, and a tap on it puts a field in the place of everything else, as in the inbox. The x, Escape and "Back" end the search.

## 2.19.0

Released 2027-01-01. The letters in a list of tasks are smaller, and an epic shows and hides its tasks. Several numbers stand in tiles with one slider for all of them, and a row of fields says what is set and opens below itself. On the web, a field for a prompt can have a microphone. Android has the window for a form. In Swift, VoiceOver presses what a mouse presses. Nothing has to change in an app.

### React

- **The letters in a list of tasks are smaller,** as large as the ones of a chat: 14 for the name and 12 for the small line below it, with a sign of 30. They were 18 and 14, with a sign of 36. That is so in a `NockerlTaskList`, a `NockerlTaskRow` and `NockerlTaskProjects`, where the name of a project has 16 now. A `NockerlTaskSign` in its size `md` is 30 wide.
- **A task can hold others, like an epic.** With `tasks`, it has an arrow at the end of its row that shows and hides them, one step further in and on a thin line. "3 of 6" counts them, and `more` says how many the app does not give. As long as they are hidden and one of them waits, the epic has the yellow hand. All are closed at first: `onUnfoldedChange` says which ones are open, and `firstUnfolded` takes that.
- **New: `NockerlNumberTiles`,** several numbers at once, and one slider for all of them. It is for settings that most people leave alone, like the ones of a model. A press chooses a number, and with a second one somebody can type it. What nobody has changed is gray, and as soon as one is changed, "All back" stands at the end.
- **`NockerlSlider` can say a value in words,** with `valueText`: "off" instead of 0.
- **New: `NockerlOpeningFields`,** a row of fields that say what is set, like the model of a session, and each one opens something below itself. One of them is open at a time, and what stands there is up to the app.
- **New: a microphone in a `NockerlTextArea`,** for every field where somebody writes a prompt. `onMic` shows it, and `recording` says how the recording is doing. While somebody speaks, the pill with the peaks stands in the field, with "Cancel" before it and a check in the place of the microphone. The field keeps its height meanwhile, and grows little by little as soon as the words are there. The app records, and `micDisabled` turns the microphone off while another field does. `accessory` puts something at the start of the same line, like a button with the account.
- **`showLabel={false}` leaves the label of a `NockerlTextArea` to a screen reader,** for a field that says by itself what it is for.
- **The outline of a `NockerlSegmentedControl` with `fullWidth` stays on its segment** when the letters of the page come a moment later. It stood up to 14 pixels beside it, until somebody chose another segment.
- **A column of a widget's table can go without a sign.** `sign` in the `columns` of a `table` may be left out now, as on Android. An empty one says the same.

### Android

- **New: `NockerlWindow`,** for something longer than a question, as on the web: a form, a task to look at, a list to choose from. On a foldable and a tablet it stands in the middle, and on a phone it comes from below and can be pulled down. Its head and its buttons stay while the middle scrolls, and it stands right above the keyboard. Whoever unfolds his phone meanwhile keeps every word. The app shows it with an `if`, like a `NockerlDialog`, and it still moves on its way out.
- **The letters in a list of tasks are smaller,** as large as the ones of a chat: 16 for the name instead of 18. That is so in a `NockerlTaskList`, a `NockerlTaskRow` and `NockerlTaskProjects`, where the name of a project has 16 in every card.
- **A task can hold others, like an epic,** as on the web. With `tasks`, it has an arrow at the end of its row that shows and hides them, one step further in and on a thin line. "3 of 6" counts them, and `more` says how many the app does not give. As long as they are hidden and one of them waits, the epic has the yellow hand. All are closed at first: `onUnfoldedChange` says which ones are open, and `firstUnfolded` takes that.
- **New: `NockerlNumberTiles`,** as on the web: a tile for each `NockerlNumber`, and one slider for all of them.
- **`NockerlSlider` can say a value in words,** with `valueText`, as on the web.
- **New: `NockerlOpeningFields`,** as on the web: each `NockerlOpeningField` says what is set, and opens something below itself.

### Swift

- **VoiceOver presses a tab, a segment, an option of a `NockerlSelect` and a style of the recording pill.** It called them buttons, said that the press was done, and nothing had happened. The X of a tab is an action of that tab for it, "Close".
- **The keyboard leaves a row of `NockerlTabs`.** Every key ended there, also Tab and Escape. Only a letter or a number does now, and jumps to its tab.
- **A click in the exact middle of a field reaches it.** Up to macOS 26, the thin line around a field, a well or a card took such a click at some heights, and the field got no cursor.
- **The gray words of a `NockerlSearchField` go as soon as an accent waits for its letter,** or while something is written in Japanese. Both stood on top of each other.

## 2.18.0

Released 2026-12-31. A segment of a switch can have any sign, and a choice between two or three things can be a row of small tiles that say how each one is doing. On the web there is a window for a form, the head of a page can search, and a sheet can be pulled down. On Android there are the small cards of an overview, with everything that stands in them. In Swift, many values are the mountains of the logo, and nothing shines through a field or a button on the triangles. Nothing has to change in an app.

### React

- **A segment of a `NockerlSegmentedControl` takes any sign as its `icon`,** and not only the eight that it knows by name. The sign gets the color of the words, and a `NockerlLogo` keeps its own colors.
- **A `NockerlPageHead` can search,** with `onSearch`. A magnifier stands in front of its buttons then. A click on it, and it goes to the beginning of the head, and a field takes the place of everything else, as in the inbox. The x and Escape end the search, and the keyboard is at the magnifier again.
- **Nothing of a `NockerlFilterPill` is seen beside its mountain while that opens or closes.** For a moment, the lines between the rows, the magnifier, and a sliver of light stood beside the peak.
- **New: `NockerlWindow`,** for something longer than a question: a form, a task to look at, a list to choose from. On a wide screen it stands in the middle, and on a phone it comes from below and can be pulled down. Its head and its buttons stay while the middle scrolls, and it stands right above a keyboard on the screen. Whoever unfolds his phone meanwhile keeps every word. Its numbers are new tokens, on every platform: `--size-window-md`, `--size-window-lg` and `--font-size-22`.
- **A `NockerlBottomSheet` can be pulled down,** at its small bar or at its title, and that calls `onDismiss`. When the app leaves it open, it goes back to its place. Until now nobody could pull it on the web.
- **Ctrl and Enter says yes in a field with several lines** of a `NockerlDialog`, or Command and Enter. Enter alone breaks the line there, as before.
- **Tab goes round in a dialog, a sheet and a drawer, also when the app hides a button in it with CSS.** It left them there.
- **`NockerlRadioGroup` has a third form, `variant="tile"`:** two or three small tiles beside each other, and each one says something about its option. With `used`, a line shows how much of it is gone, cyan, yellow or red. `note` is a second short line, `state` puts a ring or a yellow triangle before the description, and `disabledBecause` says in words why nobody can choose it. With `showLabel={false}` only a screen reader hears the name of the group.

### Android

- **A segment of a `NockerlSegmented` can have a sign in colors of its own,** with `segmentSign`: a `NockerlLogo` before the words, for example. `segmentIcon` still paints an icon in the color of the words.
- **New: `NockerlWidget`,** a small card of an overview, as on the web: a title, one large number with a sign when something is wrong, and what stands in it. A tap anywhere on it opens it, and a row in it opens a place of its own. While it loads for the first time there are quiet lines, and an old number stays with the time that it is from.
- **A server can say what stands in a `NockerlWidget`,** as a `NockerlWidgetBody`. `nockerlWidgetBody(json)` reads the same JSON as the web and leaves out whatever is wrong in it, so a new widget needs no new version of the app. A log, a sentence and the newest pictures are there only this way.
- **New: `NockerlWidgetRows`, `NockerlWidgetTable` and `NockerlMarkLine`,** what stands in the small cards of an overview, as on the web: a short list, a small table, and the line of a day with a red peak at each time when something was wrong. The rows share the height of their card. When there are more than have room, the last line says how many, so none is ever cut off.
- **A `NockerlBarList` and a `NockerlPeakChart` take the height of their card** with `fillsHeight = true`. The rows share it, and a chart stands at the lower edge with everything a little closer. `more` counts the bars that are not in the list.
- **`NockerlRadioGroup` has a third form, `NockerlRadioVariant.TILE`,** as on the web: small tiles that say something about their option. `optionTile` gives each one its `NockerlRadioTile`, with a line for how much is gone, a second line, a sign, or the reason why nobody can choose it. With `showLabel = false` only a screen reader hears the name of the group.

### Swift

- **New: `NockerlPeakChart`,** many values as mountains on a line, for the days of a month or the hours of a day, as on the web and on Android. Only the highest one has its number. Under the mouse the line rises around one mountain, and its name and its number stand above it. It is as wide and as high as its place, and fits into a row, too. VoiceOver reads each value, and can play all of them as a sound.
- **A field and a button with an edge are solid right on the triangles,** as on the web and on Android. An app says once for a page that it stands on them, with `.environment(\.nockerlOnTriangles, true)`. Then a field is darker than the triangles, and a `NockerlButton` or a `NockerlIconButton` with an edge has the ground of a card and a small shadow. In a `NockerlCard`, and in everything else that is solid, both look as before. Without that line, nothing changes.
- **The words of a red button can be read in the dark theme.** `NockerlButton` with `.destructive` has the lighter red of the web and of Android for them, `onCardError`, which is new in `NockerlPalette`. Its edge is as red as before.

## 2.17.0

Released 2026-12-31. A file opens in the app on Android, too: with a tap on its name in a text, or above a change. The tasks of a project are there as a list, and those of all projects stand on one card. And a project has its whole page there, with its tasks and its files beside the chat. The filter of a whole page is one pill at its lower edge. And on both platforms, a message can be taken back as long as nobody has read it.

### React

- **A notification that leads to one of the last messages of a `NockerlInbox` shows all of it.** When the inbox was there already, only the name of the message stood at the lower edge, and its text unfolded below that.
- **`NockerlTaskProjects` says which project is open,** with `onOpenChange`. Given back as `firstOpen`, the list is as it was when somebody returns to it. With `null`, none is open at the beginning.
- **The list of a `NockerlSelect` is as wide as its longest name needs it,** up to 360 pixels. It was only as wide as its field, and cut the names off. A name that still has no room, like on a phone, goes on in a second line.
- **Before something is deleted, the keyboard begins on "Cancel".** In a `NockerlDialog` with `tone="destructive"` it began on the red button, and one Enter too many deleted it.
- **What the open session runs on always stands in the lower edge of a `NockerlSessionChipsBar`,** also in a window below 600. It was only there when the budget ran low, and without it the sessions did not stand in the middle of the pill. The pill and its signs in both edges are 17 pixels higher there now, and a `NockerlProjectPage` knows that by itself.
- **With nothing but timers, the tag of a `NockerlChatInput` has an alarm clock in front of the time.** A time alone did not say what it is.
- **The upper edge of a list in a large `NockerlWidget` fades, too,** as soon as somebody has scrolled there. It cut the first row off. And that row keeps away from the number above it.
- **The last card of a `NockerlWidgetGrid` is in view when it has grown.** On a page that ends right below it, the page stopped halfway, and a third of the card stayed below the window.
- **A message can be taken back as long as nobody has read it.** With `onTakeBack`, a `NockerlMessage` that waits has "Take back" behind the other ways. The app takes it out of the chat then, and puts its words into the message box again.
- **A `NockerlMessage` can wait for something else than a reply,** such as an account that is empty. With `waitsUntil` it says "Waits until Sunday, 11 PM", and the only other way is "Now", which tries it right away.
- **A choice in a `NockerlFilterPill` keeps its page, whatever the browser answers.** In the newest Chrome, for somebody who wants less motion, the second choice took the whole app away.
- **On its way through a `NockerlFilterPill`, the keyboard moves the page nowhere.** On a page with `scroll-padding-bottom` for the pill, it scrolled as soon as the pill had the focus.
- **The hours of a day below a `NockerlPeakChart` stay whole in a narrow card.** "12 AM" fell apart into three lines there. Now every third one is there, and always the first and the last.

### Android

- **New: `NockerlFileViewer`,** the window for a file, as on the web. It shows a page to read, its code, a picture, or in a few words why there is nothing to read. It grows out of what somebody has touched, and goes back into it. On a phone it takes the whole screen, and the way back of the system or a finger that pulls it down at its head leads to the chat again. From 600 dp on, it is a window over the app.
- **The name of a file in a `NockerlProseText` opens it,** with `appendNockerlFileLink`. It is small code in the color of a link, with the sign of its language. `nockerlFileName` says which words can be the name of a file, and finds the lines behind it: `Peak.kt:42` opens at line 42.
- **The window takes the place that a `NockerlDiff` says with `onOpen`,** and any other one that has a `Modifier.nockerlPlace`, like a row in a list.
- **A Markdown file opens as a page to read in it,** and "Preview" and "Code" at its head lead from one to the other. The app gives the page together with the text, `NockerlFileContent.Text(text) { }`. The name of a file in the page opens that one in the same window.
- **Text from a parser has a third size, `NockerlProseDensity.PAGE`,** for a whole file to read, as on the web: larger letters, large and thin headings, and more room between them.
- **New: `NockerlProseBlock.TITLE`,** for the space around the largest heading of a page. `CHAPTER` is the one below it now. In a chat both have the same space, so nothing changes for an app that says `CHAPTER` for both.
- **New: `NockerlProjectPage`,** the page of one project, as on the web: the chat with the open session, all sessions in a pill above it, and a pane with what belongs to the whole project. In a window from 1240 dp on, the pane stands beside the chat, which makes room for it. In a smaller one, a tap in the pill brings the same from below. On a phone, the pill goes away while somebody reads on, and comes back on the way up. What an app puts `below` the pill, like how the chat is doing, goes up into its place meanwhile. An early version, like the line that it stands in.
- **New: `NockerlPane`,** that pane alone, for a page of another kind. A word at its top leads to each of its pages, and with `back` one word leads back in place of all others.
- **The tools at the end of a `NockerlSessionChipsBar` come and go,** when an app gives it some or takes them away. The pill grows for them and does not jump.
- **One sign for one thing, in the last places, as on the web.** What has failed has the red x: in front of the words below a `NockerlRadioGroup`, and on a notice of the message box. Both had an exclamation mark until now. What somebody should be careful with has the thin yellow triangle, and what is fine the same gray check, also in a `NockerlJobRow`, a `NockerlTodoWidget` and a `NockerlStepper`.
- **New: `NockerlTaskList`,** the tasks of a project, as on the web. Each one has the line as its sign: flat to begin with, a peak that rises with every step that is done, and a gray mountain at the end. One that waits for somebody has a yellow line and a yellow hand at the end of its row. Above the rows, all tasks together are one line. A row that gets another place slides there, and nothing jumps for whoever has scrolled down.
- **Only the rows near the window exist in it,** so 400 tasks cost no more than those. `contentPadding` keeps some room free around what scrolls, like the one for a bar of the system.
- **New: `NockerlTaskRow`, `NockerlTaskSign` and `NockerlTaskRange`,** its three parts alone: one task among the results of a search, the sign in three sizes for beside a name, and the line of a project.
- **New: `NockerlTaskProjects`,** the tasks of all projects on one card, as on the web. Each project is a row with its sign, its name, all of its tasks as mountains, and how many are open. One at a time opens in its place, and the row below the finger stays where it is meanwhile. On a page of a `NockerlNavLine`, a project has the same letters as on the line.
- **A `NockerlInbox` stays where it is when its first message in sight goes to another place.** It scrolled along with that message. Now the others stay, and only this one slides away.
- **The open message of a `NockerlInbox` is in view.** The one that a notification has led to comes to the upper edge of the list, as on the web, also when it has been read and stands far below. And whoever unfolds his phone finds the one that he reads between the same rows, and in view. Until now, it could be open somewhere below. A message that somebody opens himself stays where it is.
- **What the open session runs on always stands in the lower edge of a `NockerlSessionChipsBar`,** also on a phone, as on the web. It was only there when the budget ran low, and without it the sessions did not stand in the middle of the pill.
- **With nothing but timers, the tag of a `NockerlChatInput` has an alarm clock in front of the time,** as on the web.
- **New: `NockerlFilterPill`,** the filter of a whole page, as on the web. It lies around the page: a pill in the middle of its lower edge says how many things there are and what is chosen, and a tap opens it. A mountain comes out of it and becomes a card with the projects, their organizations and the kinds of things there are. It falls off the page when somebody scrolls down, and comes back when he scrolls up. When the app moves the page, it stays, and so it does with a screen reader.
- **One finger can do all of it in one go:** hold the pill, slide onto something, and let go there. Whoever rests on something sees the page with it already, when the app has an `onTry`. The finger feels each thing that it comes to.
- **"Back" closes the card,** and shows that already on its way. The keyboard of the phone lifts it, and its rows get as high as large letters need.
- **A message can be taken back as long as nobody has read it,** with `onTakeBack` of a `NockerlMessage`, as on the web.
- **A `NockerlMessage` can wait for something else than a reply,** with `waitsUntil`, as on the web: "Waits until Sunday, 11 PM".
- **The hours of a day below a `NockerlPeakChart` stay whole in a narrow card,** as on the web.
- **Going back from the edge of the screen does nothing else on its way.** It could lead to another photo in a `NockerlPhotoViewer` for a moment. The same for everything else that takes a finger away, also in the window of a file.
- **A `NockerlSelect` says more than names.** An option can have a sign and a second line, with `optionIcon` and `optionSecondary`. For one like "As the project", `optionWhenChosen` says what stands in the closed field: "Large 2.1", and "from the project" in gray behind it.
- **It says how the loading goes:** with `isLoading`, a ring stands in the place of the arrow. `errorText` says below the field what went wrong, and `onRetry` puts a button beside it that tries it again. `helperText` is a line that helps with choosing.
- **Its open list has the look of the package,** and no longer the one of Android. It is as wide as its names need and at least as wide as the field, and a name that is longer still goes on in a second line. The chosen one has an outline and a check, and a long list begins where that one is.

## 2.16.0

Released 2026-12-31. A whole page can have its filter as one pill at its lower edge, and a card of a page with widgets grows with a tap. Above a change stands only one sign that copies, and a tap on the name opens its file. The end of a chat stays in view while the message box is open over it, and a few quiet words can stand in its empty field. On Android, a page has a head of its own, and a project goes to another place on the line, as on the web. Nothing has to change in an app.

### React

- **New: `NockerlFilterPill`,** the filter of a whole page. A pill in the middle of its lower edge says how many things there are and what is chosen. A tap opens it: a mountain comes out of it and becomes a card with all projects, their organizations and the kinds of things there are. It falls off the page when somebody scrolls down, and comes back when he scrolls up. When the app moves the page, it stays. An app puts it at the end of the page and counts no pixels.
- **A card of a `NockerlWidgetGrid` grows with a tap,** when one of its `widgets` says with `grows` how large: `tall`, `wide` or `large`. A tap on its title makes it small again. It stays in its row, whoever is in its way goes behind it, and the page scrolls along. What is there both times glides to its new place, a graph gets more room, and only what is new fades in. With the keyboard, that is Enter on the title and Escape. `large` and `onLarge` let an app keep who is large.
- **A large card says more,** with the new `largeBody` of a `NockerlWidget`: up to four bodies below each other, each with a `title` when it needs one. It can come later than the tap. A list in it scrolls and fades at its lower edge, and a row of a table has a second line there, `says`.
- **A graph in a card has more of its words.** Below the mountains they may stand a little closer to each other there, so a wide card has five of them.
- **A card that a filter takes away again at once is gone.** When it had not even begun to come yet, it stayed in the page, where nobody saw it.
- **A graph that has no room at all takes no card down.** In a very low card, it said "Could not load." Now there is only no graph.
- **A graph has all of its words when its card only gets higher.** Those in the middle stayed away when it had been too low for any words before.
- **The name above a `NockerlDiff` opens its file,** with `onOpen`. It has the color of a link then, and a `NockerlFileViewer` can grow out of it.
- **One sign above a `NockerlDiff` copies, and that is the new text.** The second one, behind the path, is gone. Whoever holds the name of the file copies the whole path. With a mouse the right button does that, and with a keyboard the menu key. A check behind the name says that it has worked.
- **A `NockerlChatInput` can say a few words as long as it is empty,** with `aside`: a sign and two or three quiet words at the end of its field, like "No ZDR". The placeholder ends in front of them, and they go with the first letter.
- **An app can open the list with all projects of a `NockerlNavLine` by itself,** with `isAdding`, for example with a key. The keyboard is in its search at once, and with Escape it goes back to where it was.
- **A file of a `NockerlTree` can open out of its row.** `onSelect` says the row as a second value, and a `NockerlFileViewer` takes it as `from`. The same for a `NockerlFileExplorer`.
- **No line stands beside the open session of a `NockerlSessionChipsBar` any more.** At a zoom of 1.5, as on an open Fold, Chrome drew one there, a pixel wide.
- **Whoever hides an app for a moment gets every part back as it was,** and not only the line and the pane. A `NockerlSystemLine` had an arrow afterwards that it did not need, and an open message of a `NockerlInbox` a "Show all". The edge of a `NockerlSegmentedControl` and the line of `NockerlTabs` came in from the side again, a `NockerlDiff` with both sides was one column for a moment, and the lists in the cards of a page were too long at first.
- **The edge of a `NockerlSegmentedControl` and the line of `NockerlTabs` are at their place at once** in a dialog, or in the window of a file. They came in from the side each time it opened.
- **A command in the second line of a `NockerlToolCard` copies its `copyText`,** when it has one. It copied the command.
- **A photo of a `NockerlPhotoViewer` closes without an error in the console.** There was one now and then, and nothing of it to see.
- **The number at the last sign of a `NockerlNavLine` is never cut off** in a small window. From 10 on it went over the edge. It ends in front of it now, and grows to the other side.
- **The line of a `NockerlNavLine` never goes through letters.** It did that while somebody held the open project far away from the line: through the one that has its place then.

### Android

- **New: `NockerlPageHead`,** the top of a page that has a few pages of its own, or only a title, as on the web. The words stand right on the triangles: the open one is large, and `back` leads back from something that is open there, together with "Back" of the system. In a `NockerlNavLine` it knows whether the line lies across the top.
- **A tap on the name in the edge of a `NockerlSessionChipsBar` brings the names of the line,** as on the web, when a `NockerlNavLine` is around it. The app says nothing for that, and with an `onTitle` of its own it decides itself. While all names stand beside the page, the one in the edge is gone.
- **A project goes where somebody puts it on the line,** as on the web, with `onMove` on a `NockerlNavLine`. Whoever stays on one for a moment has it in his hand. Along the line the others make room for it, and far away from the line, letting go closes it there. While all names stand beside the page, the whole row comes up. A keyboard moves a project with Alt and up or down, and TalkBack without holding anything.
- **A project of a `NockerlNavLine` can say how old it is,** with `since`. The oldest one gets the letters that say most, wherever it stands. And `nockerlLetters` says the letters of each project, so it has the same sign in a list of the app as on the line. Both as on the web.
- **The name above a `NockerlDiff` opens its file,** with `onOpen`. It has the color of a link then, and the app hears where it stands, for a window that grows out of it. Whoever holds the name copies the whole path, with a mouse by the right button, and with a keyboard by the menu key. A check behind the name says that it has worked.
- **A piece of the words in an open box can be marked,** like an address or a path, to copy only that. Holding a word begins it: in a `NockerlSystemLine`, in a thought, in the words of a tool that stand there in full, and in the prompt, the result and the error of a subagent. A message around it that opens a menu when somebody holds it keeps that closed then.
- **The chat can make room for the open message box,** as on the web. `onOpenHeight` of a `NockerlChatInput` says how much higher the box gets: once at the beginning of each movement, with the height at its end, and 0 as soon as it closes. So the last words are still seen above a question, and they are often what it is about. The docs have a chat that does it.
- **A few quiet words at the end of the empty field,** with `aside` on a `NockerlChatInput`: a sign and "No ZDR", for example. They go with the first letter and come back when the field is empty again. The placeholder ends in front of them, and TalkBack reads them with the field.
- **A message that waits says why,** as on the web, with `waitsReason`: "Next step: subagents still work". TalkBack hears every new reason once. Until now, an app had to write all of the line with `statusText`, also the word of the part and what TalkBack says for it.
- **The line of a `NockerlNavLine` begins below the clock.** At the side it went up to the edge of the screen, right through the time in the status bar.
- **The number at the last sign of a small screen is never cut off.** Of "23" there was only half of the 3, and of "99+" even less. A number that has no room behind the sign grows to the other side.
- **A finger on "Cancel" of a recording never stops the reply.** While the message box was open, "Stop" on its edge took the lower end of what stands right above it: a recording, a chip or a photo. Whatever stands above the box keeps every finger that is on it now.

## 2.15.0

Released 2026-12-31. A whole page of small cards: `NockerlWidget`, everything that a server can say in it, and a grid in which everybody puts them in his own order. A page has a head with the words of its own pages. Android has the inbox, both small graphs, and the round button that leads back to the newest message.

### React

- **New: `NockerlWidget`,** a small card for a page with many: a title, the number that counts, and what stands in it. The whole card is one button or link, and a row in it can lead to a place of its own. There are quiet lines while it loads for the first time. When something could not load, the old number stays, with the time that it is from.
- **A server can say everything that stands in a `NockerlWidget`,** with `body`, as plain data: a graph, marks, bars, rows, a table, a log, a sentence or pictures. A sign is a word, and the app makes a picture out of it. Whatever is wrong in the data is left out, and a card that falls over all the same takes no other one with it.
- **New: `NockerlWidgetGrid`,** the page for them: as many beside each other as have room, as squares, tall ones, wide ones and large ones. Each one can be moved with a finger, the mouse or the keyboard, and the others make room for it. A filter (`shown`) lets only a part of them through, and nothing jumps. The app hears the new order, and what somebody wants to take away or to add.
- **New: `NockerlPageHead`,** the top of a page that has a few pages of its own, or only a title. The words are the ones of a `NockerlPane`, right on the triangles: the open one is large, and `back` leads back from something that is open there. In a `NockerlNavLine` it knows whether the line lies across the top.
- **An app gets the letters that a `NockerlNavLine` makes,** with `nockerlLetters`. It takes `projects` and `groups`, and says the letters of each `id`. So a project has the same sign in a list of the app as on the line.
- **A project of a `NockerlNavLine` can say how old it is,** with `since`: a date, or any number that is higher for a younger one. The oldest one gets the letters that say most, whatever organization it belongs to. Until now that was whoever stood first, so a new project of the first organization could take the letters of an older one. Without `since`, nothing changes.
- **A page has its place in a `NockerlNavLine` from the first moment on.** Until now it stood beside the line at first, also on a phone, where it belongs below it, and in a wide window, where it belongs beside the names. So a page from a server jumped, and whatever looks how wide it may be was drawn twice, like the mountains of a `NockerlTaskProjects`. The page beside it (`beside`) and the pane of a `NockerlProjectPage` are as wide as they will be at once, too.
- **Whoever hides an app for a moment gets the same line and the same pane back,** as while something else has the whole window. The names that were open still are, and what somebody has written in the pane is still there. Until now, a `NockerlNavLine` and the pane of a `NockerlProjectPage` began anew.
- **The second line of a `NockerlListItem` takes any content,** like a few facts with a small sign before each. `secondary` was only words.
- **The open word of a `NockerlPane` is always in view,** also when there is no room for all of them.
- **A `NockerlWidgetTable` has room for its values in a narrower card.** Its name gives way a little earlier, and `--nk-widget-between` is the room between its columns.
- **Among all steps of a subagent, every sign that copies stands in one column.** The ones of a thought and of what it says stood 20 further to the right than the ones in the boxes of its tools.
- **A `NockerlMenu` that opens at a point has a name for a screen reader,** "Menu". It said "__point__ menu".

### Android

- **New: `NockerlInbox`,** as on the web: what waits for an answer, what is new, and what has been read, one row for each message. One at a time opens in its place, and the row under the finger stays there while others open, close, come and go. A row can stand for several messages, with a line above them that shows when they came. The head has a search and a menu, and what has no callback has no button.
- **New: `NockerlBarList` and `NockerlPeakChart`,** the two small graphs of the web, for a few numbers in a small card. One is a bar below each name, and the other one a line with a peak for each value. More than ten values are the mountains of the logo on a cyan line, for the days of a month or the hours of a day. A finger that slides over them, a mouse or the arrow keys raise the line around one of them, and its name and its number stand above it. With `onOpen`, every row and every peak is a button. With a `height` below 48 a line has no words, so it fits into a row. One value can have its own words in place of its number, with `said`, and a bar can be yellow, for what is nearly full or empty.
- **New: `NockerlJumpToLatest`,** the round button that floats above a chat and leads back to the newest message, as on the web. It has the thick cyan edge of everything that floats, and at its corner how many messages are new. With `visible = false` it goes back down into the chat, and a finger reaches what is behind it.
- **What a subagent was asked and what it found can be copied,** as on the web, with `onCopy` on a `NockerlSubagentCard`. It hears which text it is, as a `NockerlSubagentText`. The sign stands at the end of the rows "Prompt", "Result" and "Error", so no line of a text gets shorter. In a group it comes with the tap that opens a long text. A `NockerlSubagentStep` can have it, too, and shows it while it is open.
- **A tool of a subagent shows a change with its colors.** A `NockerlSubagentTool` has an `inputContent` and a `resultContent` now, for a slim `NockerlDiff`, or a slim `NockerlCodeBlock` with its language. A text looks as before.
- **What a subagent says has a sign of its own:** a gray speech bubble, with `NockerlSubagentStepKind.SAID`. Its words have the color of a reply, and TalkBack says "Says:" before them.
- **A second line of a `NockerlToolCard` that is too long for the row can be copied in the open card,** also an address. It copies the `url`, or the words, and with the new `copyText` something else.
- **The round button of a `NockerlChatInput` can say that something takes a moment,** with `busy` on a `NockerlChatAction`. A ring turns in the place of its sign, and nobody can press it. That is for the words of a recording that are on their way.
- **An entry of a `NockerlMenu` can say how many there are,** with `count`: "Only new" with a 4 at its end.
- **TalkBack says "button" for everything that is one:** a `NockerlButton`, a `NockerlIconButton`, a `NockerlChip`, a `NockerlSettingsRow`, a `NockerlJobRow`, a `NockerlFab` and its menu, the head of a `NockerlAccordion`, and the cross of a picture in a `NockerlAttachmentPopover`. Until now, it only said what a double tap does. A `NockerlSelect` is a drop-down list for it, and the ground behind an open drawer is a button called "Close".
- **What is in the pill of a `NockerlRecordingHud` stands in its middle.** Behind "Cancel" was more room than in front of the logo. Both are the same now.
- **A session that leaves a `NockerlSessionChipsBar` is gone at the end.** It was there once more, as a whole, for the last picture.

## 2.14.0

Released 2026-12-31. The message box on Android is whole again with several lines of text. A page with many small cards has its first parts: rows, a table and a line with marks. A row of a list can lead to a page, have a button of its own, or only show something. A project can be moved on the line while all names stand there. And what is wrong has the same red x in every form, and what is fine the same gray check. Nothing has to change in an app, except where it has styled a `NockerlListItem` with a class of its own: the last point below "React" says what that class belongs to now.

### React

- **New: `NockerlWidgetRows`,** a short list in a small card: a sign, a name, and what stands at its end. With `values`, a row has small mountains. The rows share the height of the card, and when there are more than have room, the last line says how many.
- **New: `NockerlWidgetTable`,** a name and a few values in each row, for servers, domains and versions. Its head has only signs, and a screen reader hears what they mean.
- **New: `NockerlMarkLine`,** the line of a day or a month with a red peak at each time when something was wrong. Under the mouse, a finger or the arrow keys stands what it was. Without a mark it is only a line.
- **Both small graphs can be as high as their card has room,** with `height="fill"`. A `NockerlPeakChart` then stands at the lower edge, and a `NockerlBarList` shows as many bars as have room.
- **A peak can have its own words in place of its number,** with `said`, as "85 MB" beside "8 GB". A bar can, too. And a bar can be yellow, with `tone="waits"`, for what is nearly full or empty.
- **A project of a `NockerlNavLine` can be moved while all names stand at the side,** with `onMove`. Whoever stays on its row for a moment has the whole row in his hand, on a card with its name and what goes on there. It goes up and down, and the others make room for it. Until now, only the keyboard did that.
- **One sign for one thing, in the last places, too.** What is fine has a gray check, also a `NockerlListItem` with `success`, which was green. What has failed has the red x: in front of the words below a `NockerlSelect`, a `NockerlCheckbox` and a `NockerlRadioGroup`, and on a notice of the message box. The empty box of a checkbox that somebody has to check stays empty, and only its edge is red. A check, a triangle and an x are drawn wherever they were a letter, in a field and in a `NockerlChip`, so every system shows the same.
- **A `NockerlListItem` can lead to a page,** with `href`. It is a real link then, so it opens in a new tab as well. With `onSelect`, a plain click calls that instead, for a router.
- **A `NockerlListItem` can have a button of its own at its end,** in `trailing`, like a `NockerlIconButton` with an x that takes something away, or a menu. A click on it does not press the row, and a finger hits more than one sees. A `NockerlJobRow` can have one, too.
- **A `NockerlListItem` that nobody can press only shows something.** Without `onSelect`, `href` and `expandable` it is no button any more: nothing lights up under the mouse, the keyboard goes past it, its words can be selected, and its `leadingIcon` is gray. Until now, it was a button that did nothing.
- **A long name in a `NockerlListItem` can be read in full.** The browser shows it under the mouse as soon as it is cut off, and an own `title` below it.
- **`onClick` of a `NockerlListItem` is called,** which it never was, so a row can open a `NockerlMenu`. Its button stands in a `div` now: `className` and `style` belong to the row, and the ref and everything else to that button.

### Android

- **A `NockerlChatInput` with several lines of text keeps its ground and its edge.** With three lines or more they were gone as soon as only "Stop" or a notice stood on its line, and with five lines also beside a tag that has only a number. The words stood right on what was behind them then.
- **All four corners of a closed `NockerlChatInput` are equally round,** also with a long tag on its line. With four lines of text or more, the upper right one was less round than the others.
- **A `NockerlMenu` at something above the keyboard opens above it,** and goes down with it when the keyboard goes. In an app that makes room for the keyboard by itself (`adjustNothing`), it opened into the place where the keyboard was, and lay on its own button after that. A menu that would come to lie on its button, because that moves to the edge of the screen, changes over to the other side.
- **A `NockerlNavLine` with a second page beside the open one no longer crashes.** The app ended as soon as the peak of the open page came close to the peak of the other one: on its way to a page further on, and when a finger pulled it past that. Both share a foot there now, as on the web.

## 2.13.0

Released 2026-12-31. The tasks of all projects have a card of their own on the web, and there are two small graphs for a few numbers. The line with all projects can be pulled in a browser, too, with a finger or with a mouse. What a subagent was asked and what it found can be copied. What stands right on the triangles is as solid as a card, and more languages have colors in a code block. Nothing has to change in an app that updates, only an Android app that makes its own `NockerlColors` gives it three more colors.

### Every platform

- **New colors:** `--color-on-card-error` for red words on a card, `--color-on-accent-primary-soft` for cyan words on a cyan wash, and `--color-surface-facet-field` for a field on the triangles. In Kotlin and Swift they are `onCardError`, `onAccentPrimarySoft` and `surfaceFacetField`.

### React

- **New: `NockerlBarList`,** a bar below each name, for a few numbers in a small card. What is over and would make all others tiny is one quiet line below them, with `over`. With `onOpen`, every row is a button.
- **New: `NockerlPeakChart`,** one line with a peak for each value. For a few things beside each other, and for the days of a week. More than ten values are the mountains of the logo on a cyan line, for the days of a month or the hours of a day. Under the mouse, a finger or the arrow keys the line rises around one of them, and its name and its number stand above it. With a `height` below 48 it has no words, so it fits into a row.
- **A `NockerlNavLine` can be pulled,** as on Android. The tip of its peak is where the finger is, and the name there is large. Letting go opens that page, and at the open one all names stay. A finger that only slides along the line does the same, and one that goes toward the edge pushes the names back. Nothing has to change in an app, and a click still does all of it.
- **A `NockerlNavLine` that an app hides for a moment comes back as thin as before.** On a screen with one pixel for each, it was half a pixel thicker then.
- **New: `NockerlTaskProjects`,** the tasks of all projects on one card. Each project is a row with its sign, its name, all of its tasks as mountains, and how many are open. One at a time opens in its place, and the row below the finger stays where it is meanwhile. On a page of a `NockerlNavLine`, a project has the same letters as on the line.
- **What a subagent was asked and what it found can be copied,** with `onCopy` on a `NockerlSubagentCard`. The sign stands at the end of the rows "Prompt", "Result" and "Error", so no line of a text gets shorter. In a group it comes with the click that opens a long text. A `NockerlSubagentStep` can have it, too, and shows it while it is open.
- **A tool of a subagent shows a change with its colors.** `input` and `result` of a `NockerlSubagentTool` take any content now, like a slim `NockerlDiff`, or a slim `NockerlCodeBlock` with its language. A text looks as before.
- **What a subagent says has a sign of its own:** a gray speech bubble, with `kind="said"` on a `NockerlSubagentStep`. Its words have the color of a reply. A screen reader hears "Says:" before them, and "Thought:" before a thought also when the app shows that one with code or bold words.
- **More languages have colors in a `NockerlCodeBlock`:** TOML, GraphQL, Markdown, Common Lisp, Clojure, a Dockerfile, and settings like `.properties`, `.ini` and `.service`. In Markdown, code between three backticks has the colors of its own language. And more files are known by their name, like `bun.lock` as JSON, and `gradlew` and `pre-commit` as Bash.
- **What stands right on the triangles is solid,** without anything from the app. A `NockerlButton` with an edge has the ground of a card there, and a soft `NockerlBadge` one plain gray. A field is sunken in the light theme, too, where it looked raised. A card that an app has drawn by itself gets the class `nk-on-card`, so that a button in it looks as on every other card.
- **A very long word is answered at once by `nockerlFileName`.** Whatever has more than 4,096 letters is no file, as no path on Linux is longer. Until now, a word of 100,000 letters could hold a page for seconds.
- **Red words are easier to read in the dark theme,** with a contrast of 5.5 in place of 3.8: on a `destructive` button, in the title of a red `NockerlToast` and `NockerlBanner`, below a field, and in "Delete" and "Urgent". So are the cyan words of a `secondary` button, in both themes. The signs beside them have the same color as before.
- **A chat can end above a question,** with `onOpenHeight` of a `NockerlChatInput`. It says how much higher the box gets while something is open on its line, at the beginning of the movement and whenever that changes. The page of the component shows how whoever stands at the end of a chat stays there.
- **A message can say why it has to wait,** with `waitsReason` of a `NockerlMessage`: "Next step: subagents still work". A screen reader hears every new reason.
- **More room for a finger at the message box.** "Cancel" of a `NockerlRecordingHud` is as high as its pill, and the cross of a picture in a `NockerlAttachmentPopover` takes 48 in place of 18. A finger on the lower edge of what stands above the box doesn't reach a tag on its line any more, such as "Stop".
- **The peaks above the messages of a row in a `NockerlInbox` stay within their line.** With many messages at its beginning or right now, the first or the last one stuck out by 4, with a small hook below it.
- **"Important" is cyan in a `NockerlInbox`,** its flag and its word, also in a message that somebody has read. "Urgent" stays red.
- **A `NockerlDialog` can show that it works,** with `loading` and `loadingText`, like while something is saved. The ring turns on its main button, and Enter does nothing meanwhile. When nothing has come of it, the button has the focus again, for another try.
- **A dialog, a drawer or a sheet that is open from its first moment on takes the focus,** as in `{task && <NockerlDialog open />}`. The focus stayed on the page behind it, which is asleep, so a screen reader heard nothing of it. And one that opens without a click, like after something has loaded, gives the focus back when it closes.
- **A click on the label of a `NockerlSelect` puts the focus into the field,** as at a text field. With `required` it has the same red star, and a screen reader says that it is needed. Its `options` can be `readonly`.
- **A `NockerlTextField` and a `NockerlSelect` get as narrow as their row.** A text field was never narrower than about 200, so it reached over the edge of a narrow card.
- **A screen reader reads the word of a `NockerlBadge`,** like "Blocked" beside a name, also without an `ariaLabel`. A number and a dot are still quiet without one, and in a `NockerlJobRow` the number is "3 messages". No badge has `role="status"` by itself any more, because 50 of them in a table were all read out loud. One that should speak up takes it as a prop.
- **An Escape that is held down closes one thing.** One that is still held down when a question comes doesn't put it away any more, and the rest of the press that has closed something reaches nobody. That goes for the message box, the search of a `NockerlInbox`, the names of a `NockerlNavLine` and "Stop?" in a `NockerlSubagentCard`.
- **An app can take Escape by itself,** with `closesOnEscape={false}` on a `NockerlChatInput`. It closes what is open on the line with `expanded` then, in its own order: first a photo above the page, for example, and then the question.
- **The row under the mouse can be seen in the light theme:** in a `NockerlTable`, a `NockerlTree` and a list of `NockerlListItem`.
- **A `NockerlMessage`, a `NockerlSystemLine` and a `NockerlEmptyState` right on a `NockerlFacetedBackground` have the whole width there,** as in a chat. A short message broke into two lines, one from the user stood at the left, and so did what belongs into the middle.
- **What is in the pill of a recording stands in its middle,** also with `onCancel`: "Cancel" ends as far from its edge as the sign begins on the other side.

### Android

- **What stands right on the triangles is solid,** as on the web: a button with an edge, a soft label and a field. For that, `NockerlFacetedBackground` has a `content` now, and everything in it knows where it stands. An app that lays the triangles behind its page in a `Box` gives them the page as their `content`. Without that, everything looks as before. In a `NockerlAppShell` and beside a `NockerlNavLine` it is so already. A card that an app has drawn by itself gives `LocalNockerlOnTriangles` the value `false`, so that a button in it looks as on every other card.
- **Red words are easier to read in the dark theme,** with a contrast of 5.5 in place of 3.8: on a `DESTRUCTIVE` button, in the title of a red `NockerlToast` and `NockerlBanner`, below a field, and in "Delete". So are the cyan words of a `SECONDARY` button, in both themes. The signs beside them have the same color as before.
- **`NockerlColors` has three more colors,** the ones above. That matters to an app that makes one of its own.
- **A `NockerlMessage` at the end of a full page no longer crashes** when it has no height left there, as in a `Column` that does not scroll.
- **More languages have colors in a `NockerlCodeBlock`,** as on the web: TOML, GraphQL, Markdown, Common Lisp, Clojure, a Dockerfile, and settings like `.properties`, `.ini` and `.service`. In Markdown, code between three backticks has the colors of its own language. And more files are known by their name, like `bun.lock` as JSON, and `gradlew` and `pre-commit` as Bash.
- **On a narrow `NockerlToolCard`, the words "Running" and "Failed" leave their room to the command,** as on the web. Below a width of 480 only the sign and the time are there, and a card without a `time` keeps its word. TalkBack says it in every width.
- **How much has changed is easier to read in the dark theme:** "+1" and "-1" in the head of a `NockerlDiff` are lighter, as on the web.
- **The name of the app never stands alone on a `NockerlNavLine`.** In a window that is not high, there was no room for the logo, and "Nockerl" was there without it.
- **A message from somebody else in a row that is as high as what is in it** (`IntrinsicSize.Min`) no longer crashes when its `sender` can be opened, and one with a `NockerlProseText` has no empty room below it any more.

## 2.12.0

Released 2026-12-30. A row of the inbox can list each message that it stands for, the page of a project has a part of its own on the web, and on the line two pages can stand beside each other and the projects can get another order. On Android, "Show all" leaves what somebody has read where it is. Nothing has to change in an app that updates.

### React

- **A row of a `NockerlInbox` can list the messages that it stands for,** with `each`. One of them opens at a time, in its place, and `onOpenEach` hears which one, so that an app can load its words. From five on, a line above them shows when they came: a peak for each part of the time, and cyan where a new one is in it. Eight stand there, and the rest is behind "Show all 15".
- **New, and an early version: `NockerlProjectPage`,** the page of one project: its chat, all of its sessions in a pill above that, and a pane beside it with its tasks and its files. In a smaller window those stand at the end of the pill, and a click there brings the same thing from below. On a phone the pill makes room while somebody reads on. What one can do with it will still change.
- **New, and an early version: `NockerlPane`,** the card of that pane, for a page of another kind. A word at its top leads to each of its pages, and the open one is large. When something in it is open, the way `back` stands there in place of them.
- **Beside a `NockerlNavLine`, the `title` of a `NockerlSessionChipsBar` brings all names,** also without an `onTitle`. While those stand beside the page, it is gone. And tools that come or go move, as a session does.
- **A `NockerlBottomSheet` can have a head of the app,** with `head` in place of its title. With `detent="most"` it gets 80 percent of the window.
- **A `NockerlNavLine` can show two pages beside each other,** with `beside`, as on Android. The second one comes from the edge of the window on a card, the first one makes room for it, and each of them has a peak of its own. A second click on its sign closes it. In a window that is narrower than 1000, it stands there alone.
- **The projects of a `NockerlNavLine` can get another order,** with `onMove`. Whoever stays on one for a moment has it in his hand, with a mouse or with a finger, and along the line the others make room for it. With the keyboard, Alt with up or down puts it one place on. In an app with `onClose`, letting go far away from the line closes it.
- **The three dots of a cut line have the color of the words that they cut:** gray behind a command and white behind an address in the row of a `NockerlToolCard`. In a step of a subagent it is the one of its name when that has no room.
- **The path above a change can be copied,** with a small sign right behind it in a `NockerlDiff`.
- **What has no room in the second line of a `NockerlToolCard` can be copied** where all of it stands in the open card. A link gives its whole address, or the `copyText` of the second line, which is new.
- **In an open card, all signs that copy stand in one column.** The one beside a field of a compact `NockerlKeyValue` stood 13 pixels too far right.
- **On a narrow `NockerlToolCard`, the words "Running" and "Failed" leave their room to the command.** Below a width of 480 only the sign and the time are there, and a card without a `time` keeps its word. A screen reader hears it in every width.
- **How much has changed is easier to read in the dark theme:** "+1" and "-1" in the head of a `NockerlDiff` are lighter, with a contrast of 4.9 in place of 3.7 for the red one.
- **"Show the whole prompt" only stands there when something of it is hidden.** With two short paragraphs, a `NockerlSubagentCard` had the button although all of it could be seen, because the room between them counted as a line. The same goes for its `result` and its `error`.
- **Between two paragraphs of a parser there is no empty line any more** in the `prompt`, the `result` and the `error` of a `NockerlSubagentCard`. A text still keeps its line breaks.

### Android

- **"Show all" leaves what somebody has read where it is,** and the rest comes in below it, as on the web. In a list that grows from below, like a chat, it came in above, and the lines were gone. That goes for a `NockerlCodeBlock`, a `NockerlDiff`, the results in a `NockerlToolCard`, a long value and a message from somewhere else. "Show less" still stays below the finger.
- **A finger gets the copy sign that is nearest to it.** In a compact `NockerlKeyValue` the lines are close to each other, and a tap on the lower half of a sign copied the line below. A link right above "Show less" is easier to hit, too, and so are the words below a message when they need two rows.
- **The copy signs of a compact `NockerlKeyValue` stand in one line with the ones of the code boxes** above and below it, as in a tool card that is open. They were 14dp further right.

## 2.11.0

Released 2026-12-30. A chat can show a message that came neither from the user nor from the agent: from another chat, or from a script. The web has an inbox, a window that opens a file right out of its name, and an early version of the line with all projects that Android has. What to look at in an app that updates:

- **Android:** `NockerlMessageFrom` has a third value, `OTHER`. An app with a `when` over it that has no `else` needs a case for that. And `NockerlColors` has three more colors, for an app that makes one of its own.
- **Android:** a soft `NockerlBadge` is gray, unless it warns. One that has to catch the eye takes a `color` of its own.

### Every platform

- **New colors for a message from somewhere else:** `--color-other-card`, `--color-other-card2` and `--color-on-other-card` on the web, and `otherCard`, `otherCard2` and `onOtherCard` in Kotlin and Swift.

### React

- **New: `NockerlInbox`,** the messages that reach somebody while he does something else. What waits for an answer stands at the top with a yellow hand, below it what is new, and in gray what has been read. One at a time opens in its place, with a large name, all of its words and what one can do about it. A row that somebody has read keeps its place until he looks away, the row under the finger stays there while another one folds up, and whoever has scrolled down reads on when something new comes. Its head turns into a field for a search, with filters below it, and behind three dots stands what else there is. The app says which messages there are and in which order, and hundreds of them cost little.
- **New: a message from somewhere else,** with `from="other"` and a `sender` on a `NockerlMessage`. It stands in the middle of the chat, in a warm color, and touches neither side. So nobody takes it for one of the user or of the agent. In its upper edge stands who has written it: a sign, a name, and the project that it belongs to. A click there opens that chat.
- **Three lines of it can be seen,** and "Show all" unfolds the rest. What is only a little longer is there in full.
- **New: a window for a file,** `NockerlFileViewer`. It grows out of the name of the file in a reply, or out of its row in a list, and goes back into it. It shows a page to read, code, or a picture, and "Preview" and "Code" for a file that has both. While a file loads, there are gray lines, and one that can't be shown says why. With less than 600 of room it takes all of it, and a finger pulls it down.
- **New: the name of a file in a text,** `NockerlFileLink`, in cyan and with the sign of its language. `nockerlFileName` says whether a word in a reply can be one, and at which line: `src/line.ts:31` can, and `v2.8.0`, a path outside of the project and `credentials.json` can't.
- **New: a page to read,** `density="page"` of a `NockerlProse`: letters of 18, thin headings up to 36 and more room, for a Markdown file that somebody sits down to read. `comfortable` is for a text among other things, and `compact` for a chat, as before.
- **New: a whole file,** `size="page"` of a `NockerlCodeBlock`: from edge to edge, with larger letters, as high as its place, and it begins at the first of its `highlightLines`.
- **New, and an early version: `NockerlNavLine`,** the frame of a whole app, as on Android. In place of a bar or a menu there is one thin line with a sign for each project, and at the open one it goes in a peak that points at the page. The signs say what goes on: a ring turns where something works, a yellow hand waits for an answer, a red x has failed, and a number says how much there is to read. A click on the line brings all names, with their organizations. In a wide window they stand beside the page, and in a small one above it. On a phone the line lies across the top. What one can do with it will still change.
- **It has a plus with `onAdd`, and an x with `onClose`.** The plus shows all projects of all organizations, and a click puts one at the end of the line and opens it. A search finds one by its name or by its letters, and Enter takes the first. What has no room on the line stands above them. With the names, an x stands at the end of the open row and of the one under the mouse, and the Delete key does the same.
- **An entry of a `NockerlMenu` can have a number at its end,** with `count`, like how many there are. It is cyan.
- **A `NockerlTooltip` that says what a button is called already is no longer heard twice,** also when the name of the button says more than that: "Greenhouse, 2 to read".

### Android

- **New: a message from somewhere else,** as on the web, with `NockerlMessageFrom.OTHER` and a `NockerlMessageSender`. The last of its three lines ends with dots when its text is a `NockerlProseText`. Any other text fades out there.
- **A label that nobody can press is gray, as on the web.** A soft `NockerlBadge` is cyan or orange no longer, because it looked like a chip. Only `WARNING` and `DANGER` still have their color, and one of its own with `color`. The number in a `NockerlJobRow` is full cyan now, with dark letters.
- **A list of tasks in a message stands like every other list,** with its words below each other and not set in twice. The box of a task that is still to do can be seen, and in a card it is a little smaller.
- **New: a `NockerlSystemLine` says how a job went,** as on the web. With a `status` its sign is a ring, a gray check or a red x.
- **New: a button that copies,** with `onCopy` on a `NockerlThinking` and on a `NockerlSystemLine`. It stands at the top end in what has opened, where a `NockerlCodeBlock` has it. The first two lines go around it, and in a text that is cut off, all of them stop in front of it.
- **New: why a subagent could not be stopped.** The `stopError` of a `NockerlSubagentCard` unfolds below its title as one red line, it is read out, and "Stop" is there for another try.
- **A long error in a `NockerlRecordingHud` breaks,** as on the web. It was cut off after one line. "Cancel" keeps its room beside it.
- **New: a notice that opens,** as on the web. With a `fullText`, a tap on the tag of a `NockerlNotice` unfolds the message box, and all of it stands there: what has happened, and what to do now. `expanded` and `onExpandedChange` are for an app that keeps track of that.
- **New: a photo that has not loaded can be tried again.** With `hasFailed`, its place says so and stays as large as it is, and a tap calls the `onRetry` of a `NockerlPhotos`. `isGone` is only for one that is no longer stored.

## 2.10.1

Released 2026-12-30. One repair for Android. No app has to change anything for it. The web and Swift are the same as in 2.10.0.

### Android

- **A card that opens at the end of a chat stays where it is.** When a short message had a card with a lot inside, a tap on it could take the whole message out of the screen, and older ones came into view. It happened in a list that is built from its end and has a `contentPadding` there, like a chat that goes on behind the message box. The same goes for a `NockerlSystemLine` and for everything else that opens below a row.

## 2.10.0

Released 2026-12-30. In the browser, the tasks of a project have a list of their own, and one pill has all of its sessions, as on Android. On Android, a tap puts a project on the line and takes it off again. In a chat, one sees from which side a message comes. The same thing has the same sign in every part, and what goes away folds up. What to look at in an app that updates:

- **Web and Android:** a chat gets a width of its own. An app that holds it to the width of a message takes `size.chat.columnMax` in place of `size.chat.bubbleMax`, or a reply is narrower than it could be.
- **Android:** `NockerlMessageStatus` and `NockerlJobState` have one value more, `NEEDS_ANSWER`. A `when` over all of them needs a line for it.
- **Android:** a `NockerlNavLine` has a plus only with `onAdd`.
- **Web:** the `isGone` of a photo is only for one that no longer exists. One that has not loaded says so by itself, and can be tried again.

### Every platform

- **One sees from which side a message comes.** A reply begins at the left and stops short of the right, and what the user wrote ends at the right and stops short of the left. It takes 92 % of the chat now, up to the width it had before: 730 on the web and 760 on Android. Until now, a long one went from one side to the other, whoever had written it. The message box is as wide as the whole chat.
- **`size.chat.columnMax` is as wide as a chat gets,** 794 on the web and in Swift, and 826 on Android. That is a message, and what is free at its side. It was 1040, and no part used it.

### React

- **New: `NockerlTaskList`,** the tasks of a project. Each one has the line as its sign: flat to begin with, a peak that rises with every step that is done, and a gray mountain at the end. A task that waits for somebody has a yellow line, and a yellow hand at the end of its row. Above the list, the whole project is one line, with a mountain for each task that is done and a peak for each one that somebody works on. A row that gets another place slides there, a new one unfolds, and whoever has scrolled down reads on. `NockerlTaskRow`, `NockerlTaskSign` and `NockerlTaskRange` are its parts, for an app that wants only one of them.
- **A `NockerlSessionChipsBar` takes the `sessions` of a project as a list,** as on Android. So it knows who waits for an answer out of view, and a yellow hand stands at that edge. The open one always stays in view, and the others go by behind it. In the upper edge of the pill stands the name of the project, in the lower one what the open session runs on, yellow when its budget runs low, and at the end what belongs to the whole project, like its tasks. On a phone the pill is as wide as it can be, and otherwise at most 680. The plus stands right behind the last session and scrolls along. Chips of one's own as `children` still work.
- **A `NockerlSessionChip` says with a sign what its session does:** a yellow hand, a red x for the new `dot="failed"`, a thin ring that turns, or a dot. Until now, two dots blinked. It can show how many `subagents` run for it, `onHold` is for a long press and the right button of the mouse, and with an `href` it is a link. The `engineGlyph` can be left out, a screen reader hears all of it, and the chip is 40 high now, and was 42.
- **What comes or goes moves, too, and nothing around it jumps:** the rows of a folder in a `NockerlTree`, the list of a `NockerlSelect` on its way back into its field, a picture above the message box, the words of a running job, a `NockerlBanner` that somebody closes, a session in a `NockerlSessionChipsBar`, and a `NockerlJumpToLatest`. What goes gives its place back, and what follows comes along. A `NockerlAttachmentPopover` that an app uses alone stays there without a picture for that.
- **The `onDismiss` of a `NockerlBanner` comes when it has folded up,** a quarter of a second after the click. Until the app takes it away it stays closed, also without an `onDismiss`, and it is there again as soon as it says something else.
- **The same thing has the same sign in every part.** What runs has a ring that turns, also in the card of a tool, of a subagent and below a reply, where a dot pulsed until now. What has failed has an x, also below a message, in a row, in a field and in a stepper. What stops something is a full square, and what somebody has stopped an empty one. The words below a field that is wrong have no sign in front of them any more, because the x stands in the field.
- **New: something that waits for an answer.** A `NockerlMessage` has the status `needsAnswer`, and a `NockerlJobRow` the state `needsAnswer`. Both show a yellow hand, as a tool does. An app that wrote "Waits for you" beside `working` or `warning` takes these now.
- **The button at the end of a strip of photos is there in full,** also when less than 30 pixels are hidden. It was half transparent then.
- **A label that nobody can press is gray.** A soft `NockerlBadge` is cyan no longer, because it looked like a chip. Only `warning` and `danger` still have their color, and one of its own with `color`.
- **The open page in a `NockerlPagination` has the outline of everything that is chosen,** and cyan words. It was a gray field that was off. It keeps the focus now, and with the arrow keys the focus goes along to the page that opens.
- **A list of tasks in a `NockerlProse` stands like every other list,** with its words below each other and not set in twice. The box of a task that is still to do can be seen, and in a card it is a little smaller.
- **New: a `NockerlSystemLine` says how a job went.** With a `status` its sign is a ring, a gray check or a red x, in place of a colored box around the whole line.
- **New: a button that copies,** with `onCopy` on a `NockerlThinking` and on a `NockerlSystemLine`. It stands at the top right in what has opened, where a box with code has it.
- **The `text` of a `NockerlThinking` can come from a parser,** in a `NockerlProse` with bold words and lists. Plain text stays as it is.
- **New: why a subagent could not be stopped.** The `stopError` of a `NockerlSubagentCard` is one red line below its title, it is read out, and "Stop" is there for another try.
- **New: a notice at the message box that opens.** With a `fullText` on the `notice` of a `NockerlChatInput`, two or three words stand on its tag, and a click shows all of it in the box. A narrow screen cut the reason off until now. It never opens by itself, and `expanded` with `onExpandedChange` is for an app that keeps track of it.
- **A photo that has not loaded can be tried again.** A `NockerlPhotos` said "No longer stored" about it until now. It keeps its place, says "Not loaded", and a click creates its `content` once more. An app that loads its photos itself has `hasFailed` and `onRetry` for that. `isGone` is for a photo that no longer exists.
- **A `NockerlFacetedBackground` paints ten times a second,** and no longer with every picture of the screen, so 60 or 120 times. Nobody sees a difference, because no triangle changes by even half of one of the 255 steps of a color in that time. A page that stays open all day has a lot less to do.
- **Three parts are outdated and go with 3.0:** `NockerlListboxOption`, because a `NockerlSelect` has all of it, `NockerlContextChip`, which a `NockerlSessionChip` replaces, and `NockerlDevStatusBar` with its `NockerlDevStatusSegment`. What goes on stands in the pill of all sessions, and in the `running` of a `NockerlChatInput`. Until then, all of them work as before.

### Android

- **One tap puts a project on a `NockerlNavLine`, and one takes it off.** With `onAdd`, a plus below the last project opens the list of all of them, with a search. Without it there is no plus any more, also with `groups`. Whoever is on the line already stands below the others there, in gray and with a check. With `onClose`, the open project has an x at the end of its row while the names are out. When it goes, the others close up.
- **A session comes and goes in a `NockerlSessionChipsBar`,** as on the web. One that comes grows into the row, and one that goes gives its place back, so nobody jumps. Whoever changes his mind in between sees it turn around. A pill with another `title` belongs to another project, and all of its sessions are simply there.
- **A `NockerlInfoTip` grows out of its button** and goes back there, as a menu does. Its shadow is no longer cut off.
- **The round button of a `NockerlAgentTranscriptPanel` comes up from the chat** and goes back down there. A tap on it brings the whole last row, and no longer stops as soon as one sees its first bit.
- **What went well is gray, as on the web:** a `NockerlToast` and a `NockerlBanner` with `SUCCESS`, a `NockerlJobRow` that is done, and a soft `NockerlBadge` like "Passed". `NockerlAlertIntent` says the same to an app that asks it for a color.
- **What runs is cyan.** Something that is online runs, so a `NockerlStatusDot` with `SUCCESS` is cyan, also in a `NockerlNodeCell`. The check at "Pasted" in a `NockerlRecordingHud` is cyan, too, as on the web and on the Mac.
- **What an agent thinks is gray.** A `NockerlThinking` was purple, and so was the sign of a thought in the card of a subagent. The signs of the rows that open there, for its steps and its model calls, were orange, and the one of a `NockerlSubagentTool` was cyan.
- **The same thing has the same sign in every part, and the same one as on the web.** What runs has a ring that turns, also in the card of a tool, of a subagent and below a reply, where a dot pulsed until now. What has failed has an x: a message, a session, a project on a `NockerlNavLine`, a job, a step of a `NockerlStepper` and a field with an `errorText`, unless that one has a `trailingIcon`. The button that stops something has a full square.
- **New: something that waits for an answer.** `NockerlMessageStatus` and `NockerlJobState` have `NEEDS_ANSWER`, with a yellow hand, as a tool and a session have it. Before its first word, such a reply is a line whose peak stands still.
- **All words of a `NockerlJobRow` begin at the same place.** Beside a ring and a clock they stood 2 further to the left.
- **A `NockerlFacetedBackground` paints ten times a second,** as on the web. It was twenty times. Nobody sees a difference, and a chat that stays open for hours has less to do.
- **Four parts are outdated and go with 3.0,** with a warning until then:
  - The floating buttons, `NockerlFab`, `NockerlExtendedFab` and `NockerlFabMenu`: take the plus of a `NockerlSessionChipsBar`, or a `NockerlButton`.
  - `NockerlAgentWidget`: take a `NockerlSubagentCard`. `NockerlSpawnStatus` goes together with it.
  - `NockerlApprovalSheet`: a `NockerlChatInput` takes the question. `NockerlApprovalContent` stays, for a sheet of the app's own.
  - `NockerlBadgeDot`: take a `NockerlStatusDot`.

### Swift

- **`NockerlAgentWidget` and `NockerlFailedTurn` are outdated and go with 3.0,** `NockerlSpawnStatus` with them. The web and Android have a card for subagents instead, and a message that says by itself that it has failed.

## 2.9.0

Released 2026-12-29. What is done is gray now, on the web and on Android. So a color says that something runs, that it waits for somebody, or that it went wrong. What a button opens unfolds from there. Android gets a menu, and one pill with all sessions of a project above the chat. What to look at in an app that updates:

- **Web and Android:** a check or a tile that an app draws itself keeps its color, so it looks different beside one of these parts now. The `family` of a tool changes nothing any more, and an app can leave it out.
- **Web:** what somebody closes is still there for a quarter of a second. So a test in a real browser has to wait until it is gone.
- **Android:** `NockerlToolFamily` still works until 3.0, with a warning. An app that has tried `NockerlNavLine` passes `projects` now, in place of `project`, `sessions` and `others`.
- **Swift:** nothing changes in an app, unless it uses `dotUnread`.

### Every platform

- **`dotUnread` is the cyan of the accent,** in both themes. It was a blue of its own.
- **New: a corner of 8 for something small,** `--radius-small` on the web, `Radius.small` in Kotlin and `NockerlRadius.small` in Swift. It is for a small button that is lower than every other one, like a `NockerlButton` with the size `xs`. The parts had it already, and look as before.

### React

- **What is done is gray.** "Sent" below a message, a tool or a subagent that is done, and the check of a finished step in a plan had a green of their own. Now a color says that something runs, that it needs somebody, or that it went wrong.
- **The tile of a tool and of a subagent is gray,** also in the list above the message box. So the `family` of a `NockerlToolCard` and of a running job changes nothing any more, and an app can leave it out.
- **What went well is gray, too:** a `NockerlToast` and a `NockerlBanner` with `success`, a `NockerlJobRow` that is done, a soft `NockerlBadge` like "Passed", and a field that is right. That one has the edge of any other field now, with a gray check and gray words. The lines of a `NockerlDiff` keep their green and red.
- **What runs is cyan.** Something that is online runs, so a `NockerlStatusDot` with `success` is cyan, and a `NockerlProgressTrack` stays cyan when it is full. `ALERT_INTENT` and `TONE_FILL` say the same. A `NockerlSessionChip` has a gray dot when nothing happens there, also the open one.
- **What an agent thinks is gray.** A `NockerlThinking` was purple, and so was the sign of a thought in the card of a subagent. The signs of the rows that open there, for its steps and its model calls, were orange, and the one of a `NockerlSubagentTool` was cyan.
- **What a button opens unfolds from there, and folds up again:** the card of a tool, Thinking, the steps of a subagent, a call of a model, and the rest of a long code, a diff or a text. Until now it was suddenly there. It takes a quarter of a second, and whoever changes his mind in between sees it turn around. For somebody who wants less motion it is there at once. While it folds up, what is in it still exists, and nobody can click on it. "Show less" stays below the mouse, and the page scrolls along.
- **A `NockerlFacetedBackground` with something on it grows** when that needs more room than the box of 16 to 9 has, as on a narrow phone. Until now it cut off the beginning. With a height of its own it keeps that height, and with `bare` nothing changes.

### Android

- **New: `NockerlMenu`,** what opens at a button that has more to do, with the look of the one on the web. An entry can have a sign, a check, a heading or a line above it, and a list of its own that opens below it. The menu stands below its button or above it, never leaves the part of the screen that one sees, and goes along when its button moves. For a long press on something large, `atFinger` opens it beside the finger. "Back" closes one list after the other, and a keyboard can do everything that a finger can.
- **New: `NockerlSessionChipsBar`,** all sessions of a project in one floating pill above the chat, and `NockerlSessionChip` for one of them alone. Each says how it is doing, how many subagents run for it, and how full its context is. With more sessions than have room they scroll, but the open one always stays in view, and a yellow hand at the edge says that somebody waits further on. In the upper edge stands the name of the project, and in the lower one what the open session runs on, yellow when its budget runs low.
- **What stands on a `NockerlNavLine` are projects now,** because the sessions of a project have a pill of their own. So `projects` takes the place of `project`, `sessions` and `others`, and `onNew` is gone. A project in which nothing goes on is gray, and one can have a `picture` in place of its letters. With the names, its organization stands below each one, and at the end of its row how many `subagents` run there and how much there is to read. A plus below the last project opens the list of all of them. `NockerlNavMark.NEW`, `says` and `time` are gone. The line is still an early version.
- **A finger can go along a `NockerlNavLine`,** and the tip of its peak comes out by itself. So a thumb stays at the edge, and does not have to pull. The sign at the finger gets larger, and its neighbors a little, also under a mouse. Across the top, the name stands in the peak and is as large as it has room there, so a long one no longer sticks out.
- **What is done is gray,** as on the web: "Sent" below a message, a tool or a subagent that is done, and the check of a finished step in a plan.
- **The tile of a tool and of a subagent is gray,** also in the list above the message box. So `NockerlToolFamily` changes nothing any more. It is marked as outdated and goes with 3.0, and an app can leave it out. What an agent thinks stays purple.
- **The number at a sign of a `NockerlNavLine` is only a number,** in cyan. It had a yellow ground.
- **"Show all" unfolds the rest, and "Show less" folds it up again:** in a `NockerlCodeBlock`, a `NockerlDiff`, a `NockerlKeyValue` and the card of a subagent. Until now it was suddenly there. The button stays below the finger while it closes.
- **The words in a `NockerlBadge` end with dots when there is too little room for them.** They were cut off in the middle of a letter.
- **The edge of a `NockerlTextField` that is off is weaker than the one of a field that is on.** It was nearly five times as strong. A `NockerlCombobox` and a `NockerlSearchField` had the same edge.

### Swift

- **What went well is still green here:** a `NockerlBanner`, a `NockerlToast`, a `NockerlBadge`, a `NockerlStatusDot` and a `NockerlProgressBar` with `success`, a tip in a `NockerlCallout`, a number in a `NockerlStatCard` that got better, and an option of a `NockerlSelect`.

## 2.8.0

Released 2026-12-29. Code has its colors by itself now, on the web and on Android, and in a command only what runs stands out. The web gets the pill of a recording, and the message box keeps up with the app: a picture is a message, also without a text, and on Android the app can change the text at any time while somebody is writing. A line that is the frame of a whole app comes as an early version. What to look at in an app that updates:

- **Web and Android:** a message can be only a picture now, so `onSend` of a `NockerlChatInput` comes without a text, too. An app that sends nothing without a text has to look at its pictures, too. And a `NockerlCodeBlock` colors plain code by itself, so whatever has done that in an app can go. `colors` set to `false` leaves the code gray.
- **Web:** the words in a `NockerlTable`, a `NockerlTree` and in "Page 3 of 12" no longer go along with the size of the text around them. A test that finds a `NockerlAvatar` by its name needs its state as well, like "Ada Lovelace, idle".
- **Swift:** nothing changes.

### React

#### Code

- **A `NockerlCodeBlock` colors the words of a code by itself,** in TypeScript, JavaScript, React, Kotlin, Swift, Python, Rust, Go, SQL, Bash, JSON, YAML, CSS, HTML, Astro, Svelte, Vue and XML. It goes by the `language`, or by the ending of the `filename`. A long file only gets its colors near the screen, and one that is still being written gets them line by line, so no color jumps. Every other language stays gray, and so does what a command prints. `colors={false}` turns the colors off, and an app that passes colored pieces keeps them.
- **In a command, only what runs has a color,** its texts in quotes and its numbers. So an `rm` in the middle of a line stands out, in the card of a tool and in the question before it runs. A `NockerlCodeBlock` with the name "Command" does that by itself. `language="command"` does it in one without a name, and the head does not say it.

#### The message box

- **A picture is a message, also without a text.** With one waiting, the round button of a `NockerlChatInput` sends, and so does Enter. Until now it showed the microphone, and Enter did nothing. A long press brings the microphone back, and as soon as the words have come, the button sends again.
- **New: `NockerlRecordingHud`,** the pill that says how a recording is doing, as on Android and in Nockerl Voice. While somebody speaks, it shows the time and how loud it is. After that, it says that the words are on their way, that they were pasted or copied, or what went wrong. It is equally high all the time, and gets wider and narrower without a jump. In a chat it stands above the message box, as the `contextAccessory` of a `NockerlChatInput`.

#### Everything else

- **A `NockerlButton` can be smaller than 32,** with `size="xs"`: 22 high, for a row of small words in a card, like "Refresh". It is the button that the card of a subagent has for "Stop", and has the same quiet look with a thin gray edge, whatever its `variant` says.
- **The words in a `NockerlTable`, a `NockerlTree` and in "Page 3 of 12" have a size of their own,** 14 in lines of 20, like in all other lists. They were as large as the text of the app, so mostly 16. In a tree, the lower ends of some letters were cut off then.
- **A `NockerlAvatar` says how somebody is doing,** like "Ada Lovelace, idle". A screen reader heard only the name, because the dot is nothing but a color. After a picture that could not be loaded, another `src` gets its chance. And an emoji in the name counts as one letter now, not as half of one.
- **Two people in a `NockerlAvatarStack` can have the same name.** React complained about it, and could lose one of them. Its props have a type now, `NockerlAvatarStackProps`.
- **The buttons beside `NockerlPhotos` never say "0".** They did when the last photo at that side was cut off, and more than half of it could be seen. Now it counts until all of it is there.
- **A screen reader passes over a `NockerlSparkline` without an `ariaLabel`.** It said "image", and nothing more. In a `NockerlNodeCell` it hears everything once now, "online" and the numbers.
- **The `ariaLabel` of a `NockerlDevStatusSegment` that is no button counts,** and so does the one of a `NockerlDevStatusBar`. Nobody heard them.

### Android

#### Code

- **A `NockerlCodeBlock` colors the words of a code by itself,** with the same rules as on the web and in the same languages. It goes by the `language`, or by the ending of the `filename`. A code that is still being written gets its colors line by line, and a long file only near the screen. The rules are read beside the app, so nothing waits for them. `colors = false` turns them off, and an `AnnotatedString` with colors of its own keeps those.
- **In a command, only what runs has a color,** its texts in quotes and its numbers, as on the web. A `NockerlCodeBlock` with the name "Command" does that by itself. `language = "command"` does it in one without a name, and the bar does not say it.

#### The message box

- **A picture is a message, also without a text,** as on the web. With one waiting, the round button of a `NockerlChatInput` sends. Until now it showed the microphone. A long press brings that back, and as soon as the words have come, the button sends again.
- **New for a `NockerlChatInput`: the text as a `TextFieldState`, and `keyboardSends`.** With a `state` in place of `value` and `onValueChange`, the field and the app can both change the text at any time, and nothing gets lost when the words of a recording come while somebody is typing. With `keyboardSends`, the key of the keyboard says "Send" and does that, as long as there is something to send.

#### Everything else

- **New, as an early version: `NockerlNavLine`,** the frame of an app as a thin line at its side, with a sign for each session, project and place. It says at once who works, who waits for an answer and what has failed. One pulls the line like a string, sees all names, and lets go at the one to go to. At the open one it stays out, and behind the dots stand all projects with a search. On a phone the same line lies across the top. It can show two pages beside each other. **What stands on it will still change, and its parameters with it.** So it is there to try, and not ready for an app yet.
- **Wherever something runs, the same thin ring turns:** in a `NockerlJobRow`, a `NockerlTodoWidget`, a `NockerlSearchField` and a `NockerlRecordingHud`. They still had the one of Material, which is thicker and gets longer and shorter while it turns. It is `NockerlSpinner`, as on the web. And a screen reader says "Running" for a job that runs, or what the app gives as `stateDescription`.
- **A `NockerlDateRangePicker` in a column that scrolls does not crash any more.** Its months scroll by themselves, and there is no end to the height there. So it is 568 high, like a dialog with a calendar. Everywhere else it is as high as before.

## 2.7.0

Released 2026-12-29. A chat gets everything around it, on the web and on Android: a message box that shows what still runs, stops a reply and opens by itself when Nockerl asks something, the photos of a message in one strip, a moment before the first word that is no empty box any more, and a message that says when it will be read. All small words are a step thinner, and the headings in a chat are large and thin. What to look at in an app that updates:

- **Web and Android:** a reply that has begun and has nothing in it yet shows a thin line in the place of its box. So a placeholder or an empty paragraph has to go.
- **Web:** the fields of a form bring no space of their own any more. A form gives it, with `gap: var(--space-5)`. The `className` of a `NockerlChatInput` is on the frame around all of it. And with Tailwind 4, the tokens belong into a layer, see "Fonts".
- **Android:** a heading that an app draws itself with `NockerlEyebrow` or `titleSmall` gets thinner. `NockerlFailedTurn` and `NockerlAgentTranscriptPanel` still work until 3.0, with a warning.
- **Swift:** `NockerlAgentTranscriptPanel` still works until 3.0, with a warning. Nothing else changes in an app.

### Every platform

- **There is one sign for copying,** the one that code boxes and messages have already. The button on its own and the one beside a value had another one that looked nearly the same.
- **The ground of a chat is a little lighter in the light theme,** `#d5dae1` in place of `#c9ced5`. So the small gray and amber words below a message can be read on it everywhere, also on its darkest facets. It is the token `color.chatBg`, and `color.surfaceFacetBase` for the faceted background.
- **The headings in a chat are large and thin,** on the web and on Android: `h1` 24 and `h2` 20 at a weight of 200, and `h3` 16 at 300. They were as large as the text, and bold. It is the density `compact` of the formatted text, and a page and a card stay as they are. A heading has one weight now, also when a model puts stars around all of it.
- **All small words are a step thinner,** 400 in place of 500: names of fields, entries, tags, chips, tabs, states, and the title of a toast or a banner. 500 begins at a size of 16. In a running text, a stressed word, a heading and a link keep it. On the web it is the new token `--font-weight-label`, in Swift `Font.Weight.nockerlLabel`, and in Kotlin `NockerlLabelWeight`, for the small words of an app. The two styles `title.small` and `eyebrow` have it, too, on Android `titleSmall` and `NockerlEyebrow`. So what an app has written with one of them gets thinner.

### React

#### The message box

- **The message box shows what still runs.** `NockerlChatInput` takes `running`: a tag in its edge ("2 running", "3:30 PM"), and a list with a "Stop" for each job. A click on the tag pulls the cyan line up, and it becomes the edge of the list. It opens over the conversation and pushes nothing away, and one can go on writing. Without `running`, the box is the one of before.
- **"Stop" stands on the line of the message box while a reply is written,** with `onStop` of a `NockerlChatInput`. So the round button stays what it is, and somebody can write or speak meanwhile. With `stopping` it says "Stopping", and nobody can press it twice.
- **The message box opens by itself when Nockerl asks something,** with `question` of a `NockerlChatInput`: a yellow tag on the line, what it asks, what it is about, and the answers. Those are always in view, also below a long text, and do nothing in the first 0.7 seconds. So nobody allows something that he has not seen. Escape puts the question away, and the tag brings it back.
- **A `notice` stands on the same line,** like "The recording gave no text", in red when something went wrong. And `action` gives the round button something else to do for as long as it is there, like finishing a recording or trying again.
- **`NockerlApprovalActions` takes more answers,** as `others`, between no and yes: "Always allow". And with `tone="neutral"`, no and yes look the same, for something that can't be undone.
- **Whoever is writing in a `NockerlChatInput` goes on writing when a picture or a chip comes.** The field was made anew with the first one, so it lost the cursor, for example after pasting a picture. The frame around the pill is always there now. It looks the same.
- **And when a picture goes, too.** With the mouse, the cursor stays in the field. With the keyboard, the focus goes to the next picture, and to the field after the last one. The other pictures stay as they are, and are not drawn anew.
- **The same goes for a click on "Send", on the microphone and on the plus:** the cursor stays in the field. Until now, somebody had to click into it again after each message that was not sent with Enter.
- **Enter only ends a word that is still being put together,** as in Japanese or Chinese, and sends nothing in a `NockerlChatInput`. In Safari, that is so in a `NockerlDialog` as well, and Escape closes nothing then.
- **The field of a `NockerlChatInput` is as high as its lines, however wide it is.** In a window that got wider or narrower, it kept its old height until somebody wrote something. And one that was hidden in the beginning had none.
- **The `className` of a `NockerlChatInput` is on the frame around all of it,** and no longer on the pill alone. So a width or a margin from the app counts for the pill, its line and the pictures above them together. Until now, the pill went back to its own width as soon as a picture came.

#### A chat

- **Until the first word of a reply comes, there is no empty box any more.** A `NockerlMessage` from the agent with `status="working"` and nothing in it shows a thin cyan line in its place, and a small peak wanders along it. With the first word, the line becomes the upper edge of the box, which opens down from it. The message finds that out by itself, so an app passes nothing until then, no placeholder and no empty paragraph. A reply that ends without a single word has no box either, only the line below it.
- **A message that is sent while a reply is written can wait,** and says when it will be read: `waits` of a `NockerlMessage`, with "Next step", "When done" or "Now". With `onWaitsChange`, the other two stand beside it as small buttons. `statusText` can say why "Now" is not possible.
- **New: `NockerlPhotos`,** the photos of a message in one strip, all equally high. What has no room becomes a thin edge at the side, so one always sees how many there are. Two round buttons, a trackpad and the arrow keys move it on. A click makes a photo as large as the window: it grows out of its place, one can go closer and to the next one, and it goes back into its place. `NockerlPhotoViewer` does the same for a photo somewhere else.
- **New: `NockerlJumpToLatest`,** the round button that leads back to the newest message of a chat, with the number of new ones at its corner.
- **A `NockerlSystemLine` can say more, and opens.** With a `line`, a `time`, a `fullText` or `children` its words stand at the left, and a click turns the line into a box: both ends bend down and become its edge. Words that have no room end with "…", and the box has them in full. Of a long `fullText` it shows 12 lines and a button for the rest. With only a `text` and an `icon` it looks as before.
- **The head of a `NockerlCodeBlock` says more.** With `tone="error"`, the name is red and has a sign before it, and until now only the thin edge was red. A `language` without a `filename` stands at the left, in the place of the name. Beside a `filename` it is a small label, as before.
- **The sign of the language stands before the name** in the head of a `NockerlCodeBlock` and a `NockerlDiff`, small and gray, for 33 languages. The `language` says which one, in any spelling, and without it the ending of the `filename` does. A slim box has none, and for an error its own sign stands there.
- **Whoever copies a text gets only what one sees.** A sentence with a link that opens in a new tab had "(opens in a new tab)" in it, and a card its whole sentence for a screen reader.

#### Above the page

- **A `NockerlDialog`, a `NockerlDrawer` and a `NockerlBottomSheet` need no `stage` any more.** Without one they lie above the whole page, wherever they are written in it, so no column cuts them off. The page behind them can't be used meanwhile, holds still, and a screen reader does not find it. A dialog is never higher than the window: its middle scrolls, and the title and the buttons stay. The same goes for `NockerlOverlay`. With a `stage`, everything is as before.
- **The focus goes back to where it was when one of them closes,** also in a `stage`. Until now, every app had to do that by itself. Whoever still does it in `onDismiss` can leave it like that.
- **Escape does one thing at a time.** When a dialog closes with it, nothing behind it hears the key.
- **Paragraphs in a `NockerlDialog` and a `NockerlBottomSheet` stand as far apart as everything else in it.** In an app without Tailwind, the browser added its own margin to that. Whoever has taken it away by hand can leave that out now.
- **A `NockerlBottomSheet` is at most 640 wide,** and stands in the middle of a wide window. It was as wide as the window. On a phone nothing is different. The number is the new token `--size-sheet-max`.
- **New: `NockerlToastHost` and `nockerlToast()`.** The host stands once at the end of an app, and the function shows a message from anywhere, also outside of React. At most three stand in the corner, with the look and the movement of the website. They lie above everything, also above a dialog, and can be closed there. `NockerlToast` stays as the single card.
- **A `NockerlToast` waits while the tab is in the background,** as it does while somebody points at it. And `duration={Infinity}` stays, as `0` does. It closed at once.
- **The ring of a `NockerlToast` counts down in Safari, too.** It was empty there from the beginning.
- **A `NockerlTooltip` in one line:** `<NockerlTooltip text="Copy link">` around a button. The words stand above the whole page, so no column that scrolls cuts them off, and they turn to a side that has room. A button that is off can have one too, to say why. A screen reader hears the words together with the button. A finger gets none. The form with a function stays as it is, and without a `stageRef` its tips stand above the page, too.
- **Going quickly from one button to the next, with `delayMs={0}`,** no longer takes the second tooltip away after a moment. And a long word breaks in a tooltip.
- **A `NockerlMenu` and a `NockerlPopover` in one line around a button:** `<NockerlMenu items={actions} onActivate={run}>`, and `<NockerlPopover label="Cluster" content={<Cluster />}>`. They lie above the whole page, so no column cuts them off, and take care of the keys and the focus by themselves. Without room on their side they open on another one, or they get lower and scroll. The forms with a function and with a `handleRef` stay as they are, and need no `stageRef`, `triggerRefs` or `boundaryRef` any more.
- **An entry of a menu can be off, with `disabled`, or a real link, with `href`.** And `onActivate` also gets the click, for a router.
- **The list that an entry of a menu opens stands right beside its menu,** wherever that is. It stood too far to the right and too low, by as much as its menu was away from the corner of the stage. At the lower right it was outside of the window.
- **Letters lead to an entry of a `NockerlMenu`,** as in a `NockerlSelect`: with "r" to "Rename". In both, a space belongs to the name as long as somebody types. In a select, it took the entry.
- **The mouse may go straight to the list beside an entry.** The entries that it crossed on its way took the list away.
- **The focus is back on the button before `onActivate` is called.** So an app can put it into a field from there, and a dialog that an entry opens gives it back to the button.
- **The `place` of a `NockerlPopover` counts.** It did nothing until now.
- **The list of a `NockerlSelect` lies above the whole page,** so no column that scrolls and no dialog cuts it off. When there is no room below its field, it opens above it, or it gets lower and scrolls. The page holds still meanwhile, and a click beside the list only closes it. Until now, that click also pressed what was there.
- **After a click on a `NockerlSelect`, the keys work in Safari, too.** Safari gives a button no focus when somebody clicks on it.
- **A `NockerlSelect` has one ring for somebody with a keyboard,** in cyan. The white or black one of the browser lay on top of it.
- **Letters choose in a `NockerlSelect` that is closed, too,** as in the list of a browser: "c" takes "Coder", and nothing opens.

#### Forms

- **All fields of a form have the same distance, and begin at the same line.** A `NockerlTextField`, a `NockerlSelect` and a `NockerlTextArea` brought a space above them, but only below another one of the same kind, and a text area had an empty line below it. Nothing of that is there any more: the form gives the space, `gap: var(--space-5)`. Right inside of a `NockerlDialog`, a `NockerlBottomSheet` or a `NockerlDrawer`, two fields have it by themselves. A `NockerlCheckbox` and the circles of a `NockerlRadioGroup` stood 4 pixels too far to the left, and the words in a text area 2 too far to the right.
- **The cards of a `NockerlRadioGroup` stand below each other when there is no room for them,** also with `orientation="horizontal"`. On a phone, three of them had room for one word in each line.
- **A `NockerlSwitch` that is on and can't be changed is paler,** as it was meant to be. It looked like one that works.
- **A slider keeps all digits of its `step`.** With a `step` of 0.25 it said 0.3, 0.5 and 0.8, and with one of 2.5 it said 3 and 5. The app got these values, too.
- **The two handles of a `NockerlRangeSlider` stand at the ends of the filled part.** With 20 and 70 of 100, they stood at 29 and 63.
- **A step that has failed says what went wrong.** A vertical `NockerlStepper` shows the `description` of the step in red. Until now it said "Couldn't verify, check and retry" for every step, and only one without a `description` says that now.

#### Fonts

- **An app with Tailwind 4 gets its own bold text back.** The tokens have two names that Tailwind has, too, with other values: `--font-weight-semibold` and `--font-weight-bold` are 500 here, and 600 and 700 there. Whoever imported the tokens as the README said got all of his own bold text at 500. Import them above Tailwind and in a layer: `@import "@dizyx/nockerl-tokens/tokens.css" layer(nockerl);`. No component uses the two names any more, so all of them look the same whichever wins.
- **`--font-weight-semibold` and `--font-weight-bold` go with 3.0.** Take `--font-weight-medium` instead, it is 500 on both sides.
- **Load all five weights of Outfit,** 100 to 500. The README named only 300, 400 and 500. Without 100 and 200, large headings and the name beside a logo are thicker than they should be.

#### Everything else

- **A `NockerlListItem` that only leads somewhere is a plain button for a screen reader.** It said "not pressed" for every row. Now only a row with `selected` says whether it is chosen, so pass `selected={false}` for the ones that somebody can choose.
- **New: `NockerlEmptyState`,** for a list without entries, a search without a match, or something that could not be loaded: a sunken icon, a title, a text and buttons. It stands in the middle of the room that it gets, and `compact` is for a card or a narrow column.
- **New: `NockerlSkeleton` and `NockerlSkeletonGroup`,** gray shapes in place of what is still loading. Each has the corners and the height of the real thing, so nothing moves when that is there. They pulse, or a light band runs across with `motion="shimmer"`. A screen reader hears the `label` of the group once, and none of the shapes.
- **A `NockerlButton` and a `NockerlIconButton` with an `href` are real links,** and look exactly like the buttons. So somebody can open one in a new tab or copy its address. One that is off or still loading leads nowhere.
- **A `NockerlStatusDot` with `outline` can be seen in every app.** Without a `surface` there was nothing at all.
- **A `NockerlDivider` with a `label` keeps its `id`, its `ref`, `aria-hidden` and everything else that it gets,** at the element around the word. It lost all of that.
- **The bars of a `NockerlBarChart` are as high as their values.** A bar of half the value is half as high now. In a chart of the usual height, every bar above about 60 percent of the largest value was as high as the largest one. And all of them stand on one line, also when a label needs two.
- **The line in a `NockerlSessionChip` and a `NockerlContextChip` shows how full the context is.** It was always empty.
- **A `NockerlFileExplorer` without files looks the same in every app.** The box with "No files" was 90 or 58 pixels high, depending on which style sheet came last.
- **A folder that is off in a `NockerlTree` stays as it is,** also with the arrow keys. A click did nothing already.
- **A `NockerlChip` with nothing but an X is no longer "not pressed" for a screen reader.** Only one that somebody can choose says that, so pass `selected={false}` there.
- **The number on a `NockerlNavItem` with `layout="stack"` stands beside the icon.** It lay on top of it, and nobody could read it.

### Android

#### The message box

- **The message box shows what still runs, and "Stop",** as on the web. `NockerlChatInput` takes `running`: a tag in its edge ("2 running", "3:30 PM"), and a list with a "Stop" for each job. A tap on the tag pulls the cyan line up, and it becomes the edge of the list. It opens over the conversation and pushes nothing away, and one can go on writing. "Back" closes it again. With `onStop`, a second tag stops the reply that is written right now, also while the box is not `enabled`. What stands above the box, like a picture or a recording, goes up with the line. Without both, the box looks as before.
- **The message box opens by itself when Nockerl asks something,** as on the web, with `question` of a `NockerlChatInput`: a yellow tag on the line, what it asks, what it is about, and the answers. Those are always in view, also below a long text, and do nothing in the first 0.7 seconds. So nobody allows something that he has not seen. "Back" puts the question away, and the tag brings it back.
- **A `notice` stands on the same line,** like "The recording gave no text", in red when something went wrong. And `action` gives the round button something else to do for as long as the app passes it, like finishing a recording or trying again.
- **`NockerlApprovalActions` takes more answers,** as `others`, between no and yes: "Always allow". And with `neutral`, no and yes look the same, for something that can't be undone.
- **The round button of a `NockerlChatInput` does what it shows.** After somebody had written something, it showed the arrow, but a tap on it still began to record. `Modifier.longPressPop` always did what it was told first, so everything else with it is repaired, too.
- **A keyboard and a screen reader can press the round button of a `NockerlChatInput`.** It only knew fingers.
- **Whoever is writing in a `NockerlChatInput` goes on writing when a picture or a chip comes.** The field was made anew with the first one, so it lost the focus, and the keyboard of the phone went away.
- **A `NockerlChatInput` that is off has one edge.** Around its field was a second, thin one.

#### A chat

- **Until the first word of a reply comes, there is no empty box any more,** as on the web. A `NockerlMessage` from the agent with the status `WORKING` and nothing in it shows a thin cyan line in its place, and a small peak wanders along it. With the first word, the line becomes the upper edge of the box, which opens down from it. The message finds that out by itself, so an app puts nothing into it until then, no placeholder and no empty box. A reply that ends without a single word has no box either, only the line below it.
- **A `NockerlMessage` says when it will be read** that somebody has sent while a reply is still being written. With `waits` there stands "Next step", "When done" or "Now" below it, and with `onWaitsChange` the other two as small buttons. `statusText` can say why "Now" is not possible. The bubble is a little paler as long as that. A quick second tap does not take a choice back, and a screen reader hears what each button does.
- **New: `NockerlPhotos`,** the photos of a message in one strip, all equally high, as on the web. What has no room becomes a thin edge at the side, so one always sees how many there are. A tap makes a photo as large as the screen: it grows out of its place, a double tap or two fingers bring it closer, a swipe leads to the next one, and it goes back into its place when somebody pulls it down. `NockerlPhotoViewer` does the same for a photo somewhere else, with `rememberNockerlPhotoPlaces()`.
- **A `NockerlSystemLine` can say more, and opens,** as on the web. With a `line`, a `time`, a `fullText` or `content` its words stand at the start, and a tap turns the line into a box: both ends bend down and become its edge. Words that have no room end with "…", and the box has them in full. In a list, the line stays where it is below the finger. With only a `text` and an `icon` it looks as before.
- **A card that the app opens by itself,** with `expanded` and without a tap on it, opens as fast as after a tap. It got higher by one pixel with each picture, so a long text took seconds. That was so in `NockerlToolCard`, `NockerlThinking` and `NockerlSubagentCall`.
- **New: `NockerlProseHeading`,** a heading of a formatted text with its look, its one weight, and a mark for a screen reader. `NockerlProseBlock.CHAPTER` stands for `h1` and `h2`, which have more space above them in a chat than the others.
- **The head of a `NockerlCodeBlock` says more,** as on the web. With the tone `ERROR`, the name is red and has a sign before it, and until now only the thin edge was red. A `language` without a `filename` stands at the start, in the place of the name. Beside one it is a small label, as before.
- **The sign of the language stands before the name** in the head of a `NockerlCodeBlock` and a `NockerlDiff`, small and gray, for 33 languages. The `language` says which one, in any spelling, and without it the ending of the file does. A slim box has none. With very little room, or very large letters, the sign stands alone, without the small label.
- **The line below a `NockerlMessage` says beforehand how high it will be,** also when its words break. It said too little then, so a row with `IntrinsicSize.Min` cut it off.

#### New parts

- **New: `NockerlSwitch`,** with the look of the web. With a `label` it is a whole row, and a tap anywhere on it counts. It is 48dp high for a finger, a screen reader says "On" or "Off", and `loading` shows in its thumb that the app is still at it.
- **New: `NockerlRadioGroup`,** with the look of the web, for exactly one of a few things. The options stand below or beside each other, as a list or in cards. The whole row counts, a finger can hit it 48dp high, and a screen reader says which one is chosen and how many there are. With `invalid` it says that somebody has to choose.
- **New: `NockerlSlider`,** with the look of the web. A tap goes there, a finger that moves sideways takes the handle along, and one that moves up or down still scrolls the page. The value stands above the handle meanwhile. Steps of 0.05 are exactly that, and the volume keys of a screen reader and the arrow keys move it by one.
- **New: `NockerlSpinner`,** with the look of the web, for something that takes a moment. It comes in four sizes, or in any other.

#### Everything else

- **A screen reader says how each step of a `NockerlTodoWidget` is doing,** together with its words: "Running, Write the tests". It said nothing about a step that runs or is still to come.
- **The words on a `NockerlBadge` and a `NockerlChip` have the weight 400,** like all small words now. They were 300, because both took the style of the buttons.
- **Nobody gets a bold any more that was never drawn.** The boldest weight of Nockerl is 500. For a text with `FontWeight.Bold`, Android drew the letters twice, a little beside each other. Now it takes 500.
- **A `NockerlBadge` takes any `color`,** like one that somebody has given to a label, and so does `NockerlBadgeDot`. The words are mixed with the color of the card, as on the web.
- **New: `NockerlColors.softInk(tone)` and `NockerlColors.inkOn(fill)`,** the two colors that the parts themselves use: for small words in a tone, and for words on a full color. `LocalNockerlColors.current.softInk(tone)` is the way there.
- **In a row with `IntrinsicSize.Min`, nothing is cut off any more on a wide screen or in a table.** A card, a message, a banner and a vertical `NockerlStepper` stop at a width of their own, but said how high they would be with all of the room. And a `NockerlProseTable` whose words break said a line too little.
- **A `NockerlSegmented` crashes no row any more.** A row that is as high as what is in it, with `IntrinsicSize.Min`, asks for that beforehand, and the control had no answer. It looks as before. A screen reader says now which segment is chosen and how many there are, and somebody with a keyboard sees which one he has reached. Without an end to the room, all segments are as wide as the widest one, and the chosen one has its edge there, too.
- **`NockerlFailedTurn` is deprecated** and goes with 3.0. `NockerlMessage` shows a reply that has failed, with the status `FAILED`.
- **`NockerlAgentTranscriptPanel` is deprecated** and goes with 3.0. An app that shows a chat has more to do than this list can: it follows a reply that is still being written, holds the line that somebody is reading, and loads what is older. A `LazyColumn` with `NockerlMessage` and the cards in it takes its place.

### Swift

- **New: `softInk(tone)` and `inkOn(fill)` of a `NockerlPalette`,** the same two colors as on Android: for small words in a tone, and for words on a full color.
- **All words in a `NockerlSelect` are Outfit now,** and so is the number on a tab. Some of them had the font of the system, and the small headings of a `grouped` list were bold and spread.
- **`NockerlAgentTranscriptPanel` is deprecated** and goes with 3.0, `NockerlTranscriptItem` with it, as on Android. An app that shows a chat has more to do than this list can, like following a reply that is still being written.

## 2.6.1

Released 2026-12-28. Fixes for the web, first of all for Enter in a `NockerlDialog`. There is nothing to change in your code. Android and Swift are the same as in 2.6.0.

- **An app with Tailwind** looks as before, apart from a vertical divider and from long words that ran out of their part.
- **An app without Tailwind** gets the sizes that were drawn: a few parts get a little smaller there, like badges and tabs.

### React

- **Enter on "Cancel" in a `NockerlDialog` cancels.** It said yes instead, and so did Enter on the X, or on a list inside of the dialog. Since 2.0.0 it did that, also with `tone="destructive"`. Enter still says yes from a field, and after a click on the words.
- **Every part looks the same in an app with Tailwind and in one without.** Tailwind measures every element with its padding and its edge, and takes away what a browser does by itself. About 60 parts left that to the app, so without Tailwind a `NockerlBadge` was 2 to 6 pixels higher, and the number in a tab 8 pixels wider. Now each of them says itself what it needs.
- **A vertical `NockerlDivider` is as high as its row,** also in an app with Tailwind. There it was 20 pixels high and hung from the top. And the words in a `NockerlTextArea` have the same 2 pixels of room around them everywhere.
- **What is closed in a `NockerlListItem` cannot be reached with the keyboard** in an app without Tailwind either.
- **A long path breaks and no longer runs out of its part:** in a card, a callout, a banner, a toast, a dialog, a sheet and a drawer, in the words around a field, a checkbox, a switch and a radio group, in steps, in a to-do list, and in the content of a tab. A normal word stays in one piece, as before. The words on a button, a badge or a tab stay on one line.
- **A `NockerlIconButton` is as wide as its `size` says,** also in a row that is too full. It got narrower there.

## 2.6.0

Released 2026-12-28. The cards for an agent in a chat, on the web and on Android: one for each of its tools, one for its subagents, and one for what it thinks. With them come a list of facts, and a diff of what has changed in a file. What to look at when you update:

- **Web and Android:** text from a parser and several messages in a row look a little different than in 2.5.0, because that version had left the look that was drawn for them.
- **Web:** nothing to change in your code.
- **Android:** an app that builds a `NockerlColors` of its own has to pass `thinking`. `NockerlThinking` is purple now. Its old call and the two old cards for subagents still work until 3.0, with a warning.
- **Swift:** the two old cards for subagents still work until 3.0, with a warning.

### Every platform

- **New color: `thinking`,** for what an agent thinks before it answers. It is purple, `#C084FC` in both themes. On the web it is `--color-thinking`, on Android `LocalNockerlColors.current.thinking`, in Swift `thinking` in `NockerlPalette`. An Android app that builds a `NockerlColors` of its own has to pass it. One that copies the ones of Nockerl with `copy()` does not.
- **A color for tools without a family,** `family.default`, a gray for the tile of a skill, a worktree or a team. It is the same in both themes, like the other five.
- **Every name with its sign as a plain SVG,** for a README or a slide, where no component can stand. They are in [`logos/lockups`](https://github.com/dizyx/nockerl-design/tree/main/logos), for a light and for a dark surface. The words are drawings, so nobody needs the font.
- **`LICENSE` has only the text of the MIT license now,** so GitHub and every tool that looks for a license call it by its name. What comes from others is in `THIRD-PARTY.md`: the two fonts, and the signs from Lucide, Feather and Google's Material Icons. Every package brings the licenses of what is in it. Until 2.5.0, the Android package came without those of the fonts, and nobody was told about the signs.

### React

- **New: `NockerlToolCard`,** one call of a tool: its name and what it does, labels, a second line, and how it is doing. Whatever is cut off opens in full with a click, in every status, also while the tool waits, runs or needs an answer. The card has an arrow only when there is something to see, and finds that out again when the width changes. What is inside is only created while it is open. With 200 cards on the page, one more takes 9 ms.
- **New: `NockerlKeyValue`,** a list of facts about one thing, each a label and its value. `compact` is for a card, to show what a tool was given, and `regular` for a surface of its own. The label goes above its value when the list is narrower than 360 pixels. A long text is cut after four lines, with "Show all" below, and several lines stand in a code block. On a surface of its own, everything in the letters for code and every long text can be copied, and the button for that comes out under the mouse. In a card, only what has a `copyText` has one. A value stands there exactly as it is, with every space: a list has ", " between its texts, an empty text says "Empty", and only what is not there says "Not set".
- **New: five parts for subagents.** `NockerlSubagentCard` shows what one does, on which model and where, its last steps, and how it ended, in twelve states. All of its steps and its model calls stand in rows that open, with small buttons like "Refresh" below them. "Stop" asks back first. `NockerlSubagentGroup` holds several that were started together, and the cards are smaller in it. `NockerlSubagentStep` is one line of what a subagent did, or its task. `NockerlSubagentTool` is one tool with its input and its result, and `NockerlSubagentCall` one call of a model, with what was sent to it as its `record`.
- **New: `NockerlDiff`,** what has changed in a file: new lines, old lines, and the words that are different in them, with the old and the new number in front of each line. Give it two texts, and it compares them, or the lines of a patch. Unchanged lines far from a change fold up, and a click brings them back. `view="split"` puts the old and the new text side by side, where there is room for both. With `wrap`, long lines break, so nobody has to scroll in the card of a tool to see all of a change. 5,000 lines are compared and on the screen in 25 ms.
- **Letters that nobody sees have a label now,** wherever a card shows what a tool was given: in the row of a tool, in a code block, in a list of facts, in a diff, for a subagent, and in a badge. Some take no room, and some turn around what follows, so that a command looks like another one. In its place, each has a small amber label with its number, "U+202E", and no effect any more. Copying still gives the exact text. An emoji stays as it is.
- **Tables and trees from a command are straight** in `NockerlCodeBlock`, and in the new diff. Space Mono has no signs for their lines, and those of another font are a little wider or narrower. So a table of 60 letters ended one letter too early on a Mac. What stands behind an emoji or a Chinese letter is in its column as well: both have the room of two letters, as in a terminal.
- **New: `plain` on `NockerlProseTable`,** a table with thin lines and no box, for a few settings in a card.
- **New: `NockerlThinking`,** what an agent thinks before it answers: a quiet purple card in a reply, closed at first. An open card grows while the text is being written, and a closed one stays closed. Without a text it has no arrow, because there is nothing to open.
- **The sign for copying is larger on a code box and below a message,** as it was drawn from the beginning. The button itself is as large as before, and nothing around it moves.
- **Several messages in a row have the corners that they were drawn with:** the first one is round on all sides, one in the middle has two small corners, and the last one has one. In 2.5.0 the first one had two.
- **`NockerlProse` looks the way it was drawn, too:** a task that is done is struck out, and its box looks like a small `NockerlCheckbox` and is set in like a point of a list. Strong words in a quote have the full ink, a table has more room, the numbers of a list are stronger, and headings are set a little closer.
- **`NockerlProse` keeps its numbers and its pictures in an app with Tailwind.** Its reset takes the numbers away from every list, so only an empty space was left in front of the steps. And it makes a block of every picture, so one in the middle of a sentence tore it apart.
- **`NockerlPagination` shows "…" where pages are left out.** Since 2.0.0 it had "&;" there, because of a slip. And a screen reader calls it "Pagination" now, and no longer by the name of the component.
- **The text fields are quiet in the console.** While somebody developed an app with a `NockerlTextField` or a `NockerlTextArea`, it said that a raw input should be a part of Nockerl, about the input in such a part. The same goes for a `NockerlWell` with another input, like a search field.
- **Every option that can be left out also takes `undefined`.** An app with `exactOptionalPropertyTypes` can write `time={call.time}` now, also when a call has no time. Before, it did not compile. While an app runs, nothing is different.

### Android

- **New: `NockerlToolCard`,** one call of a tool, with the same options as on the web: its name and what it does, labels, a second line, and how it is doing. Whatever is cut off opens in full with a tap, in every status, also while the tool waits, runs or needs an answer. The card has an arrow only when there is something to see, and finds that out again when the width changes. What is inside only exists while it is open. In a list, the row stays below the finger when the card opens and closes, also in a list that is built from the bottom up. With 200 cards on the screen, one more takes 11 ms on a computer.
- **Letters that nobody sees have a label now,** as on the web: in the row of a tool, in a code block and the name above it, and in a badge. In its place, each has a small amber label with its number, "U+202E", and no effect on the text around it any more. The copy button and a selection still take the exact text. An emoji stays as it is.
- **`NockerlThinking` is purple now,** as on the web: a quiet card in a reply, closed at first, with the text inside. It opens and closes by itself, and `detail` stands behind the title: "42 words". The text is called `text`, and whoever keeps track of the card uses `expanded` and `onExpandedChange`. A long text stays fast while it is growing. The call with `reasoning` and `onToggle` still works until 3.0.
- **New: `NockerlKeyValue`,** a list of facts about one thing, with the same options as on the web. `COMPACT` is for a card, to show what a tool was given, and `REGULAR` for a surface of its own. The label goes above its value when the list is narrow, or when the letters are large. A long text is cut after four lines, with "Show all" below, and several lines stand in a code block. On a surface of its own, everything in the letters for code and every long text has a copy button. In a card, only what has a `copyText` has one. A value stands there exactly as it is, with every space. A screen reader says a label together with its value.
- **New: five parts for subagents,** the same as on the web. `NockerlSubagentCard` shows what one does, on which model and where, its last steps, and how it ended, in twelve states. All of its steps and its model calls stand in rows that open, with small buttons like "Refresh" below them, and their content only exists then. "Stop" asks back first, and two quick taps stop nothing. `NockerlSubagentGroup` holds several that were started together, and the cards are smaller in it. `NockerlSubagentStep` is one line of what a subagent did, or its task. `NockerlSubagentTool` is one tool with its input and its result, and `NockerlSubagentCall` one call of a model, with what was sent to it as its `record`. What has no room breaks, or opens in full with a tap. In a list, what was tapped stays below the finger.
- **`NockerlSpawnBlockCard` and `NockerlSpawnChildCard` are deprecated** and go with 3.0. `NockerlSpawnStatus` stays: `NockerlAgentWidget` needs it.
- **New: `NockerlDiff`,** what has changed in a file: new lines, old lines, and the words that are different in them, with the old and the new number in front of each line. Give it two texts, and it compares them in the same way as the web, or the lines of a patch. Unchanged lines far from a change fold up, and a tap brings them back. `SPLIT` puts the old and the new text side by side, where there is room for both. In the card of a tool, `wrap` breaks long lines, so nobody has to scroll to see all of a change. Of a long file only what is near the screen exists.
- **A message with "Copy" or another action below it** no longer crashes in a row that is as high as what is in it (`IntrinsicSize.Min`).
- **New: `plain` on `NockerlProseTable`,** a table with thin lines and no box, for a few settings in a card.
- **A text from a parser has smaller letters in a card.** `nockerlProseStyle` with `COMPACT` finds out by itself that it is inside of one. Its links look like the one in the row of the card there, with a thin cyan line, and the points of a list have a cyan dot. The dot and the line need `NockerlProsePoint` and `NockerlProseText`.
- **A text from a parser looks the way it was drawn,** as on the web: a task that is done is struck out, and its box looks like a small `NockerlCheckbox` and is set in like a point of a list. Bold words in a quote have the full ink, a table has more room, the numbers of a list are stronger, and headings are set a little closer. For the bold words and for what is struck out, a text with a style of its own has to be a `NockerlProseText`. `listIndent` of `nockerlProseStyle` is 28 dp now and was 24.
- **Several messages in a row have the corners that they were drawn with:** the first one is round on all sides, one in the middle has two small corners, and the last one has one. In 2.5.0 the first one had two.
- **A path stays in one piece in `NockerlCodeBlock`** when it has room in a row. With `wrap`, it could break after a slash before.
- **The sign for copying is another one on a code box and below a message,** the same as on the web, as it was drawn from the beginning. The arrow of "Show all" on a code box is a little smaller. The buttons are as large as before, and nothing around them moves. `NockerlCopyButton` keeps its own sign.
- **The packages are made for Kotlin 2.3,** and ask for `kotlin-stdlib` 2.3.0. In 2.5.0 they asked for 2.4.21. The compiler of an app with Kotlin 2.3 could read them, but other tools in its build could not, like Hilt 2.59.

### Swift

- **`NockerlSpawnBlockCard` and `NockerlSpawnChildCard` are deprecated** and go with 3.0. The new card for subagents is on web and Android, and Swift has none, because Nockerl Voice has no chat. `NockerlSpawnStatus` stays: `NockerlAgentWidget` needs it.

## 2.5.0

Released 2026-12-28. The parts for a chat, on the web and on Android: a message with everything about it below the bubble, a quiet line from the system, the look of text from a parser, and one box for all code. What to look at when you update:

- **Web:** `NockerlSwitch` shows its `label` now. If your page has the same words beside the switch already, pass them as `ariaLabel`.
- **Android:** code and technical words are in Space Mono now, and every shadow has a hard edge. An app that builds a `NockerlColors` of its own has to pass `code`.
- **Swift:** nothing to change in your code.

### Every platform

- **Six colors for code,** for the words that a highlighter finds: `code.keyword`, `code.function`, `code.string`, `code.number`, `code.type` and `code.comment`. They are made for the sunken box that code stands in, `canvasAlt`, and reach a contrast of 4.5 or more there in both themes, also on a highlighted line. On the web they are `--color-code-keyword` and so on, on Android `LocalNockerlColors.current.code`, in Swift `codeKeyword` and so on in `NockerlPalette`. An Android app that builds a `NockerlColors` of its own has to pass `code` now. One that copies the ones of Nockerl with `copy()` does not.
- **Gray words on the page are a little darker in the light theme:** `onCanvasMuted` is `#525252` and was `#5A5A5A`. On the ground of a chat they had a contrast of 4.4, and now they have 4.9.

### React

- **New: `NockerlMessage`,** one message of a conversation, from the user or from the agent. Everything about it stands below the bubble: whether it arrived, when, by which model, and what can be done about it. So the words always stay, also when something went wrong. A reply has one width from its first word on, and nothing moves while it is written. It takes any parts: text, a to-do list, a tool card, text again. With 200 messages on the page, one more takes 6 ms.
- **New: `NockerlSystemLine`,** a quiet gray line between two messages, about the conversation itself: "Context compacted".
- **New: `NockerlCodeBlock`,** one dark box for all code, and for what a command has printed. The copy button is always there and copies all of it. A long line scrolls sideways, or breaks with `wrap`, and never after a hyphen, so `--tests` stays in one piece. A long output is cut after `maxLines`, with "Show all 214 lines" below. There are line numbers, highlighted lines and a slim size for cards, and your highlighter brings the colors as `{ text, kind }`. 5,000 colored lines are on the screen in 30 ms, because only what is near it is drawn.
- **New: `NockerlProse`,** the look of text that comes from a parser: headings, paragraphs, lists, tasks, quotes, code, links, tables, lines and pictures. It is a frame around plain HTML, `compact` for a chat and `comfortable` for a page, and you bring the parser. `NockerlProseTable`, `NockerlCodeBlock` and `NockerlLink` go into it.
- **New: `NockerlCopyButton`,** an icon button that shows a check for two seconds after copying, and a screen reader says "Copied". When the browser does not allow it, there is no check, and a screen reader says "Not copied".
- **`NockerlSwitch` shows its `label`.** It took one and did nothing with it: there were no words, and a screen reader had no name for the switch. With a `label` it is a whole row now, with the `description` as a second line, and a click on the words switches, too. With `ariaLabel` it is the switch alone, as before.
- **The line below the active tab is back.** `NockerlTabs` in its normal look never showed it, because it lay one pixel outside of the list and was cut off. It also gets the right width when your font loads after the tabs are there.

### Android

- **New: `NockerlMessage`,** one message of a conversation, with the same options as on the web. Everything about it stands below the bubble: whether it arrived, when, by which model, and what can be done about it. A reply has one width from its first word on, up to 760 dp, and nothing moves while it is written. A finger hits copy and each action on 48 by 48 dp, and everything in it, however long the message is. A screen reader says who wrote a message, and that one was not sent, that a reply failed, or that it was stopped. With 200 messages in a list, one more takes 2 ms on a computer.
- **New: `NockerlSystemLine`,** a quiet gray line between two messages, about the conversation itself: "Context compacted".
- **New: `nockerlProseStyle`,** the look of text that comes from a parser. It has a style for each element, for links and for code in a line, and the space between them, `COMPACT` for a chat and `COMFORTABLE` for a page. You give all of it to your Markdown library. What needs more than a style has a part of its own: `NockerlProseText` for a text with code in it, `NockerlProsePoint` and `NockerlProseTask` for lists, `NockerlProseQuote`, and `NockerlProseTable`, whose words break and which scrolls sideways when it has too many columns.
- **New: `NockerlCodeBlock`,** one dark box for all code, and for what a command has printed, with the same options as on the web. The copy button is always there and copies all of it. A long line scrolls sideways, or breaks with `wrap`, and never after a hyphen. A long output is cut after `maxLines`, with "Show all 214 lines" below. Your highlighter brings the colors, as `NockerlCodePiece` or in an `AnnotatedString`. 5,000 colored lines are on the screen as fast as 50, because only what is near it exists. Tables and trees that a command prints are straight, as in a terminal. When a long box closes, "Show less" stays below the finger.
- **Code and technical words are in Space Mono now,** the font for them on every platform: labels with `mono`, `NockerlLanguageBadge`, the timer of `NockerlRecordingHud`, the numbers in `NockerlNodeCell` and the count in `NockerlTodoWidget`. They were in the phone's own font. The `design-tokens` package brings Space Mono with its italic, about 220 KB. For your own texts use `nockerlMono()`, for example `MaterialTheme.typography.bodySmall.nockerlMono()`. It keeps size and line height, so no row grows.
- **Outfit has its weight 400 on Android, too.** Whoever asked for it got 500. The product name in `NockerlLockup`, the segments that are not chosen, read rows in `NockerlJobRow` and the steps to come in `NockerlStepper` are a little lighter now, as on the web.
- **`NockerlLanguageBadge` looks as on the web:** a soft gray pill with a thin edge. It was as dark as the box around code, so it could not be seen there.
- **`NockerlCopyButton` shows its check for two seconds,** as on the web, and a screen reader says "Copied". It was one and a half. New is `iconSize`, for a button with a small sign.
- **Every shadow has a hard edge now,** as on the web. The message box, the photos above it, the round buttons and their menu, the steps of `NockerlStepper`, `NockerlStatusDisc`, and the tiles on the card for subagents and on `NockerlThinking` still had a soft one. In the light theme you can see it. Only `NockerlRecordingHud` keeps its soft shadow, because it looks like the one of Nockerl Voice on the Mac.
- `NockerlStatusDot` with `pulse` stands still in its full color when animations are turned off in the settings of Android. It had stopped where it is palest, at 30 percent. While it pulses, it only draws and no longer recomposes. The red dot of `NockerlRecordingHud` stands still in the same way.

### Swift

- **The sign on the orange tile of `NockerlSpawnBlockCard` is dark in both themes.** In the light theme it was white, and hard to see.

## 2.4.0

Released 2026-12-27. The right logos on every platform, a darker cyan in the light theme, words that can be read on every soft label, and many repairs. What to look at when you update:

- **Web:** a `NockerlLink` with an `onClick`, HTML in the text of a banner, toast or callout, and CSS of an app that overrides the one of Nockerl.
- **Android:** rows with an icon button can get higher.
- **Swift:** nothing to change in your code.

### Every platform

- **The cyan of the light theme is one step deeper:** `#0E7490` instead of `#0891B2`. White text on it has a contrast of 5.4 now, and had 3.7. `accentPrimary`, `engineCloud`, `statusInfo`, `dotStreaming`, `sessionChipActive` and the soft tints move along. `accentPrimaryHi`, the lighter end of a cyan fill, is the cyan that was the accent before. The dark theme does not change.
- **A chat message has one width, for text and for code:** `size.chat.bubbleMax` is 730, and 760 on Android. It was 460. The message box on the web and on Android has the same width and grows along, so the two line up. On a phone both take the whole width, as before.

### React

- **HTML in the text of `NockerlBanner`, `NockerlToast` and `NockerlCallout` is no longer run.** A string is shown exactly as it is, letter by letter. Before, a script in a text from elsewhere ran in your page. If you used HTML for a bold word or a link, pass JSX: `message={<>Deploy finished. <b>api-server</b> is live.</>}`.
- **New: `NockerlLogo`, `NockerlProductMark` and `NockerlLockup`.** The logo, the sign of a product, and the name beside its sign. `<NockerlLockup product="Voice" />` finds the microphone of Nockerl Voice by itself. "CtxMS", "Security" and "Design" find theirs, and any other word keeps the peaks. All three come from the official drawings, so your app needs no copy of a logo. Favicons are in [`logos/favicons`](https://github.com/dizyx/nockerl-design/tree/main/logos/favicons).
- `NockerlLink` goes to its `href`. Before, a click did nothing at all, and Ctrl+click opened no new tab. If you go to the page yourself in `onClick`, call `event.preventDefault()` there now. The handler gets the event for that. A disabled link is read out as a disabled link.
- The style sheet of a component is in the page once, however many of these components there are. Before, each one brought a copy of its own, and that made long pages slow. On a page with 200 cards, one more card took 169 ms and now takes 7. With 500 cards it took 1,076 ms and now takes 19.
- The sheets no longer stand inside the components. In the browser, React puts them at the start of the `<head>`, in front of the CSS of the app, so a rule of the app that has the same weight wins now. Where a server renders only a part of the page, like an island in Astro, the sheet stands in front of the component, and there the one of Nockerl still wins. To be sure that the one of the app wins, name both classes, for example `.my-card.nk-surface`.
- The `textContent` of a component is only its text. The CSS was part of it before, so snapshots in your tests can change.
- **Buttons are written in normal words.** `NockerlButton` shows its text just as you write it, without capitals and without the tight spacing. So does `NockerlDevStatusBar`. Capitals are for small headings only.
- The primary `NockerlButton` is one solid cyan, without a gradient.
- No shadow has a blur any more. 30 components brought a soft one of their own, and now they have the hard edge of `NockerlSurface`, which falls straight down. `NockerlDrawer` and `NockerlBottomSheet` have no shadow, because theirs would fall to the side or up.
- The words on a soft `NockerlBadge` can be read. They are half the tone and half the color of text on a card, and reach a contrast of 4.7 or more. In the pure tone, red had 2.9. A `color` of your own is mixed the same way. The count on the active tab, the one in a tree and the one that wants attention in the navigation follow.
- The words on a `NockerlChip` that is not selected, or that has `token`, can be read, too. They are mixed the same way. In the pure cyan they had a contrast of 3.6 to 4.5 on a card, and now they have 4.6 or more. A dot in front of them keeps the pure cyan.
- `NockerlMenu` and `NockerlPopover` are a little lighter at the top. That was meant to be their look all along, but they only had it on the website.
- The style sheet of `NockerlPopover` has no more classes for buttons, links, fields and check rows (`nk-pp-btn`, `nk-pp-link`, `nk-pp-field`, `nk-pp-check`). No component used them. Put a `NockerlButton`, `NockerlLink`, `NockerlTextField` or `NockerlCheckbox` into the popover.
- `NockerlBottomSheet` has round corners only at the top, and no line at its sides. A rule of the card inside it had won over its own.
- Rows of `NockerlJobRow` that stand directly below each other have a thin line between them, like the rows of `NockerlListItem`.

### Swift

- **The logo has its cyan line now.** `NockerlLogo` shows the three peaks on the line that belongs to them. Its image for the menu bar has the line as well, in the color of the menu bar. The logo is a little wider at the same height, 72 to 56 instead of 64 to 56.
- **A lockup with the name of a product shows the sign of that product.** `NockerlLockup(product: "Voice")` finds the microphone of Nockerl Voice by itself. "CtxMS", "Security" and "Design" find theirs, and any other word keeps the peaks. Your own `mark` still wins.
- The `tone` of a `NockerlLockup` sets the colors of the words, too. Before, it only changed the logo, and the words kept the color of the theme.
- `NockerlProductMark` takes a `tone`, for a surface that does not follow the theme. In the light theme, the line around the signs is the darker cyan of that theme. It was a lighter one.
- **Buttons are written in normal words.** `NockerlButton` shows its text just as you write it.
- Text and icons on solid cyan are dark in the dark theme, like on the web and on Android. They were near-white, with a contrast of 2 to 1, and now have 7 to 1. You see it on the selected `NockerlChip`, on a solid cyan `NockerlBadge`, and on the button in `NockerlAgentTranscriptPanel` that jumps to the latest entry.
- The words on a soft `NockerlBadge` can be read. They are half the tone and half the color of text on a card, and reach a contrast of 4.7 or more. The count on the active tab in `NockerlTabs` follows.
- The words on a `NockerlChip` that is not selected can be read, too, and so can "Running", "Done" and "Failed" in `NockerlSpawnBlockCard` and `NockerlAgentWidget`. They are mixed the same way. In the pure color, "Failed" had a contrast of 3.7 in the dark theme. The dot beside it keeps the pure color.

### Android

- **A row with an icon button is at least 48 dp high now.** A finger hits a `NockerlIconButton` or `NockerlCopyButton` on 48 by 48 dp, also between two others or over a list, where it was 40. They look as large as before. Where a row has to stay as it is, pass the size once more as a modifier, for example `size = 28.dp, modifier = Modifier.size(28.dp)`. A finger still has its 48 dp then, over what is next to the button.
- **A long press on an icon button shows its name,** which is the `contentDescription`, and no longer counts as a tap. A mouse and a keyboard show it, too. If you put a `TooltipBox` around such a button, remove it, or two names appear.
- **The logos are the real ones.** `NockerlLogo` stands on its cyan line and is a little wider at the same height, 9 to 7. `NockerlLockup(product = "Voice")` shows the microphone of Nockerl Voice instead of the peaks. "CtxMS", "Security" and "Design" bring their own sign as well, and any other word keeps the peaks. A `tone` colors the words of the lockup, too. New are `NockerlProductMark` and `NockerlProduct`, and `mark` on `NockerlLockup` for a sign of your own.
- **The chosen segment of `NockerlSegmented` is an outline:** a thin cyan line and a cyan word, as on the web and in Swift, in a track that is a thin gray line. Nothing in it is filled any more, so the words stand on whatever is behind the control.
- Text and icons without a color of their own can be read directly in `NockerlTheme` and in the actions of `NockerlTopBar`, also inside `NockerlAppShell`. They were black there. Material's own surfaces still set the color that belongs to them.
- The words on a soft `NockerlBadge` can be read. They are half the tone and half `onCard`, and reach a contrast of 4.7 or more. In the pure tone, red had 2.9. A `NockerlChip` that is not selected, the state in `NockerlSpawnBlockCard` and `NockerlAgentWidget`, and the days between two dates in `NockerlDateRangePicker` follow.
- The signs on the colored tiles of `NockerlSpawnBlockCard` and `NockerlThinking` are dark in both themes. In the light theme they were almost white.
- `NockerlExtendedFab` shows its text just as you write it, without capitals.
- The discs of a vertical `NockerlStepper` are round, and the line of a horizontal one runs through their middle.
- **The cut corner is outdated.** `ChamferedCornerShape`, `NockerlChamfer` and `Radius.chamfer` are deprecated and go with 3.0, because all cards have one shape. Use `NockerlCardShape` instead.

## 2.3.0

Released 2026-12-23. Mostly for Android, where text can be read in more places. Nothing to change in your code, but an Android app needs Kotlin 2.3 or newer.

### Android

- Text and icons on solid cyan are dark in the dark theme, like on the web. They were near-white, with a contrast of 2 to 1, and now have 7 to 1. You see it on primary buttons, floating buttons, filled icon buttons, the send button, selected chips, the active segment, finished and current steps, and solid cyan badges. Material's own buttons, checkboxes, switches and date and time pickers follow, because `onPrimary` and `onSecondary` changed in the theme.
- Text and icons without a color of their own can be read. They were black, also on dark cards, unless something around them set a color. `NockerlCard`, `NockerlSurface`, `NockerlFormSection`, `NockerlNavSurface` and the page of `NockerlAppShell` now give them the color that belongs to their surface. Text with a color of its own does not change.
- `NockerlNavSurface` is solid when it is a drawer, so the app does not show through the menu. Pass `surface = NockerlNavSurfaceStyle.TRANSLUCENT` for the old look.
- `NockerlNavSurface` as a drawer and `NockerlToast` keep their touches. A tap on them no longer reaches what is behind, and a tap on an empty spot in the drawer no longer closes it.
- `NockerlFacetedBackground` stands still by itself when animations are turned off in the settings of Android, and it no longer paints past its own edge.
- The packages are built with Kotlin 2.4.21. Your app needs Kotlin 2.3 or newer.

### React

- The example in the README works now. It used component names that the package does not have. There are no code changes that you can see.

### Swift

- No code changes.

## 2.2.1

Released 2026-12-22. Fixes only. Nothing to change in your code.

### React

- `NockerlListboxOption` no longer breaks hydration when it is rendered on a server. Before, React discarded the server markup for the whole tree and rebuilt it in the browser, with error #418 in the console. This only affected pages that place the option row directly.
- `NockerlFacetedBackground` follows the system's reduced motion setting by itself, also when it changes while the page is open. You no longer have to pass `reduced` for that. `reduced` can still stop the motion for everybody, but `reduced={false}` no longer overrides somebody who asked for less motion.

### Swift

- The package builds for iOS 15 and later. It was listed as supported before, but it did not compile. tvOS and watchOS are no longer listed, because they never compiled either.
- On macOS, `NockerlInfoTip` no longer takes a window's first focus. When it was the first control, the window opened with a focus ring around its small icon. You can still reach it with the keyboard like any other button.

### Android

- The install instructions now use Maven Central, where the packages have been since 2.1.0. You need no GitHub token for it. There are no code changes.

## 2.2.0

Released 2026-08-06. New in the Swift package. Nothing to change in your code.

### Swift

- The product marks ship with the package. `NockerlProductMark(.nockerl)` is a ready-made view, and `NockerlProduct.nockerl.image` is the plain image. Both follow light and dark mode.
- `NockerlRecordingHUD` and `NockerlLockup` accept a `mark:`, so you can show your own mark instead of the Nockerl one. Existing calls compile unchanged.
- The marks load in apps built with Xcode or `xcodebuild`. They are missing after a plain `swift build`, which does not compile asset catalogs.

### React and Android

- No code changes.

## 2.1.1

Released 2026-08-05, on npm and for Swift only. There is no 2.1.1 on Maven Central, so on Android go from 2.1.0 straight to 2.2.0.

### React

- Node can import `@dizyx/nockerl-react`. In 2.1.0 it could not, so server rendering in Astro and Next.js, tests in Vitest and Jest, and plain Node scripts all failed. Bundlers and Bun were not affected.

### Swift

- No code changes.

## 2.1.0

Released 2026-08-05. The packages are on npm and Maven Central, so installing them no longer needs a GitHub token.

### What you have to do

- **React and web tokens:** remove the `@dizyx:registry=https://npm.pkg.github.com` line and its token from your `.npmrc`. While that line is there, npm keeps looking in the old registry, which does not have this version.
- **Android:** remove the GitHub Packages repository and its credentials from `settings.gradle.kts`, and keep `mavenCentral()`. The coordinates are the same.

### React

- New components: `NockerlCallout` and `NockerlBanner`.
- Selected and pressed states are drawn as a cyan outline instead of a tinted fill. This applies to list rows, select options, table and tree rows, radio cards, navigation items, the segmented control, buttons and icon buttons. No API changed, but they look different.
- Hovering a navigation item shows a gray outline instead of a fill.

### Tokens, Android and Swift

- No token values changed, and there are no code changes for Android or Swift.

## 2.0.0

Released 2026-08-02, as a Git tag only. The first version in this public repository.

Swift can use it, because Swift Package Manager installs from the tag. It was never on npm or Maven Central, so React and Android start at 2.1.0.
