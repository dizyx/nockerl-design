#if os(macOS)
import AppKit
import SwiftUI
import XCTest

@testable import NockerlDesign

@MainActor
final class GroundChoiceWindowTests: XCTestCase {
    override func setUp() {
        super.setUp()
        NockerlFocusModality.shared.resetForTests()
        GroundSurface.preferStillSurface = false
    }

    override func tearDown() {
        GroundSurface.preferStillSurface = false
        NockerlFocusModality.shared.resetForTests()
        super.tearDown()
    }

    private func axLabel(of element: Any?) -> String? {
        guard let obj = element as? NSObject else { return nil }
        let sel = NSSelectorFromString("accessibilityLabel")
        guard obj.responds(to: sel) else { return nil }
        return obj.value(forKey: "accessibilityLabel") as? String
    }

    private func enableVoiceOverTree(_ window: NSWindow) {
        NSApplication.shared.perform(
            NSSelectorFromString("accessibilitySetValue:forAttribute:"),
            with: true,
            with: "AXEnhancedUserInterface"
        )
        _ = window.contentView?.accessibilityChildren()
    }

    private func metalViews(in view: NSView?) -> [GroundMetalNSView] {
        guard let view else { return [] }
        var out: [GroundMetalNSView] = []
        if let mv = view as? GroundMetalNSView { out.append(mv) }
        for sub in view.subviews { out.append(contentsOf: metalViews(in: sub)) }
        return out
    }

    /// Calibrates whether this macOS host puts controls into the Tab key-view loop (mirrors
    /// `InfoTipFocusWindowTests`).
    private func hostWalksTabRing() -> Bool {
        let host = InAWindow(width: 240, height: 120) {
            VStack {
                Button("One") {}
                Button("Two") {}
            }
        }
        defer { host.close() }
        enableVoiceOverTree(host.window)
        host.settle(0.2)
        var labels: Set<String> = []
        for _ in 0..<4 {
            host.window.selectNextKeyView(nil)
            host.settle(0.1)
            if let l = axLabel(of: host.window.accessibilityFocusedUIElement) {
                labels.insert(l)
            }
        }
        return labels.contains("One") && labels.contains("Two")
    }

    // MARK: - Open strip floor below 637, unchanged 2.7 share from 640 on

    func testOpenStripFloorBelow637AndExact2Point7From640On() {
        for width in [560.0, 568.0, 600.0] as [CGFloat] {
            let frames = NockerlGroundChoice.stripFrames(containerWidth: width, selectedIndex: 1)
            XCTAssertEqual(frames.count, 8)
            XCTAssertEqual(frames[1].width, 230.0, accuracy: 0.02, "open strip at \(width) must be 230 pt")
            XCTAssertEqual(frames[7].maxX, width, accuracy: 0.02, "strips must span exact container width \(width)")
        }

        // At 560, closed strips share the remainder (~74.14 pt instead of 77.2 pt).
        let frames560 = NockerlGroundChoice.stripFrames(containerWidth: 560, selectedIndex: 1)
        XCTAssertEqual(frames560[0].width, 74.14, accuracy: 0.05)

        // From 640 on, flex weight is exact 2.7 so nothing shifts by even one pixel.
        for width in [640.0, 760.0] as [CGFloat] {
            XCTAssertEqual(NockerlGroundChoice.rowOpenGrow(for: width), 2.7, accuracy: 0.0001)
            let frames = NockerlGroundChoice.stripFrames(containerWidth: width, selectedIndex: 1)
            let totalSpan = width + 7.0 * (NockerlGroundChoice.cutRow - NockerlGroundChoice.stripGap)
            XCTAssertEqual(frames[1].width, totalSpan * 2.7 / 9.7, accuracy: 0.02)
            XCTAssertEqual(frames[0].width, totalSpan / 9.7, accuracy: 0.02)
            XCTAssertEqual(frames[7].maxX, width, accuracy: 0.02)
        }
    }

    // MARK: - Focus ring moves neither ground nor name

    private final class ChoiceState: ObservableObject {
        @Published var ground: NockerlGround = .paper
    }

    private struct StaticChoiceStage: View {
        @ObservedObject var state: ChoiceState
        let width: CGFloat
        var reduceMotion = true

        var body: some View {
            NockerlGroundChoice(selection: $state.ground)
                .frame(width: width)
                .padding(16)
                .background(NockerlDarkColors.canvas)
                .environment(\.colorScheme, .dark)
                .environment(\._accessibilityReduceMotion, reduceMotion)
        }
    }

