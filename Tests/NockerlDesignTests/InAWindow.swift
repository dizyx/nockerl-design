#if os(macOS)
import AppKit
import SwiftUI
import XCTest

/// A part in a real window that nobody sees: it stands below the picture of the desktop. A test presses there like VoiceOver,
/// types, and asks who gets a click.
@MainActor
final class InAWindow {
    /// A window without a bar takes no keyboard by itself.
    final class Window: NSWindow {
        override var canBecomeKey: Bool { true }
        /// The app of the tests is never in front, and AppKit only leads on with Tab in a window that has the keyboard.
        override var isKeyWindow: Bool { true }
        /// The keys that nobody in the window has taken. They are the window's: Tab leads on, and Escape closes.
        fileprivate(set) var left: [String] = []
        fileprivate var leadsOn = false

        override func keyDown(with event: NSEvent) {
            left.append(event.charactersIgnoringModifiers ?? "")
            if leadsOn { super.keyDown(with: event) }
        }
    }

    /// Without this, AppKit takes a click as one that only brings the window in front.
    private final class Page<Content: View>: NSHostingView<Content> {
        override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    }

    let window: Window
    private let page: NSView

    init(width: CGFloat = 400, height: CGFloat = 300, @ViewBuilder _ content: () -> some View) {
        page = Page(rootView: content().frame(width: width, height: height))
        window = Window(
            contentRect: NSRect(x: 0, y: 0, width: width, height: height), styleMask: .borderless, backing: .buffered, defer: false
        )
        window.isReleasedWhenClosed = false
        window.contentView = page
        window.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopWindow)) - 1)
        window.collectionBehavior = [.stationary, .ignoresCycle]
        window.makeKeyAndOrderFront(nil)
        settle()
    }

    func close() { window.close() }

    func settle(_ seconds: TimeInterval = 0.15) {
        RunLoop.main.run(until: Date().addingTimeInterval(seconds))
    }

    // MARK: - VoiceOver

    /// One thing that VoiceOver finds. SwiftUI makes them of classes of its own, which only answer when somebody asks by name.
    struct Heard {
        fileprivate let node: NSObject

        private func ask(_ name: String) -> Any? { node.responds(to: Selector(name)) ? node.value(forKey: name) : nil }
        /// A plain text has its words as a value.
        var name: String? { ["accessibilityLabel", "accessibilityValue"].compactMap { ask($0) as? String }.first { !$0.isEmpty } }
        var isButton: Bool { ask("accessibilityRole") as? String == NSAccessibility.Role.button.rawValue }
        /// Where it is on the screen.
        var frame: NSRect { (ask("accessibilityFrame") as? NSValue)?.rectValue ?? .zero }
        var actions: [NSAccessibilityCustomAction] { ask("accessibilityCustomActions") as? [NSAccessibilityCustomAction] ?? [] }
        fileprivate var all: [Heard] { [self] + (ask("accessibilityChildren") as? [NSObject] ?? []).flatMap { Heard(node: $0).all } }
        /// The same, in the order in which VoiceOver goes from one to the next.
        fileprivate var inOrder: [Heard] {
            [self] + (ask("accessibilityChildrenInNavigationOrder") as? [NSObject] ?? []).flatMap { Heard(node: $0).inOrder }
        }

        /// What VoiceOver does with Control, Option and the space bar. It gives back whether anybody has taken the press.
        func press() -> Bool {
            typealias Press = @convention(c) (NSObject, Selector) -> Bool
            let name = NSSelectorFromString("accessibilityPerformPress")
            guard node.responds(to: name) else { return false }
            return unsafeBitCast(node.method(for: name), to: Press.self)(node, name)
        }
    }

    /// What has this name, in the window or in a popover that hangs on it.
    func heard(_ name: String, file: StaticString = #filePath, line: UInt = #line) throws -> Heard {
        // This is how VoiceOver announces itself. Before that, SwiftUI has nothing to tell.
        NSApplication.shared.perform(
            NSSelectorFromString("accessibilitySetValue:forAttribute:"), with: true, with: "AXEnhancedUserInterface"
        )
        let pages = ([window] + (window.childWindows ?? [])).compactMap(\.contentView)
        pages.forEach { _ = $0.accessibilityChildren() }
        settle()
        return try XCTUnwrap(
            pages.flatMap { Heard(node: $0).all }.first { $0.name == name }, "VoiceOver finds no \(name)", file: file, line: line
        )
    }

    /// The names of everything that VoiceOver finds, in the order in which it goes through the window.
    var names: [String] { Heard(node: page).inOrder.compactMap(\.name) }

    // MARK: - Keyboard and mouse

    func type(_ letters: String, code: UInt16, with modifiers: NSEvent.ModifierFlags = []) throws {
        for kind in [NSEvent.EventType.keyDown, .keyUp] {
            window.sendEvent(try XCTUnwrap(NSEvent.keyEvent(
                with: kind, location: .zero, modifierFlags: modifiers, timestamp: ProcessInfo.processInfo.systemUptime,
                windowNumber: window.windowNumber, context: nil, characters: letters, charactersIgnoringModifiers: letters,
                isARepeat: false, keyCode: code
            )))
        }
        settle()
    }

    /// Who has the keyboard, by the name that VoiceOver says.
    var atKeyboard: String? { (window.accessibilityFocusedUIElement as? NSObject).flatMap { Heard(node: $0).name } }

    /// Tab, or Shift and Tab, and the window leads on. macOS 27 only does that in an app that is in front, so there it is one step by hand.
    /// Before that, a step by hand can go wrong where the key does not.
    func tab(back: Bool = false) throws {
        if #available(macOS 27.0, *) {
            back ? window.selectPreviousKeyView(nil) : window.selectNextKeyView(nil)
            settle()
        } else {
            window.leadsOn = true
            defer { window.leadsOn = false }
            try type(back ? "\u{19}" : "\t", code: 48, with: back ? .shift : [])
        }
    }

    /// A click of the mouse in the middle of what has this name. It does not get into something that scrolls, and `press` does.
    func click(_ name: String) throws {
        let frame = try heard(name).frame
        let place = window.convertPoint(fromScreen: NSPoint(x: frame.midX, y: frame.midY))
        for kind in [NSEvent.EventType.leftMouseDown, .leftMouseUp] {
            window.sendEvent(try XCTUnwrap(NSEvent.mouseEvent(
                with: kind, location: place, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
                windowNumber: window.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: kind == .leftMouseDown ? 1 : 0
            )))
        }
        settle()
    }

    /// Where the cursor blinks. macOS has one of these for a whole window.
    var editor: NSTextView? { window.firstResponder as? NSTextView }

    /// Whether a click in the exact middle of this one is for it.
    func isHitInItsMiddle(_ one: NSView) -> Bool {
        let place = one.convert(NSPoint(x: one.bounds.midX, y: one.bounds.midY), to: page.superview)
        return page.hitTest(place)?.isDescendant(of: one) == true
    }

    var fields: [NSTextField] {
        func all(_ view: NSView) -> [NSTextField] { view.subviews.flatMap { [$0 as? NSTextField].compactMap { $0 } + all($0) } }
        return all(page)
    }

    // MARK: - Its picture

    func picture() throws -> NSBitmapImageRep {
        settle()
        let picture = try XCTUnwrap(page.bitmapImageRepForCachingDisplay(in: page.bounds))
        page.cacheDisplay(in: page.bounds, to: picture)
        return picture
    }
}
#endif
