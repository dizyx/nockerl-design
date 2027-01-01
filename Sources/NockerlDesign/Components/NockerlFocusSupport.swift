// NockerlFocusSupport: asking for keyboard focus on both platforms, in one place.
//
// macOS has had `focusable()` since 12. iOS only gained it in 17, and before that a view has
// no keyboard focus to take. A component that wants focus asks for it here, and on an older
// iPhone or iPad it gets its view back unchanged. Touch works either way.

import SwiftUI

extension View {
    /// `focusable()` where the platform has it, and the view unchanged where it does not.
    @ViewBuilder
    func nockerlFocusable() -> some View {
        #if os(iOS)
        if #available(iOS 17.0, *) {
            focusable()
        } else {
            self
        }
        #else
        focusable()
        #endif
    }
}

/// The letter that somebody types to get to a name, in a row of tabs or in a list. Every other key is `nil` and belongs to
/// the window: Tab leads on, Escape closes, and with Command it is for a menu.
func nockerlTypedLetter(_ characters: String, _ modifiers: EventModifiers = []) -> String? {
    guard modifiers.isDisjoint(with: [.command, .control, .option]) else { return nil }
    let key = characters.lowercased()
    guard key.count == 1, let scalar = key.unicodeScalars.first, CharacterSet.alphanumerics.contains(scalar) else { return nil }
    return key
}
