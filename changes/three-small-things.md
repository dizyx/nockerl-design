### React

- **A row of `NockerlWidgetRows` and `NockerlWidgetTable` tells by itself when its address leads to another website:** leaving `external` out checks the address against the origin of the page, so `hrefOf` on `NockerlWidget` gets the external sign and a new tab without extra props. Explicit `external: true` and `external: false` still count as given.
- **The three dots of `NockerlNavLine` turn cyan when the open page stands behind them,** across the top and at the side, while keeping their unread count.

### Android

- **New: `isExternal` at `NockerlWidget`,** so an app can mark rows and table rows of `body` and `largeBody` that lead to another website by the `id` the server sent.
- **The three dots of `NockerlNavLine` turn cyan when the open page stands behind them,** across the top and at the side, matching the web.
- **Names in `NockerlPageHead` keep all the height they need** in every look and at larger font scales, so `didOverflowHeight` stays `false` without shifting any pixel.