    func testFocusRingMovesNeitherGroundNorName() throws {
        guard #available(macOS 14.0, *) else { throw XCTSkip("onKeyPress needs macOS 14") }
        GroundSurface.preferStillSurface = true
        let state = ChoiceState()
        let host = InAWindow(width: 600, height: 252) {
            StaticChoiceStage(state: state, width: 568, reduceMotion: true)
        }
        defer { host.close() }
        host.settle(0.25)

        let before = try host.picture()

        // Press Space while focused to reveal the keyboard focus ring without changing selection.
        if host.window.firstResponder === host.window {
            host.window.selectNextKeyView(nil)
            host.settle(0.15)
        }
        try host.type(" ", code: 49)
        host.settle(0.2)

        let after = try host.picture()
        XCTAssertEqual(before.pixelsWide, after.pixelsWide)
        XCTAssertEqual(before.pixelsHigh, after.pixelsHigh)

        let w = before.pixelsWide
        let h = before.pixelsHigh
        let scale = w / 600
        var wholeDiff = 0
        var interiorDiff = 0

        // Strip 1 ("Folded paper") spans x = 16 + 75.3 - 27 = 64.3 to 294.3, y = 16 to 236.
        // Interior box safely past the 6 pt ring and slanted cuts: x in 115..245, y in 40..210.
        let ix0 = 115 * scale
        let ix1 = 245 * scale
        let iy0 = 40 * scale
        let iy1 = 210 * scale

        for y in 0..<h {
            for x in 0..<w {
                let c1 = before.colorAt(x: x, y: y)?.usingColorSpace(.sRGB)
                let c2 = after.colorAt(x: x, y: y)?.usingColorSpace(.sRGB)
                let changed = abs((c1?.redComponent ?? 0) - (c2?.redComponent ?? 0)) > 0.01
                    || abs((c1?.greenComponent ?? 0) - (c2?.greenComponent ?? 0)) > 0.01
                    || abs((c1?.blueComponent ?? 0) - (c2?.blueComponent ?? 0)) > 0.01
                if changed {
                    wholeDiff += 1
                    if x >= ix0 && x <= ix1 && y >= iy0 && y <= iy1 {
                        interiorDiff += 1
                    }
                }
            }
        }

        XCTAssertGreaterThan(wholeDiff, 1000, "keyboard focus must draw a visible focus ring")
        XCTAssertEqual(interiorDiff, 0, "the focus ring must not move the ground or the name inside the strip")
    }

    // MARK: - Fixed Metal size across opening, no bare cyan interior

    func testMetalViewsKeepFixedOpenSizeDuringOpening() throws {
        guard GroundMetalEngine.shared != nil else { throw XCTSkip("No Metal device available") }
        let state = ChoiceState()
        state.ground = .plates
        let host = InAWindow(width: 792, height: 252) {
            StaticChoiceStage(state: state, width: 760, reduceMotion: false)
        }
        defer { host.close() }
        host.settle(0.25)

        let views = metalViews(in: host.window.contentView)
        XCTAssertEqual(views.count, 8)
        let expectedWidth = ceil(NockerlGroundChoice.openStripWidth(for: 760))
        for mv in views {
            XCTAssertEqual(mv.bounds.width, expectedWidth, accuracy: 1.0)
            XCTAssertEqual(mv.bounds.height, NockerlGroundChoice.rowHigh, accuracy: 1.0)
        }

        state.ground = .paper
        for _ in 0..<20 {
            host.settle(0.016)
            for mv in views {
                XCTAssertEqual(mv.bounds.width, expectedWidth, accuracy: 1.0, "Metal view must not resize while strip opens")
                XCTAssertEqual(mv.bounds.height, NockerlGroundChoice.rowHigh, accuracy: 1.0)
            }
        }
    }

    func testOpeningStripNeverShowsSolidCyanInterior() throws {
        // With the live Metal layer (which is not drawn by `cacheDisplay`), the bitmap shows the
        // backing fill behind Metal plus the ring drawn over it: if a solid cyan fill sits behind
        // the picture, the whole interior turns cyan; with the gray base + hollow ring, zero
        // interior pixels are cyan.
        GroundSurface.preferStillSurface = false
        let state = ChoiceState()
        state.ground = .paper
        let host = InAWindow(width: 600, height: 252) {
            StaticChoiceStage(state: state, width: 568, reduceMotion: true)
        }
        defer { host.close() }
        host.settle(0.25)

        let pic = try host.picture()
        let scale = pic.pixelsWide / 600
        var brightCyanInterior = 0
        for y in (28 * scale)..<(140 * scale) {
            for x in (110 * scale)..<(240 * scale) {
                if let c = pic.colorAt(x: x, y: y)?.usingColorSpace(.sRGB),
                   c.redComponent < 0.2 && c.greenComponent > 0.6 && c.blueComponent > 0.7 {
                    brightCyanInterior += 1
                }
            }
        }
        XCTAssertEqual(
            brightCyanInterior, 0,
            "strip interior behind Metal must be the gray base tone, never a solid cyan fill"
        )
    }

