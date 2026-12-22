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

/// Keeps a control out of a window's INITIAL focus without making it
/// unfocusable.
///
/// macOS hands a new window's first responder to the first focusable control in
/// it. An info tip is supplementary: the first focus stop should be the primary
/// action, not the explainer beside a label. But the tip IS operable (activating
/// it is what opens the popover holding the text), so it has to stay in the key
/// view loop: removing it would delete the only keyboard route to that content
/// and turn a cosmetic defect into an accessibility regression.
///
/// So the control sits out the one moment that matters and joins immediately
/// after: not focusable for the first render, when AppKit picks the initial
/// first responder, then focusable from the next main-queue turn onward, long
/// before anyone can press Tab. Focus therefore starts on the primary action, or
/// nowhere at all when the primary action is disabled, instead of falling back
/// to the tip and drawing a ring around it.
///
/// macOS only, deliberately. `focusable(_:)` carries different meaning on tvOS,
/// where it drives the whole focus engine, and the reported defect is the macOS
/// window-open ring.
private struct NotTheInitialFocus: ViewModifier {
    @State private var joinsKeyViewLoop = false

    func body(content: Content) -> some View {
        #if os(macOS)
        content
            .focusable(joinsKeyViewLoop)
            .onAppear {
                // Next main-queue turn: after AppKit has assigned this window's
                // initial first responder, before any human can reach the Tab key.
                DispatchQueue.main.async { joinsKeyViewLoop = true }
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
                    .font(.nockerl(size: NockerlFontSize.size12, weight: .medium))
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
