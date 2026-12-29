// The two colors for words that stand on a color, or that have one themselves. The same two as on Android, where they
// are `NockerlColors.inkOn` and `NockerlColors.softInk`.

import SwiftUI

public extension NockerlPalette {
    /// The color for words or a sign on a full `fill`, like the ones on a button. For small words in a tone there is
    /// ``softInk(_:on:)``.
    ///
    /// On the cyan it is ``onAccent``: dark in the dark theme, and white in the light one. ``statusInfo`` is the same
    /// cyan, so the color decides here and not its name. On any other fill it is nearly white or nearly black, by how
    /// light the fill is.
    func inkOn(_ fill: Color) -> Color {
        NockerlContrast.pickOn(fill, in: self)
    }

    /// The color for small words in a `tone`, on a card or on a soft ground of that tone, like the ones of a soft
    /// badge: half the tone, and half the color of the other words there. A pure tone is hard to read: red has a
    /// contrast of 2.9, and a text needs 4.5. The soft ground itself and a dot keep the pure tone.
    ///
    /// All tones of the palette reach 4.5 like that. A color that somebody has chosen for a label usually gets between
    /// 4 and 8. A very pale one in the light theme, or a very dark one in the dark theme, gets about 3.
    ///
    /// - Parameters:
    ///   - tone: the color that the words are about.
    ///   - ink: the color of the other words, where the surface is no card. Without it, it is ``onCard``.
    func softInk(_ tone: Color, on ink: Color? = nil) -> Color {
        NockerlContrast.mix(tone, into: ink ?? onCard, fraction: 0.5)
    }
}