    // MARK: - Ring appears only for keyboard focus, never on window open or after a click

    func testFocusEventClassification() throws {
        XCTAssertFalse(nockerlIsKeyboardFocusEvent(nil))
        XCTAssertFalse(nockerlIsPointerFocusEvent(nil))

        let tab = try XCTUnwrap(NSEvent.keyEvent(
            with: .keyDown, location: .zero, modifierFlags: [], timestamp: 1,
            windowNumber: 0, context: nil, characters: "\t", charactersIgnoringModifiers: "\t",
            isARepeat: false, keyCode: 48
        ))
        XCTAssertTrue(nockerlIsKeyboardFocusEvent(tab))
        XCTAssertFalse(nockerlIsPointerFocusEvent(tab))

        let shiftTab = try XCTUnwrap(NSEvent.keyEvent(
            with: .keyDown, location: .zero, modifierFlags: [.shift], timestamp: 1,
            windowNumber: 0, context: nil, characters: "\u{19}", charactersIgnoringModifiers: "\u{19}",
            isARepeat: false, keyCode: 48
        ))
        XCTAssertTrue(nockerlIsKeyboardFocusEvent(shiftTab))

        let cmdComma = try XCTUnwrap(NSEvent.keyEvent(
            with: .keyDown, location: .zero, modifierFlags: [.command], timestamp: 1,
            windowNumber: 0, context: nil, characters: ",", charactersIgnoringModifiers: ",",
            isARepeat: false, keyCode: 43
        ))
        XCTAssertFalse(nockerlIsKeyboardFocusEvent(cmdComma), "Command shortcuts must not trigger a keyboard focus ring")

        let click = try XCTUnwrap(NSEvent.mouseEvent(
            with: .leftMouseDown, location: .zero, modifierFlags: [], timestamp: 1,
            windowNumber: 0, context: nil, eventNumber: 1, clickCount: 1, pressure: 1
        ))
        XCTAssertFalse(nockerlIsKeyboardFocusEvent(click))
        XCTAssertTrue(nockerlIsPointerFocusEvent(click))
    }

    func testKeyboardFocusStateHidesOnOpenAndClickAndShowsOnKey() throws {
        let tracker = NockerlKeyboardFocus()
        let tab = try XCTUnwrap(NSEvent.keyEvent(
            with: .keyDown, location: .zero, modifierFlags: [], timestamp: 1,
            windowNumber: 0, context: nil, characters: "\t", charactersIgnoringModifiers: "\t",
            isARepeat: false, keyCode: 48
        ))
        let click = try XCTUnwrap(NSEvent.mouseEvent(
            with: .leftMouseDown, location: .zero, modifierFlags: [], timestamp: 2,
            windowNumber: 0, context: nil, eventNumber: 1, clickCount: 1, pressure: 1
        ))

        // Initial window open: focus lands with no keyboard event -> ring stays hidden.
        NockerlFocusModality.shared.resetForTests()
        tracker.update(isFocused: true)
        XCTAssertFalse(tracker.isVisible, "initial window focus must not show the focus ring")

        // Arrow key while focused -> ring appears.
        tracker.noteKeyboard()
        XCTAssertTrue(tracker.isVisible, "keyboard navigation must show the focus ring")

        // Mouse click -> ring disappears immediately even though focus stays.
        NockerlFocusModality.shared.record(click)
        XCTAssertFalse(tracker.isVisible, "clicking must hide the focus ring")

        // Focus leaves and returns via Tab -> ring appears.
        tracker.update(isFocused: false)
        NockerlFocusModality.shared.record(tab)
        tracker.update(isFocused: true)
        XCTAssertTrue(tracker.isVisible, "arriving via Tab must show the focus ring")

        // Focus leaves -> ring hides.
        tracker.update(isFocused: false)
        XCTAssertFalse(tracker.isVisible)
    }

