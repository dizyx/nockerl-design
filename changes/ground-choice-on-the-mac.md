### Every platform

- **A chosen strip in `NockerlGroundChoice` holds at least 230 wide in a narrow row,** so the longest ground name clears the slanted cut down to 560 wide while layouts at 640 and above stay unchanged.

### React

- **The focus ring on a horizontal `NockerlGroundChoice` strip keeps the ground filled to the lower edge,** removing the extra cyan bar at the bottom of the chosen strip.

### Android

- **System font scaling adjusts `NockerlGroundChoice` in row mode,** widening both the row threshold (never below 560 dp) and the chosen strip floor so large text fits without clipping.

### Swift

- **The focus ring of `NockerlGroundChoice` draws over the strip without moving the ground or the name,** and appears only for keyboard navigation (never on window open or after a pointer click).
- **Opening a strip in `NockerlGroundChoice` reveals a fixed-size live ground over the base tone with one turning name,** preventing bare cyan flashes and double labels during the transition.
- **VoiceOver tracks the chosen item in `NockerlGroundChoice` and `NockerlTabs`,** keeping one Tab stop for the group while announcing the active strip or tab as arrows move selection.
