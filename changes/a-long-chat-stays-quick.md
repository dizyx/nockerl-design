### React

- **A long chat is quicker:** it is there sooner, and a letter in the message box, the next words of a reply and a card that opens cost less, because none of them looks at the whole chat any more. With 600 messages, each of these takes about two thirds of the time of before, and a card opens in half of it. Hundreds of cards, tables and photos share one observer for their size.
- **What changes in a `NockerlMessage` stays in it,** so a browser no longer looks at the whole chat for one card that opens. Something of an app's own that hangs out of a message, such as a menu with `position: absolute`, lies below the next message now, and `position: fixed` counts from the message. In the top layer (`popover`, `<dialog>`), where all menus and windows of this package are, nothing changes.

### Android

- **A long chat is quicker there, too.** `NockerlToolCard`, `NockerlThinking`, `NockerlCodeBlock`, `NockerlChatInput` and `NockerlProjectPage` are not drawn again as long as nothing in them has changed, and a letter in the message box no longer draws the box around it.