    func testFocusRingHidesOnClickAndReturnsOnArrowWhileKeepingFocus() throws {
        guard #available(macOS 14.0, *) else { throw XCTSkip("onKeyPress needs macOS 14") }
        GroundSurface.preferStillSurface = true
        let state = ChoiceState()
        state.ground = .paper
        let host = InAWindow(width: 600, height: 252) {
            StaticChoiceStage(state: state, width: 568, reduceMotion: true)
        }
        defer { host.close() }
        host.settle(0.25)

        // Window just opened: ring must NOT be visible.
        let initialPic = try host.picture()

        // Press Space to reveal the ring.
        if host.window.firstResponder === host.window {
            host.window.selectNextKeyView(nil)
            host.settle(0.15)
        }
        try host.type(" ", code: 49)
        host.settle(0.2)
        let withRingPic = try host.picture()

        // Simulate mouse click event: ring must disappear immediately, matching initialPic.
        let click = try XCTUnwrap(NSEvent.mouseEvent(
            with: .leftMouseDown, location: .zero, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
            windowNumber: host.window.windowNumber, context: nil, eventNumber: 1, clickCount: 1, pressure: 1
        ))
        NockerlFocusModality.shared.record(click)
        host.settle(0.2)
        let afterClickPic = try host.picture()

        func diffCount(_ a: NSBitmapImageRep, _ b: NSBitmapImageRep) -> Int {
            var count = 0
            for y in stride(from: 0, to: a.pixelsHigh, by: 2) {
                for x in stride(from: 0, to: a.pixelsWide, by: 2) {
                    let c1 = a.colorAt(x: x, y: y)?.usingColorSpace(.sRGB)
                    let c2 = b.colorAt(x: x, y: y)?.usingColorSpace(.sRGB)
                    if abs((c1?.redComponent ?? 0) - (c2?.redComponent ?? 0)) > 0.02
                        || abs((c1?.greenComponent ?? 0) - (c2?.greenComponent ?? 0)) > 0.02
                        || abs((c1?.blueComponent ?? 0) - (c2?.blueComponent ?? 0)) > 0.02 {
                        count += 1
                    }
                }
            }
            return count
        }

        XCTAssertGreaterThan(diffCount(initialPic, withRingPic), 200, "Space must reveal the keyboard focus ring")
        XCTAssertEqual(diffCount(initialPic, afterClickPic), 0, "pointer click must dismiss the focus ring completely")

        // Focus stayed on the control: pressing Right Arrow still moves selection to Lines!
        try host.type(String(UnicodeScalar(NSRightArrowFunctionKey)!), code: 124)
        XCTAssertEqual(state.ground, .lines, "arrow keys must still work after a click")
    }

    // MARK: - VoiceOver accessibilityFocusedUIElement on GroundChoice and NockerlTabs

    private struct ChoiceTabRingStage: View {
        @ObservedObject var state: ChoiceState
        var body: some View {
            VStack(spacing: 12) {
                Button("Before") {}
                NockerlGroundChoice(selection: $state.ground)
                    .frame(width: 760)
                Button("After") {}
            }
            .padding(16)
            .environment(\._accessibilityReduceMotion, true)
        }
    }

    func testGroundChoiceVoiceOverFocusTracksSelectedStripAndUsesOneTabStop() throws {
        guard #available(macOS 14.0, *) else { throw XCTSkip("onKeyPress needs macOS 14") }
        try XCTSkipUnless(hostWalksTabRing(), "this host does not place buttons in the Tab ring")

        let state = ChoiceState()
        state.ground = .plates
        let host = InAWindow(width: 792, height: 320) {
            ChoiceTabRingStage(state: state)
        }
        defer { host.close() }
        enableVoiceOverTree(host.window)
        host.settle(0.25)

        // Walk one full lap of 3 stops: Before -> Plates -> After.
        var lap: [String] = []
        for _ in 0..<3 {
            host.window.selectNextKeyView(nil)
            host.settle(0.15)
            lap.append(axLabel(of: host.window.accessibilityFocusedUIElement) ?? "")
        }
        XCTAssertEqual(lap.filter { $0 == "Plates" }.count, 1, "choice must take exactly one Tab stop: \(lap)")
        XCTAssertEqual(lap.filter { $0 == "Ribbons" }.count, 0, "VoiceOver must not land on the last strip: \(lap)")

        // Move focus onto Plates and verify arrows update accessibilityFocusedUIElement.
        for _ in 0..<4 where axLabel(of: host.window.accessibilityFocusedUIElement) != "Plates" {
            host.window.selectNextKeyView(nil)
            host.settle(0.12)
        }
        XCTAssertEqual(axLabel(of: host.window.accessibilityFocusedUIElement), "Plates")

        try host.type(String(UnicodeScalar(NSRightArrowFunctionKey)!), code: 124)
        XCTAssertEqual(state.ground, .paper)
        XCTAssertEqual(axLabel(of: host.window.accessibilityFocusedUIElement), "Folded paper")

        try host.type(String(UnicodeScalar(NSEndFunctionKey)!), code: 119)
        XCTAssertEqual(state.ground, .ribbons)
        XCTAssertEqual(axLabel(of: host.window.accessibilityFocusedUIElement), "Ribbons")

        try host.type(String(UnicodeScalar(NSHomeFunctionKey)!), code: 115)
        XCTAssertEqual(state.ground, .plates)
        XCTAssertEqual(axLabel(of: host.window.accessibilityFocusedUIElement), "Plates")
    }

