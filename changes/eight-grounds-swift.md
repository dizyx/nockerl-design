### Swift

- **Eight geometric grounds in `NockerlFacetedBackground`:** Plates is the default, and Folded paper, Lines, Mountains, Terraces, Twist, Needles, or Ribbons can replace it via `ground:` or `.nockerlGround(_:)`, with `NockerlGround.of(_:)` falling back to `.plates` for unknown names.
- **Smooth Metal rendering on macOS:** one shared Metal device, pipeline, and background render queue paint all visible grounds at 30 pictures a second with per-pixel dithering, coming to rest after two minutes without app-local input and stopping completely while hidden, covered, minimized, or paused.
- **New: `NockerlWaves.shared.sent(from:)` and `.answer(from:)`** send a wave across every visible moving ground from a SwiftUI global point or from the lower edge of each ground.
- **New: `NockerlGroundChoice`** shows all eight grounds live in one slanted frame (stacked below 560 wide, side by side from 560 on) with full VoiceOver and keyboard radio-group support.
