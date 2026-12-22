// NockerlFocusSupport: keyboard focus on the platforms this package supports, in one place.
//
// `focusable()` has existed since macOS 12, tvOS 15 and watchOS 8, and iOS only gained it in 17.
// A component that takes keyboard focus asks for it here, and on an iPhone or iPad that is too
// old it gets its view back unchanged. Touch works either way.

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