    private final class TabsState: ObservableObject {
        @Published var value = "one"
    }

    private struct TabsTabRingStage: View {
        @ObservedObject var state: TabsState
        let variant: NockerlTabsVariant
        var body: some View {
            VStack(spacing: 12) {
                Button("Before") {}
                NockerlTabs(
                    tabs: [
                        NockerlTabItem(value: "one", label: "Overview"),
                        NockerlTabItem(value: "two", label: "Activity"),
                        NockerlTabItem(value: "off", label: "Archived", disabled: true),
                        NockerlTabItem(value: "three", label: "Settings"),
                    ],
                    selection: $state.value,
                    label: "Sections",
                    variant: variant
                ) { Text("Panel \($0)") }
                Button("After") {}
            }
            .padding(16)
            .frame(width: 460)
        }
    }

    func testTabsVoiceOverFocusTracksSelectedTabAndUsesOneTabStop() throws {
        guard #available(macOS 14.0, *) else { throw XCTSkip("onKeyPress needs macOS 14") }
        try XCTSkipUnless(hostWalksTabRing(), "this host does not place buttons in the Tab ring")

        for variant in [NockerlTabsVariant.underline, .enclosed] {
            let state = TabsState()
            let host = InAWindow(width: 492, height: 260) {
                TabsTabRingStage(state: state, variant: variant)
            }
            defer { host.close() }
            enableVoiceOverTree(host.window)
            host.settle(0.25)

            var lap: [String] = []
            for _ in 0..<3 {
                host.window.selectNextKeyView(nil)
                host.settle(0.15)
                lap.append(axLabel(of: host.window.accessibilityFocusedUIElement) ?? "")
            }
            XCTAssertEqual(lap.filter { $0 == "Overview" }.count, 1, "tabs (\(variant)) must take one Tab stop: \(lap)")

            for _ in 0..<4 where axLabel(of: host.window.accessibilityFocusedUIElement) != "Overview" {
                host.window.selectNextKeyView(nil)
                host.settle(0.12)
            }
            XCTAssertEqual(axLabel(of: host.window.accessibilityFocusedUIElement), "Overview")

            try host.type(String(UnicodeScalar(NSRightArrowFunctionKey)!), code: 124)
            XCTAssertEqual(state.value, "two")
            XCTAssertEqual(axLabel(of: host.window.accessibilityFocusedUIElement), "Activity")

            // Skips disabled "Archived" and reports "Settings".
            try host.type(String(UnicodeScalar(NSRightArrowFunctionKey)!), code: 124)
            XCTAssertEqual(state.value, "three")
            XCTAssertEqual(axLabel(of: host.window.accessibilityFocusedUIElement), "Settings")
        }
    }

    func testTabsArrowsWorkAfterSelectingATabWithNothingFocused() throws {
        guard #available(macOS 14.0, *) else { throw XCTSkip("onKeyPress needs macOS 14") }
        for variant in [NockerlTabsVariant.underline, .enclosed] {
            let state = TabsState()
            let host = InAWindow(width: 492, height: 260) {
                TabsTabRingStage(state: state, variant: variant)
            }
            defer { host.close() }
            host.window.makeFirstResponder(nil)
            host.settle(0.15)

            // Pressing an unselected tab while nothing is focused must select and focus it so
            // arrow keys work right away.
            XCTAssertTrue(try host.heard("Activity").press())
            host.settle(0.15)
            XCTAssertEqual(state.value, "two")

            try host.type(String(UnicodeScalar(NSRightArrowFunctionKey)!), code: 124)
            XCTAssertEqual(state.value, "three", "Right Arrow must advance after selecting a tab (\(variant))")
        }
    }
}
#endif
