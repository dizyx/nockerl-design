#if os(macOS)
import AppKit
import SwiftUI
import XCTest

@testable import NockerlDesign

// Behaviour tests for the info tip's focus policy, in a REAL NSWindow.
//
// The sibling file pins the call-site API and would pass with the fix deleted.
// This one would not: it hosts the component in a window, lets AppKit choose a
// first responder, and reads the choice back. No renderer and no key window are
// needed to ask who the first responder is.
//
// WHY EVERY TAB ASSERTION IS RELATIVE TO A PLAIN BUTTON.
// Whether ordinary buttons take focus at all depends on the host. With Full
// Keyboard Access on, buttons are Tab stops. With it off, which is the macOS
// default and how a CI runner comes, they are not, and neither focus nor Tab
// moves anything. `NSApplication.isFullKeyboardAccessEnabled` is read from
// session state rather than NSUserDefaults, so it cannot be overridden for one
// process and these tests cannot pick which world they run in.
//
// So they calibrate: a plain `Button` goes in the same window, and the tip is
// required to match it. That is the property that actually matters, in both
// worlds at once. When buttons are focusable the tip must be reachable; when
// they are not, the tip must be unreachable too. Either way it must never take
// MORE Tab stops than the button it is, which is exactly what regressed when an
// earlier version of this fix asked for `focusable(true)`: a view built against
// the macOS 14 SDK or later that does so is focusable always, and the tip then
// held two consecutive stops per lap against a plain button's one.

/// Where SwiftUI's focus lands, readable from a test.
final class FocusBox: ObservableObject {
    @Published var focus: InfoTipFocusWindowTests.Field?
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
        /// A lone plain Button, used to calibrate what this host does at all.
        case plainButtonOnly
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

                if shape != .plainButtonOnly {
                    HStack(spacing: 6) {
                        Text("Mic access")
                        NockerlInfoTip(title: "Why", text: "Needs the microphone.")
                            .focused($focus, equals: .tip)
                    }
                }

                if shape == .parity || shape == .plainButtonOnly {
                    Button("Reference") {}
                        .buttonStyle(.plain)
                        .focused($focus, equals: .reference)
                }

