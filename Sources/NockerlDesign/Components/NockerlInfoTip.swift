// NockerlInfoTip: a themed informational popover behind a small ⓘ trigger (
// gate 2), the settings-surface companion (it rides ``NockerlFormSection``'s
// headerAccessory slot). Voice's InfoTip is the INPUT; this is the fresh-spec'd
// system piece:
//
//   - Trigger: a flat ⓘ glyph button. It is INTERACTIVE, so it wears the plain
//     interactive treatment (the icon-interactivity canon: inset styling is
//     reserved for informational, non-interactive marks and never a trigger).
//   - Focus: operable, so it stays in the keyboard ring, but never a window's
//     INITIAL focus. A tip is supplementary, so the first focus stop belongs to
//     the primary action. See ``NotTheInitialFocus``.
//   - Panel: the `cardSurface2` popover plane, clamped at the `size.container.md`
//     token (Voice's raw 250px, tokenized). Presented via the PLATFORM popover
//     (honor-the-platform: the system anchoring/chrome stays native; the content
//     plane is ours).

import SwiftUI

/// A themed info popover behind a flat ⓘ trigger. Tap toggles; the platform
/// popover handles anchoring + dismissal.
public struct NockerlInfoTip: View {
    private let title: String?
    private let text: String
    private let accessibilityName: String

    @State private var open = false
    @Environment(\.colorScheme) private var colorScheme

    /// Create an info tip.
    /// - Parameters:
    ///   - title: optional short heading above the body.
    ///   - text: the informational body.
    ///   - accessibilityName: the trigger's a11y name (default "More information").
    public init(
        title: String? = nil,
        text: String,
        accessibilityName: String = "More information"
    ) {
        self.title = title
        self.text = text
        self.accessibilityName = accessibilityName
    }

    public var body: some View {
        let palette = NockerlPalette.resolve(colorScheme)

        Button {
            open.toggle()
        } label: {
            Image(systemName: "info.circle")
                .font(.system(size: NockerlFontSize.size12, weight: .medium))
                .foregroundColor(palette.onCardMuted)
        }
        .buttonStyle(.plain)
        .modifier(NotTheInitialFocus())
        .accessibilityLabel(accessibilityName)
        .popover(isPresented: $open) {
            NockerlInfoTipPanel(title: title, text: text)
        }
    }
}

/// Keeps a control out of a window's INITIAL focus without changing anything
/// else about how it takes focus.
///
/// macOS hands a new window's first responder to the first focusable control in
/// it. An info tip is supplementary: the first focus stop should be the primary
/// action, not the explainer beside a label. But the tip IS operable (activating
/// it is what opens the popover holding the text), so it has to stay in the key
/// view loop: removing it would delete the only keyboard route to that content
/// and turn a cosmetic defect into an accessibility regression.
///
/// So the control sits out the one moment that matters, and then the modifier
/// REMOVES ITSELF. For the first render, while AppKit picks this window's
/// initial first responder, the trigger is `focusable(false)`. From the next
/// main-queue turn onward the branch below renders bare `content`, so what is
/// left is an ordinary `.buttonStyle(.plain)` Button carrying no focus modifier
/// at all.
///
/// Self-removal is the whole point, and it is why this is not `focusable(true)`.
/// A view built against the macOS 14 SDK or later that asks for
/// `focusable(true)` is focusable ALWAYS, whereas a button is conventionally
/// focusable only while Full Keyboard Access is on, and is never focused by a
/// mouse click. Pinning the trigger to `true` would have made it MORE focusable
/// than the button it is: a Tab stop for everyone, and ringed on click. Handing
/// the behaviour back instead means the trigger can only ever do what any other
/// plain button does, on every OS version and in both keyboard access settings,
/// with no availability check to get wrong.
///
/// macOS only, deliberately. `focusable(_:)` carries different meaning on tvOS,
/// where it drives the whole focus engine, and the reported defect is the macOS
/// window-open ring.
private struct NotTheInitialFocus: ViewModifier {
    @State private var windowHasChosenItsFirstResponder = false

    func body(content: Content) -> some View {
        #if os(macOS)
        if windowHasChosenItsFirstResponder {
            // No modifier left: the plain button's own behaviour, untouched.
            content
        } else {
            content
                .focusable(false)
                .onAppear {
                    // Next main-queue turn: after AppKit has assigned this
                    // window's initial first responder, and long before anyone
                    // can reach the Tab key.
                    DispatchQueue.main.async { windowHasChosenItsFirstResponder = true }
                }
        }
        #else
        content
        #endif
    }
}

/// The info tip's panel, public so custom hosts (and static previews) can
/// compose the exact same themed content the popover presents.
public struct NockerlInfoTipPanel: View {
    private let title: String?
    private let text: String

    @Environment(\.colorScheme) private var colorScheme

    /// Create the panel.
    /// - Parameters:
    ///   - title: optional short heading above the body.
    ///   - text: the informational body.
    public init(title: String? = nil, text: String) {
        self.title = title
        self.text = text
    }

    public var body: some View {
        let palette = NockerlPalette.resolve(colorScheme)

        VStack(alignment: .leading, spacing: NockerlSpace.space1) {
            if let title {
                Text(title)
                    .font(.nockerl(size: NockerlFontSize.size12, weight: .nockerlLabel))
                    .foregroundColor(palette.onCard)
            }
            Text(text)
                .font(.nockerl(size: NockerlFontSize.size12, weight: .light))
                .foregroundColor(palette.onCardMuted)
        }
        .padding(NockerlSpace.space3)
        .frame(width: NockerlSize.containerMd, alignment: .leading)
        .background(palette.cardSurface2)
    }
}
