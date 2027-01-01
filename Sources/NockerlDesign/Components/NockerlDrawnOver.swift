// NockerlDrawnOver: a line around a part, the light at its top, the shade in a field. All of that lies over the part, and is
// only there to look at.

import SwiftUI

extension View {
    /// Draws something over it, and a click goes through that to the part below.
    ///
    /// A plain `overlay` does not promise the second half. Up to macOS 26, a click in the exact middle of a field was for
    /// the line around it at every fifth to tenth height, and the field got no cursor. A hand rarely hits that, and a tool
    /// that clicks for somebody always does.
    func nockerlDrawnOver<Drawing: View>(
        _ alignment: Alignment = .center, @ViewBuilder _ drawing: () -> Drawing
    ) -> some View {
        overlay(alignment: alignment) { drawing().allowsHitTesting(false) }
    }
}
