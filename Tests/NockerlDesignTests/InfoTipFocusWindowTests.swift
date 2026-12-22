#if os(macOS)
import AppKit
import SwiftUI
import XCTest

@testable import NockerlDesign

// Behaviour tests for the info tip's focus policy, in a REAL NSWindow.
//
// The sibling file pins the call-site API and would pass with the fix deleted.
// This one would not: it hosts the component in a window, lets AppKit choose a
// first responder, and reads the choice back.
//
// On KEYBOARD NAVIGATION ON versus OFF. `NSApplication.isFullKeyboardAccessEnabled`
// is read from session state, not from NSUserDefaults, so it cannot be overridden
// for one process (passing `-AppleKeyboardUIMode 0` in the argument domain moves
// the default but leaves the AppKit flag alone, which was measured rather than
// assumed). Rather than write a machine-wide setting, these tests assert PARITY
// against an ordinary plain-styled Button placed in the same window: whatever
// this machine's setting is, the tip must take exactly as many Tab stops as a
// normal button, no more. That is the property at risk, and it holds in both
// settings by construction once it holds in one.

/// Where SwiftUI's focus lands, readable from a test.
final class FocusBox: ObservableObject {
    @Published var focus: InfoTipFocusWindowTests.Field?
    var tabStops: [String] = []
}

@MainActor
final class InfoTipFocusWindowTests: XCTestCase {

    enum Field: Hashable { case tip, primary, reference }

    enum Shape {
        /// The reported shape: the tip is the first control in the window.
        case tipFirstPrimaryEnabled
        /// The reported FALLBACK: the primary action is disabled, so it cannot
        /// take focus and the tip was what focus fell back to.
        case tipFirstPrimaryDisabled
        /// Nothing else in the window can take focus at all.
        case tipOnly
        /// Already correct before the fix: a focusable control ahead of the tip.
        case primaryFirst
        /// The tip beside a plain Button, for Tab-stop parity.
        case parity
    }

    // ───────────────────────────────────────────────────────────── harness

    struct Harness: View {
        let shape: Shape
        @ObservedObject var box: FocusBox
        @FocusState private var focus: Field?

        var body: some View {
            VStack(alignment: .leading, spacing: 14) {
                if shape == .primaryFirst {
                    Button("Continue") {}.focused($focus, equals: .primary)
                }

                HStack(spacing: 6) {
                    Text("Mic access")
                    NockerlInfoTip(title: "Why", text: "Needs the microphone.")
                        .focused($focus, equals: .tip)
                }

                if shape == .parity {
                    Button("Reference") {}
                        .buttonStyle(.plain)
                        .focused($focus, equals: .reference)
                }

                switch shape {
                case .tipFirstPrimaryEnabled:
                    Button("Continue") {}.focused($focus, equals: .primary)
                case .tipFirstPrimaryDisabled:
                    Button("Continue") {}.disabled(true).focused($focus, equals: .primary)
                case .tipOnly, .primaryFirst, .parity:
                    EmptyView()
                }
            }
            .padding(20)
            .frame(width: 320, height: 200, alignment: .topLeading)
            .onChange(of: focus) { box.focus = $0 }
        }
    }

    private var window: NSWindow?
    private var box = FocusBox()

    override func setUp() {
        super.setUp()
        // Instantiate the app object so the focus machinery exists. Not run().
        _ = NSApplication.shared
        box = FocusBox()
    }

    override func tearDown() {
        window?.orderOut(nil)
        window = nil
        super.tearDown()
    }