                switch shape {
                case .tipFirstPrimaryEnabled:
                    Button("Continue") {}.focused($focus, equals: .primary)
                case .tipFirstPrimaryDisabled:
                    Button("Continue") {}.disabled(true).focused($focus, equals: .primary)
                case .tipOnly, .primaryFirst, .parity, .plainButtonOnly:
                    EmptyView()
                }
            }
            .padding(20)
            .frame(width: 320, height: 200, alignment: .topLeading)
            .onChange(of: focus) { _, now in box.focus = now }
        }
    }

    private var windows: [NSWindow] = []
    private var box = FocusBox()

    override func setUp() {
        super.setUp()
        _ = NSApplication.shared   // instantiate, do not run
        box = FocusBox()
    }

    override func tearDown() {
        for w in windows { w.orderOut(nil) }
        windows = []
        super.tearDown()
    }

    /// Build the window and let SwiftUI commit. `deferKey` reproduces a window
    /// whose content appears well before it becomes key, which is how a SwiftUI
    /// `Window` scene opened with `openWindow` behaves. A fix that rejoined the
    /// key view loop too early would be caught there and not by the simple case.
    @discardableResult
    private func makeWindow(_ shape: Shape, deferKey: Bool = false) -> NSWindow {
        let hosting = NSHostingView(rootView: Harness(shape: shape, box: box))
        hosting.frame = NSRect(x: 0, y: 0, width: 320, height: 200)

        let w = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 320, height: 200),
            styleMask: [.titled, .closable, .resizable],
            backing: .buffered,
            defer: false
        )
        w.contentView = hosting
        windows.append(w)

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

    private func pressTab(_ w: NSWindow) {
        w.selectNextKeyView(nil)
        settle(0.25)
    }

    private func nothingIsFocused(_ w: NSWindow) -> Bool {
        let fr = w.firstResponder
        return fr == nil || fr === w
    }

    /// Does this host give an ordinary plain Button the initial focus? Measured,
    /// not assumed, because the answer differs between a desktop session with
    /// Full Keyboard Access on and a CI runner with it off.
    private func hostFocusesPlainButtons() -> Bool {
        let probeBox = FocusBox()
        let saved = box
        box = probeBox
        defer { box = saved }
        makeWindow(.plainButtonOnly)
        let result = probeBox.focus == .reference
        return result
    }

    // ───────────────────────────────────────────── the invariants, always

    func testTipDoesNotTakeInitialFocusWhenItIsFirst() {
        let focusesButtons = hostFocusesPlainButtons()
        box = FocusBox()
        makeWindow(.tipFirstPrimaryEnabled)

        XCTAssertNotEqual(box.focus, .tip, "the info tip took the window's initial focus")
        if focusesButtons {
            XCTAssertEqual(box.focus, .primary, "initial focus belongs to the primary action")
        } else {
            XCTAssertNil(box.focus, "this host focuses no buttons, so nothing should be focused")
        }
    }

    /// The case a consumer cannot fix with .defaultFocus: a disabled control
    /// cannot take focus, so the tip was the fallback. Nothing may be focused.
    func testNothingTakesFocusWhenThePrimaryActionIsDisabled() {
        let w = makeWindow(.tipFirstPrimaryDisabled)
        XCTAssertNotEqual(box.focus, .tip, "the info tip took focus as the fallback")
        XCTAssertNil(box.focus)
        XCTAssertTrue(nothingIsFocused(w), "no first responder means no ring can be drawn")
    }

    func testNothingTakesFocusWhenTheTipIsTheOnlyControl() {
        let w = makeWindow(.tipOnly)
        XCTAssertNotEqual(box.focus, .tip)
        XCTAssertTrue(nothingIsFocused(w))
    }

    /// The window whose content appears before it becomes key.
    func testTipDoesNotTakeInitialFocusWhenTheWindowBecomesKeyLate() {
        let focusesButtons = hostFocusesPlainButtons()
        box = FocusBox()
        makeWindow(.tipFirstPrimaryEnabled, deferKey: true)

        XCTAssertNotEqual(box.focus, .tip, "the tip rejoined before the window chose a responder")
        if focusesButtons {
            XCTAssertEqual(box.focus, .primary)
        }
    }

    func testNothingTakesFocusWhenKeyIsLateAndThePrimaryIsDisabled() {
        let w = makeWindow(.tipFirstPrimaryDisabled, deferKey: true)
        XCTAssertNotEqual(box.focus, .tip)
        XCTAssertTrue(nothingIsFocused(w))
    }

    /// Already correct before the fix, and must stay that way.
    func testPrimaryFirstIsUnchanged() {
        let focusesButtons = hostFocusesPlainButtons()
        box = FocusBox()
        makeWindow(.primaryFirst)

        XCTAssertNotEqual(box.focus, .tip)
        if focusesButtons {
            XCTAssertEqual(box.focus, .primary)
        }
    }

    // ──────────────────────────────────── parity with an ordinary button

    /// The whole Tab story in one assertion, correct whether or not this host
    /// puts buttons in the tab ring:
    ///
    ///   - buttons focusable: the tip must be reachable, so the keyboard route
    ///     to the popover survives
    ///   - buttons not focusable: the tip must be unreachable too, exactly as on
    ///     main, rather than becoming a Tab stop for everybody
    ///
    /// and in both cases it must take no MORE stops than the reference button.
    func testTipTakesExactlyAsManyTabStopsAsAPlainButton() {
        let w = makeWindow(.parity)
        var stops: [Field?] = []
        for _ in 0..<6 {
            pressTab(w)
            stops.append(box.focus)
        }
        let tipStops = stops.filter { $0 == .tip }.count
        let referenceStops = stops.filter { $0 == .reference }.count

        XCTAssertEqual(
            tipStops, referenceStops,
            "the tip takes \(tipStops) Tab stops against a plain button's \(referenceStops): "
            + "it is not as focusable as the button it is"
        )

        if referenceStops == 0 {
            // Full Keyboard Access is off in this host: nothing is a Tab stop,
            // and the tip must not be an exception.
            XCTAssertEqual(tipStops, 0, "the tip is a Tab stop where plain buttons are not")
        }
    }

    /// When this host does focus buttons, Tab must actually land on the tip, so
    /// the keyboard route to the popover content is really there.
    func testTabReachesTheTipWhereButtonsAreFocusableAtAll() throws {
        try XCTSkipUnless(
            hostFocusesPlainButtons(),
            "this host puts no button in the tab ring, so there is no Tab order to walk"
        )
        box = FocusBox()
        let w = makeWindow(.tipOnly)
        var reached = false
        for _ in 0..<6 {
            pressTab(w)
            if box.focus == .tip { reached = true; break }
        }
        XCTAssertTrue(reached, "Tab can no longer reach the info tip")
    }

    /// Records what this host actually does, so a green run says which of the
    /// two worlds it proved rather than leaving it to be inferred.
    func testRecordTheHostFocusEnvironment() {
        let focusesButtons = hostFocusesPlainButtons()
        print(
            "[focus-env] fullKeyboardAccess=\(NSApp.isFullKeyboardAccessEnabled) "
            + "plainButtonTakesInitialFocus=\(focusesButtons)"
        )
        XCTAssertTrue(true)
    }
}
#endif
