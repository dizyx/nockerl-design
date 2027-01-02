### React

- **Eight geometric grounds in `NockerlFacetedBackground`:** Plates (default), Folded paper, Lines, Mountains, Terraces, Twist, Needles, and Ribbons, selected by `ground` or live via `data-ground` on an ancestor such as `<html>`.
- **Smooth 30 fps rendering on one shared WebGL 2 surface:** all grounds on a page share a single `OffscreenCanvas` context with per-pixel dithering, pause when hidden or out of view, rest after two minutes without input, and fall back to a crisp 2D still without WebGL 2.
- **New: `nockerlWave`**, sending a wave through visible grounds when an answer arrives (`nockerlWave('answer')`) or from a chosen origin; `NockerlChatInput` starts a wave by itself on send.
- **New: `NockerlGroundChoice` and `NOCKERL_GROUND_LIST`**, a container-responsive radio group of eight live slanted strips for settings and the shared list of ground ids and names.
