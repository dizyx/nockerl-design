### React

- **A row of `NockerlWidgetRows` and `NockerlWidgetTable` tells by itself when its address leads to another website:** leaving `external` out checks the address against the origin of the page, so `hrefOf` on `NockerlWidget` gets the external sign and a new tab without extra props. Explicit `external: true` and `external: false` still count as given.

### Android

- **New: `isExternal` at `NockerlWidget`,** so an app can mark rows and table rows of `body` and `largeBody` that lead to another website by the `id` the server sent.