    /// Build the window and let SwiftUI commit. `deferKey` reproduces a window
    /// whose content appears well before it becomes key, which is how a SwiftUI
    /// `Window` scene opened with `openWindow` behaves: a fix that rejoined the
    /// key view loop too early would be caught here and not by the simple case.
    private func makeWindow(_ shape: Shape, deferKey: Bool = false) throws -> NSWindow {
        let hosting = NSHostingView(rootView: Harness(shape: shape, box: box))
        hosting.frame = NSRect(x: 0, y: 0, width: 320, height: 200)

        let w = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 320, height: 200),
            styleMask: [.titled, .closable, .resizable],
            backing: .buffered,
            defer: false
        )
        w.contentView = hosting
        window = w

        guard w.contentView != nil else {
            throw XCTSkip("no window server available in this test host")
        }

        if deferKey {
            w.orderBack(nil)
            settle(0.5)                 // content appears first
            w.makeKeyAndOrderFront(nil) // key only now
        } else {
            w.makeKeyAndOrderFront(nil)
        }
        settle(0.5)
        return w
    }

    /// Pump the main run loop so SwiftUI can commit and @FocusState can publish.
    private func settle(_ seconds: TimeInterval = 0.4) {
        let deadline = Date().addingTimeInterval(seconds)
        while Date() < deadline {
            RunLoop.main.run(mode: .default, before: Date().addingTimeInterval(0.01))
        }
    }

    /// One Tab press. AppKit's key view loop is what the Tab key drives.
    private func pressTab(_ w: NSWindow) {
        w.selectNextKeyView(nil)
        settle(0.25)
    }

    private func nothingIsFocused(_ w: NSWindow) -> Bool {
        let fr = w.firstResponder
        return fr == nil || fr === w
    }

    // ───────────────────────────────────────────────── the reported defect

    func testTipDoesNotTakeInitialFocusWhenItIsFirst() throws {
        let w = try makeWindow(.tipFirstPrimaryEnabled)
        XCTAssertNotEqual(box.focus, .tip, "the info tip took the window's initial focus")
        XCTAssertEqual(box.focus, .primary, "initial focus belongs to the primary action")
    }

    /// The case a consumer cannot fix with .defaultFocus: a disabled control
    /// cannot take focus, so the tip was the fallback. Nothing may be focused.
    func testNothingTakesFocusWhenThePrimaryActionIsDisabled() throws {
        let w = try makeWindow(.tipFirstPrimaryDisabled)
        XCTAssertNotEqual(box.focus, .tip, "the info tip took focus as the fallback")
        XCTAssertNil(box.focus)
        XCTAssertTrue(nothingIsFocused(w), "no first responder means no ring can be drawn")
    }

    func testNothingTakesFocusWhenTheTipIsTheOnlyControl() throws {
        let w = try makeWindow(.tipOnly)
        XCTAssertNotEqual(box.focus, .tip)
        XCTAssertTrue(nothingIsFocused(w))
    }

    /// The window whose content appears before it becomes key.
    func testTipDoesNotTakeInitialFocusWhenTheWindowBecomesKeyLate() throws {
        _ = try makeWindow(.tipFirstPrimaryEnabled, deferKey: true)
        XCTAssertNotEqual(box.focus, .tip, "the tip rejoined before the window chose a responder")
        XCTAssertEqual(box.focus, .primary)
    }

    func testNothingTakesFocusWhenKeyIsLateAndThePrimaryIsDisabled() throws {
        let w = try makeWindow(.tipFirstPrimaryDisabled, deferKey: true)
        XCTAssertNotEqual(box.focus, .tip)
        XCTAssertTrue(nothingIsFocused(w))
    }

    // ───────────────────────────────────────── what must NOT change

    /// Already correct before the fix, and must stay that way.
    func testPrimaryFirstIsUnchanged() throws {
        _ = try makeWindow(.primaryFirst)
        XCTAssertEqual(box.focus, .primary)
    }

    /// The tip is still operable from the keyboard: Tab reaches it.
    func testTabStillReachesTheTip() throws {
        let w = try makeWindow(.tipFirstPrimaryEnabled)
        var reached = false
        for _ in 0..<6 {
            pressTab(w)
            if box.focus == .tip { reached = true; break }
        }
        XCTAssertTrue(reached, "Tab can no longer reach the info tip")
    }

    /// Even when it is the only control, so the keyboard route to the popover
    /// survives in the window shape that has nothing else to focus.
    func testTabReachesTheTipWhenItIsTheOnlyControl() throws {
        let w = try makeWindow(.tipOnly)
        var reached = false
        for _ in 0..<6 {
            pressTab(w)
            if box.focus == .tip { reached = true; break }
        }
        XCTAssertTrue(reached)
    }

    /// PARITY: the tip must take exactly as many Tab stops as an ordinary plain
    /// Button in the same window. Asking for focusable(true) instead of handing
    /// the behaviour back gave the tip TWO consecutive stops per lap against the
    /// reference button's one, which is the over-focusable regression this pins.
    func testTipTakesNoMoreTabStopsThanAPlainButton() throws {
        let w = try makeWindow(.parity)
        var stops: [Field?] = []
        for _ in 0..<6 {
            pressTab(w)
            stops.append(box.focus)
        }
        let tipStops = stops.filter { $0 == .tip }.count
        let referenceStops = stops.filter { $0 == .reference }.count

        XCTAssertGreaterThan(referenceStops, 0, "the reference button was never reached, so there is nothing to compare")
        XCTAssertEqual(
            tipStops, referenceStops,
            "the tip takes \(tipStops) Tab stops against a plain button's \(referenceStops): it is more focusable than the button it is"
        )
    }
}
#endif
