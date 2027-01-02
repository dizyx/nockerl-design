// NockerlChosenInGroup: the keyboard and VoiceOver in a group in which one thing is chosen, like a row of tabs.
//
// What is chosen has the keyboard: Tab gets to it and out of the group again, and an arrow chooses the next one. But the keyboard must not
// go from one view to the next for that. macOS 15 gives it to the first thing in the window as soon as the old one can no longer have it,
// and on every version Tab begins at the top of the window again afterwards. So one view has it all the time. Nobody sees that view. It
// lies over the chosen one, moves along with the choice, and says its name.

import SwiftUI

/// Lies over what is chosen in a group, and has the keyboard for it. The chosen one itself is hidden from VoiceOver, because this says its
/// name.
struct NockerlChosenInGroup: View {
    let name: String
    /// Without a choice, the first one of the group has the keyboard, and it is not selected.
    let isSelected: Bool
    /// Its place in the group, so that VoiceOver finds it between its neighbors.
    let index: Int
    let focused: FocusState<Bool>.Binding
    let press: () -> Void

    var body: some View {
        Color.clear
            .allowsHitTesting(false)
            .nockerlFocusable()
            .nockerlFocusEffectDisabled()
            .focused(focused)
            .accessibilityElement()
            .accessibilityLabel(name)
            .accessibilityAddTraits(isSelected ? [.isButton, .isSelected] : .isButton)
            .accessibilityAction { press() }
            .nockerlPlaceInGroup(index)
            .onChange(of: name) { now in
                // The keyboard has not moved, so VoiceOver would say nothing by itself.
                if #available(macOS 14.0, iOS 17.0, *), focused.wrappedValue { AccessibilityNotification.Announcement(now).post() }
            }
    }
}

extension View {
    /// VoiceOver goes through a group in this order, and not in the one in which the views lie above each other.
    func nockerlPlaceInGroup(_ index: Int) -> some View { accessibilitySortPriority(-Double(index)) }
}
