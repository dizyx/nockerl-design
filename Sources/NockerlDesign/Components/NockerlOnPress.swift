// NockerlOnPress: what a tap does on a part that can't be a `Button`, like a tab that has an X of its own.

import SwiftUI

extension View {
    /// All of it takes a tap, and VoiceOver presses it, too. With `onTapGesture` alone, VoiceOver calls it a button and says
    /// that the press is done, and nothing has happened.
    ///
    /// VoiceOver hears its words as one thing. As long as it is not live, it is no button.
    func nockerlOnPress(if isLive: Bool = true, _ press: @escaping () -> Void) -> some View {
        modifier(NockerlOnPress(isLive: isLive, press: press))
    }
}

private struct NockerlOnPress: ViewModifier {
    let isLive: Bool
    let press: () -> Void

    func body(content: Content) -> some View {
        let one = content
            .contentShape(Rectangle())
            .onTapGesture { if isLive { press() } }
            .accessibilityElement(children: .combine)
        if isLive {
            one.accessibilityAddTraits(.isButton).accessibilityAction { press() }
        } else {
            one
        }
    }
}
