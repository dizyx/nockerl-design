// NockerlFocusSupport: asking for keyboard focus on both platforms, and knowing when that focus
// came from the keyboard (matching `:focus-visible` on the web) rather than a click or a new window.
//
// macOS has had `focusable(_:)` since 12. iOS only gained it in 17, and before that a view has
// no keyboard focus to take. A component that wants focus asks for it here, and on an older
// iPhone or iPad it gets its view back unchanged. Touch works either way.

import SwiftUI
#if os(macOS)
import AppKit
#endif

extension View {
    /// `focusable(_:)` where the platform has it, and the view unchanged where it does not.
    @ViewBuilder
    func nockerlFocusable(_ isFocusable: Bool = true) -> some View {
        #if os(iOS)
        if #available(iOS 17.0, *) {
            focusable(isFocusable)
        } else {
            self
        }
        #else
        focusable(isFocusable)
        #endif
    }

    /// Suppresses the system's default focus ring on macOS 14+ / iOS 17+ where custom focus chrome
    /// is drawn instead.
    @ViewBuilder
    func nockerlFocusEffectDisabled() -> some View {
        if #available(macOS 14.0, iOS 17.0, *) {
            focusEffectDisabled()
        } else {
            self
        }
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

#if os(macOS)
/// Whether a macOS event is keyboard navigation that reveals a focus ring (Tab, Shift-Tab, arrows,
/// Home, End, Space, or other unmodified keys). Returns `false` for `nil`, pointer events, and
/// Command/Control/Option shortcuts (such as opening a settings window).
func nockerlIsKeyboardFocusEvent(_ event: NSEvent?) -> Bool {
    guard let event else { return false }
    switch event.type {
    case .keyDown, .keyUp:
        return event.modifierFlags.intersection([.command, .control, .option]).isEmpty
    default:
        return false
    }
}

/// Whether a macOS event is a pointer button event that hides a keyboard focus ring.
func nockerlIsPointerFocusEvent(_ event: NSEvent?) -> Bool {
    guard let event else { return false }
    switch event.type {
    case .leftMouseDown, .rightMouseDown, .otherMouseDown, .leftMouseUp, .rightMouseUp, .otherMouseUp:
        return true
    default:
        return false
    }
}

/// App-local input modality tracker backing `NockerlKeyboardFocus`. SwiftUI often delivers
/// `@FocusState` updates on the next run-loop turn after `NSApp.currentEvent` has already unwound
/// to `nil`, so one local monitor records whether a keyboard focus event just occurred and
/// dismisses active rings immediately on any mouse click.
@MainActor
final class NockerlFocusModality {
    static let shared = NockerlFocusModality()

    private static let recentKeyboardWindow: TimeInterval = 0.35

    private var monitor: Any?
    private var lastKeyboardNavTime: TimeInterval = -.infinity
    private var pointerActive = false
    private var listeners: [UUID: () -> Void] = [:]

    var nowProvider: () -> TimeInterval = { ProcessInfo.processInfo.systemUptime }

    private init() {}

    func ensureInstalled() {
        guard monitor == nil else { return }
        let mask: NSEvent.EventTypeMask = [.keyDown, .leftMouseDown, .rightMouseDown, .otherMouseDown]
        monitor = NSEvent.addLocalMonitorForEvents(matching: mask) { [weak self] event in
            MainActor.assumeIsolated {
                self?.record(event)
            }
            return event
        }
    }

    func record(_ event: NSEvent) {
        if nockerlIsPointerFocusEvent(event) {
            pointerActive = true
            lastKeyboardNavTime = -.infinity
            notifyPointer()
        } else if nockerlIsKeyboardFocusEvent(event) {
            pointerActive = false
            lastKeyboardNavTime = nowProvider()
        }
    }

    func shouldShowRingOnFocus(currentEvent: NSEvent? = nil) -> Bool {
        let event = currentEvent ?? NSApp?.currentEvent
        if nockerlIsPointerFocusEvent(event) { return false }
        if nockerlIsKeyboardFocusEvent(event) { return true }
        guard !pointerActive else { return false }
        return nowProvider() - lastKeyboardNavTime <= Self.recentKeyboardWindow
    }

    func addPointerListener(_ onPointer: @escaping () -> Void) -> UUID {
        ensureInstalled()
        let id = UUID()
        listeners[id] = onPointer
        return id
    }

    func removePointerListener(_ id: UUID) {
        listeners.removeValue(forKey: id)
    }

    func notePointer() {
        pointerActive = true
        lastKeyboardNavTime = -.infinity
        notifyPointer()
    }

    func noteKeyboard() {
        pointerActive = false
        lastKeyboardNavTime = nowProvider()
    }

    func resetForTests() {
        pointerActive = false
        lastKeyboardNavTime = -.infinity
    }

    private func notifyPointer() {
        for callback in listeners.values {
            callback()
        }
    }
}
#endif

/// Tracks whether keyboard focus should paint a focus ring on a control (like `:focus-visible` on
/// the web): visible when focus arrives from the keyboard or a navigation key is pressed while
/// focused, and hidden on initial window open, focus loss, or any pointer click.
@MainActor
final class NockerlKeyboardFocus: ObservableObject {
    @Published private(set) var isVisible = false

    #if os(macOS)
    private var isFocused = false
    private var pointerListenerId: UUID?
    #endif

    init() {
        #if os(macOS)
        pointerListenerId = NockerlFocusModality.shared.addPointerListener { [weak self] in
            self?.hideOnPointer()
        }
        #endif
    }

    deinit {
        #if os(macOS)
        if let id = pointerListenerId {
            Task { @MainActor in
                NockerlFocusModality.shared.removePointerListener(id)
            }
        }
        #endif
    }

    /// Synchronizes visibility with the control's focus state.
    func update(isFocused: Bool) {
        #if os(macOS)
        let wasFocused = self.isFocused
        self.isFocused = isFocused
        if !isFocused {
            if isVisible { isVisible = false }
        } else if !wasFocused {
            let show = NockerlFocusModality.shared.shouldShowRingOnFocus()
            if isVisible != show { isVisible = show }
        }
        #else
        if isVisible != isFocused { isVisible = isFocused }
        #endif
    }

    /// Called when the user navigates inside the focused control with a keyboard key.
    func noteKeyboard() {
        #if os(macOS)
        NockerlFocusModality.shared.noteKeyboard()
        if !isVisible { isVisible = true }
        #endif
    }

    /// Called when the user clicks or taps the control with a pointer.
    func notePointer() {
        #if os(macOS)
        NockerlFocusModality.shared.notePointer()
        hideOnPointer()
        #endif
    }

    #if os(macOS)
    private func hideOnPointer() {
        if isVisible { isVisible = false }
    }
    #endif
}
