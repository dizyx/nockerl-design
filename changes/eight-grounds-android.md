### Android

- **The ground is another one, and there are eight of it:** `NockerlGround` lists Plates, Folded paper, Lines, Mountains, Terraces, Twist, Needles and Ribbons, with `id`, `title` and `NockerlGround.of(id)`. `NockerlTheme` takes `ground` behind `mode` (read from `LocalNockerlGround`), and `NockerlFacetedBackground` takes `ground` as well.
- **It moves evenly at 30 pictures a second on Android 14+,** drawing a single `Mesh` built on a worker thread so `drawBehind` only calls `drawMesh`, with a bundled baseline profile for instant startup compilation. After two minutes without activity it comes to rest with no worker job or frame left running; older Android and software canvases draw one cached still picture at 24 seconds.
- **A message sends a wave through the ground.** `NockerlChatInput` sends its own wave by itself, and an app calls `LocalNockerlWaves.current.answer()` when an answer arrives.
- **New: `NockerlGroundChoice`,** for settings right below light and dark. One frame cut into eight slanted strips where the chosen ground opens with a cyan edge, stacking below 560 dp and sitting side by side from 560 dp on.
