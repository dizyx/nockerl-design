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
