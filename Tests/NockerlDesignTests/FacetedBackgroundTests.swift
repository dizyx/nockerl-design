#if os(macOS)
import AppKit
import Metal
import SwiftUI
import XCTest
@testable import NockerlDesign

final class FacetedBackgroundTests: XCTestCase {
    @MainActor
    private func metalViews(in view: NSView?) -> [GroundMetalNSView] {
        guard let view else { return [] }
        var out: [GroundMetalNSView] = []
        if let mv = view as? GroundMetalNSView { out.append(mv) }
        for sub in view.subviews { out.append(contentsOf: metalViews(in: sub)) }
        return out
    }

    @MainActor
    private static var didFinishAppLaunch = false

    @MainActor
    private func ensureAppLaunched() {
        guard !Self.didFinishAppLaunch else { return }
        Self.didFinishAppLaunch = true
        NSApplication.shared.setActivationPolicy(.accessory)
        NSApplication.shared.finishLaunching()
    }

    @MainActor
    private func clickWindow<V: View>(width: CGFloat, height: CGFloat, @ViewBuilder _ body: () -> V) -> NSWindow {
        ensureAppLaunched()
        let rect = NSRect(x: 0, y: 0, width: width, height: height)
        let win = NSWindow(contentRect: rect, styleMask: [.borderless], backing: .buffered, defer: false)
        win.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopWindow)) - 1)
        win.isOpaque = false
        win.backgroundColor = .clear
        win.isReleasedWhenClosed = false
        let view = NSHostingView(rootView: body().frame(width: width, height: height))
        view.frame = rect
        win.contentView = view
        win.orderFrontRegardless()
        RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.12))
        return win
    }

    @MainActor
    private func click(_ window: NSWindow, x: CGFloat, y: CGFloat) throws {
        let content = try XCTUnwrap(window.contentView)
        let loc = NSPoint(x: x, y: content.bounds.height - y)
        let now = ProcessInfo.processInfo.systemUptime
        let down = try XCTUnwrap(NSEvent.mouseEvent(
            with: .leftMouseDown, location: loc, modifierFlags: [], timestamp: now,
            windowNumber: window.windowNumber, context: nil,
            eventNumber: 1, clickCount: 1, pressure: 1
        ))
        let up = try XCTUnwrap(NSEvent.mouseEvent(
            with: .leftMouseUp, location: loc, modifierFlags: [], timestamp: now + 0.02,
            windowNumber: window.windowNumber, context: nil,
            eventNumber: 2, clickCount: 1, pressure: 0
        ))
        window.sendEvent(down)
        window.sendEvent(up)
        RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.08))
    }

    func testMetalMatchesFillPixelByPixelForAllEightGrounds() throws {
        guard let engine = GroundMetalEngine.shared else {
            throw XCTSkip("No Metal device available")
        }
        let w = 260.0
        let h = 440.0
        let dpr = 1.0
        let baseR = 0.094
        let baseG = 0.106
        let baseB = 0.125
        let shapes = Ground.Shapes()

        for ground in NockerlGround.allCases {
            shapes.begin(dpr)
            ground.make(shapes, Ground.Place(w: w, h: h, dpr: dpr, time: Ground.still, waves: []))
            let fillBytes = Ground.fill(shapes, w, h, dpr, baseR, baseG, baseB)
            let metalBytes = try XCTUnwrap(
                engine.renderOffscreen(
                    ground: ground, w: w, h: h, dpr: dpr, time: Ground.still,
                    baseR: baseR, baseG: baseG, baseB: baseB
                ),
                "Metal offscreen render failed for \(ground.rawValue)"
            )
            XCTAssertEqual(metalBytes.count, fillBytes.count, ground.rawValue)

            let pixelCount = Int(w * dpr) * Int(h * dpr)
            var exact = 0
            var withinOne = 0
            var maxDiff = 0
            for i in 0..<pixelCount {
                var pxMax = 0
                for c in 0..<3 {
                    let d = abs(Int(metalBytes[i * 4 + c]) - Int(fillBytes[i * 4 + c]))
                    if d > pxMax { pxMax = d }
                }
                if pxMax == 0 { exact += 1 }
                if pxMax <= 1 { withinOne += 1 }
                if pxMax > maxDiff { maxDiff = pxMax }
            }
            let exactPct = Double(exact) * 100.0 / Double(pixelCount)
            let withinOnePct = Double(withinOne) * 100.0 / Double(pixelCount)
            XCTAssertGreaterThan(
                exactPct, 96.0,
                "\(ground.rawValue): only \(String(format: "%.3f", exactPct))% exact matches (within 1: \(String(format: "%.3f", withinOnePct))%, maxDiff: \(maxDiff))"
            )
            XCTAssertGreaterThan(
                withinOnePct, 99.9,
                "\(ground.rawValue): only \(String(format: "%.3f", withinOnePct))% within 1 step (maxDiff: \(maxDiff))"
            )
        }
    }

    func testGroundChoiceGeometryAndKeyboardStep() {
        XCTAssertEqual(NockerlGroundChoice.nextGround(from: .plates, step: 1), .paper)
        XCTAssertEqual(NockerlGroundChoice.nextGround(from: .plates, step: -1), .ribbons)
        XCTAssertEqual(NockerlGroundChoice.nextGround(from: .ribbons, step: 1), .plates)

        // Below 560: stacked strips totaling 617 pt.
        let stacked = NockerlGroundChoice.stripFrames(containerWidth: 360, selectedIndex: 0)
        XCTAssertEqual(stacked.count, 8)
        XCTAssertEqual(stacked[0].height, 190, accuracy: 0.01)
        XCTAssertEqual(stacked[1].height, 80, accuracy: 0.01)
        XCTAssertEqual(stacked[7].maxY, NockerlGroundChoice.stackedTotalHeight, accuracy: 0.01)
        XCTAssertEqual(stacked[7].maxY, 617, accuracy: 0.01)

        // From 560 on: side-by-side strips, 220 pt high, spanning the full width.
        let row = NockerlGroundChoice.stripFrames(containerWidth: 760, selectedIndex: 0)
        XCTAssertEqual(row.count, 8)
        XCTAssertEqual(row[0].height, 220, accuracy: 0.01)
        XCTAssertGreaterThan(row[0].width, row[1].width * 2.5)
        XCTAssertEqual(row[7].maxX, 760, accuracy: 0.01)

        // Fixed pattern size in a row is 46% of the real container width (not width + overlaps).
        XCTAssertEqual(NockerlGroundChoice.stripGroundSize(containerWidth: 760).width, 760 * 0.46, accuracy: 0.01)
        XCTAssertEqual(NockerlGroundChoice.stripGroundSize(containerWidth: 760).height, 220, accuracy: 0.01)
    }

    @MainActor
    func testEnvironmentGroundAndWavesApiCompileAndRunInWindow() {
        var selected: NockerlGround = .plates
        let host = InAWindow(width: 400, height: 300) {
            ZStack {
                NockerlFacetedBackground()
                Text("Content")
            }
            .nockerlGround(selected)
        }
        defer {
            host.window.contentView = nil
            host.close()
        }

        NockerlWaves.shared.sent()
        NockerlWaves.shared.answer()
        NockerlWaves.shared.sent(from: CGPoint(x: 200, y: 260))
        NockerlWaves.shared.answer(from: CGPoint(x: 40, y: 220))
        selected = .twist
        host.settle(0.1)
    }

    @MainActor
    func testGroundChoiceVoiceOverPressChangesSelection() throws {
        var picked: NockerlGround = .plates
        let binding = Binding<NockerlGround>(get: { picked }, set: { picked = $0 })
        let host = InAWindow(width: 760, height: 260) {
            NockerlGroundChoice(selection: binding)
                .frame(width: 760)
        }
        defer {
            host.window.contentView = nil
            host.close()
        }

        let paper = try host.heard("Folded paper")
        XCTAssertTrue(paper.isButton)
        XCTAssertTrue(paper.press())
        host.settle(0.1)
        XCTAssertEqual(picked, .paper)

        let needles = try host.heard("Needles")
        XCTAssertTrue(needles.press())
        host.settle(0.1)
        XCTAssertEqual(picked, .needles)
    }

    // MARK: - Regression tests for window lifecycle, pause, slanted hit-testing, strip size, and Return

    @MainActor
    func testClosedOrOrderedOutWindowResumesClockWhenReopened() throws {
        guard GroundMetalEngine.shared != nil else { throw XCTSkip("No Metal device available") }
        let host = InAWindow(width: 300, height: 200) {
            NockerlFacetedBackground(ground: .plates)
                .environment(\._accessibilityReduceMotion, false)
        }
        defer {
            host.window.contentView = nil
            host.close()
        }

        let envInfo = "reduceMotion=\(NSWorkspace.shared.accessibilityDisplayShouldReduceMotion) isVisible=\(host.window.isVisible) isHidden=\(NSApp.isHidden)"
        XCTAssertTrue(GroundHostClock.shared.isRunning, "clock must run while window is visible (\(envInfo))")

        // Closing a retained window (`isReleasedWhenClosed = false`) stops the clock, and reopening resumes it.
        host.window.close()
        host.settle(0.05)
        XCTAssertFalse(GroundHostClock.shared.isRunning, "clock must stop when window closes")

        host.window.orderFrontRegardless()
        host.settle(0.05)
        XCTAssertTrue(GroundHostClock.shared.isRunning, "clock must resume when closed window reopens")

        // The same for orderOut / orderFront.
        host.window.orderOut(nil)
        host.settle(0.05)
        XCTAssertFalse(GroundHostClock.shared.isRunning, "clock must stop when window orders out")

        host.window.orderFrontRegardless()
        host.settle(0.05)
        XCTAssertTrue(GroundHostClock.shared.isRunning, "clock must resume when ordered-out window returns")
    }

    private final class PauseModel: ObservableObject {
        @Published var ground: NockerlGround = .plates
        @Published var paused = false
        @Published var reduceMotion = false
    }

    private struct PauseStage: View {
        @ObservedObject var model: PauseModel
        var body: some View {
            NockerlFacetedBackground(ground: model.ground, paused: model.paused)
                .environment(\._accessibilityReduceMotion, model.reduceMotion)
        }
    }

    @MainActor
    func testPausedKeepsLastDrawnTimeWhileReduceMotionShowsStill() throws {
        guard GroundMetalEngine.shared != nil else { throw XCTSkip("No Metal device available") }
        var timeOffset = 0.0
        GroundHostClock.shared.nowProvider = { ProcessInfo.processInfo.systemUptime + timeOffset }
        defer { GroundHostClock.shared.nowProvider = { ProcessInfo.processInfo.systemUptime } }

        let model = PauseModel()
        let host = InAWindow(width: 300, height: 200) {
            PauseStage(model: model)
        }
        defer {
            host.window.contentView = nil
            host.close()
        }

        let mv = try XCTUnwrap(metalViews(in: host.window.contentView).first)
        // Advance the shared clock so the ground has moved well past `Ground.still` (24 s).
        for _ in 0..<20 {
            timeOffset += 0.04
            GroundHostClock.shared.step()
        }
        host.settle(0.05)
        let movedTime = mv.lastDrawnTime
        XCTAssertGreaterThan(movedTime, Ground.still + 0.4, "clock must advance before testing pause")

        // Pausing alone must NOT draw a new picture and must keep the last shown time.
        let countBeforePause = mv.drawCount
        model.paused = true
        host.settle(0.08)
        XCTAssertFalse(GroundHostClock.shared.isRunning)
        XCTAssertEqual(mv.drawCount, countBeforePause, "toggling paused alone must not redraw")
        XCTAssertEqual(mv.lastDrawnTime, movedTime, accuracy: 1e-6, "paused must keep the picture that is there")

        // Changing ground while paused redraws at the last shown time, NOT 24 s.
        model.ground = .paper
        host.settle(0.08)
        XCTAssertGreaterThan(mv.drawCount, countBeforePause, "changing ground while paused must redraw")
        XCTAssertEqual(mv.lastDrawnTime, movedTime, accuracy: 1e-6, "redrawing while paused must use the last shown time")

        // Only Reduce Motion resets to Ground.still (24 s).
        model.reduceMotion = true
        host.settle(0.08)
        XCTAssertEqual(mv.lastDrawnTime, Ground.still, accuracy: 1e-6, "Reduce Motion must show Ground.still (24 s)")
    }

    private final class ChoiceModel: ObservableObject {
        @Published var selection: NockerlGround = .plates
    }

    private struct ChoiceStage: View {
        @ObservedObject var model: ChoiceModel
        let width: CGFloat
        var reduceMotion = true
        var body: some View {
            NockerlGroundChoice(selection: $model.selection)
                .frame(width: width)
                .environment(\._accessibilityReduceMotion, reduceMotion)
        }
    }

    /// Proves that the slanted `GroundStripShape` passed to `nockerlOnPress(in:)` contains the
    /// visible side of each overlap wedge and excludes the hidden side, in both row and stacked
    /// layouts. Runs everywhere, including headless hosts where synthetic mouse events do not reach
    /// SwiftUI tap gestures.
    func testGroundChoiceSlantedStripAreasSeparateOverlapWedges() {
        func stripContains(_ frames: [CGRect], isRow: Bool, index: Int, point: CGPoint) -> Bool {
            let rect = frames[index]
            let local = CGPoint(x: point.x - rect.minX, y: point.y - rect.minY)
            return NockerlGroundChoice
                .stripShape(at: index, isRow: isRow)
                .path(in: CGRect(origin: .zero, size: rect.size))
                .contains(local)
        }

        // Row mode (760 x 220), Plates (index 0) selected: strip 1 (Folded paper) and strip 2 (Lines)
        // share an overlap rectangle where a rectangular hit area lets Lines steal clicks on Folded paper.
        let rowFrames = NockerlGroundChoice.stripFrames(containerWidth: 760, selectedIndex: 0)
        let rowTop = CGPoint(x: 320, y: 20)
        let rowBottom = CGPoint(x: 325, y: 200)
        XCTAssertTrue(rowFrames[1].contains(rowTop) && rowFrames[2].contains(rowTop), "point must lie in the overlap box")
        XCTAssertTrue(stripContains(rowFrames, isRow: true, index: 1, point: rowTop), "upper wedge belongs to Folded paper")
        XCTAssertFalse(stripContains(rowFrames, isRow: true, index: 2, point: rowTop), "Lines' slanted area must exclude upper wedge")
        XCTAssertTrue(rowFrames[1].contains(rowBottom) && rowFrames[2].contains(rowBottom), "point must lie in the overlap box")
        XCTAssertFalse(stripContains(rowFrames, isRow: true, index: 1, point: rowBottom), "Folded paper's slanted area must exclude lower wedge")
        XCTAssertTrue(stripContains(rowFrames, isRow: true, index: 2, point: rowBottom), "lower wedge belongs to Lines")

        // Stacked mode (360 x 617), Plates (index 0) selected: strip 1 (Folded paper) and strip 2 (Lines).
        let stackFrames = NockerlGroundChoice.stripFrames(containerWidth: 360, selectedIndex: 0)
        let stackLeft = CGPoint(x: 30, y: 240)
        let stackRight = CGPoint(x: 330, y: 240)
        XCTAssertTrue(stackFrames[1].contains(stackLeft) && stackFrames[2].contains(stackLeft), "point must lie in the overlap box")
        XCTAssertTrue(stripContains(stackFrames, isRow: false, index: 1, point: stackLeft), "left wedge belongs to Folded paper")
        XCTAssertFalse(stripContains(stackFrames, isRow: false, index: 2, point: stackLeft), "Lines' slanted area must exclude left wedge")
        XCTAssertTrue(stackFrames[1].contains(stackRight) && stackFrames[2].contains(stackRight), "point must lie in the overlap box")
        XCTAssertFalse(stripContains(stackFrames, isRow: false, index: 1, point: stackRight), "Folded paper's slanted area must exclude right wedge")
        XCTAssertTrue(stripContains(stackFrames, isRow: false, index: 2, point: stackRight), "right wedge belongs to Lines")
    }

    @MainActor
    private func hostDeliversSyntheticClicks() throws -> Bool {
        var tapped = false
        let win = clickWindow(width: 120, height: 120) {
            Color.clear
                .frame(width: 120, height: 120)
                .contentShape(Rectangle())
                .onTapGesture { tapped = true }
        }
        defer {
            win.contentView = nil
            win.orderOut(nil)
            win.close()
        }
        try click(win, x: 60, y: 60)
        return tapped
    }

    @MainActor
    private func clickDiagnostics(rowWindow: NSWindow) throws -> String {
        let hit = rowWindow.contentView?.hitTest(NSPoint(x: 320, y: 200))
        let hitName = hit.map { String(describing: type(of: $0)) } ?? "nil"

        var focusHit = false
        let fWin = clickWindow(width: 120, height: 120) {
            Color.clear.frame(width: 120, height: 120).contentShape(Rectangle())
                .onTapGesture { focusHit = true }.nockerlFocusable()
        }
        try click(fWin, x: 60, y: 60)
        fWin.contentView = nil; fWin.orderOut(nil); fWin.close()

        var shapeHit = false
        let sWin = clickWindow(width: 120, height: 120) {
            Color.clear.frame(width: 120, height: 120)
                .nockerlOnPress(in: NockerlGroundChoice.stripShape(at: 1, isRow: true)) { shapeHit = true }
        }
        try click(sWin, x: 60, y: 60)
        sWin.contentView = nil; sWin.orderOut(nil); sWin.close()

        var noHitChild = false
        let nWin = clickWindow(width: 120, height: 120) {
            ZStack { Color.clear.allowsHitTesting(false) }
                .frame(width: 120, height: 120)
                .nockerlOnPress(in: NockerlGroundChoice.stripShape(at: 1, isRow: true)) { noHitChild = true }
        }
        try click(nWin, x: 60, y: 60)
        nWin.contentView = nil; nWin.orderOut(nil); nWin.close()

        GroundSurface.preferStillSurface = true
        let stillModel = ChoiceModel()
        let stWin = clickWindow(width: 760, height: 220) {
            ChoiceStage(model: stillModel, width: 760)
        }
        try click(stWin, x: 320, y: 20)
        let stillRes = stillModel.selection.rawValue
        stWin.contentView = nil; stWin.orderOut(nil); stWin.close()
        GroundSurface.preferStillSurface = false

        return "hit=\(hitName) focusable=\(focusHit) shape=\(shapeHit) noHitChild=\(noHitChild) stillChoice=\(stillRes) bounds=\(rowWindow.contentView?.bounds ?? .zero)"
    }

    @MainActor
    func testGroundChoiceClickHitsSlantedWedgeInRowAndStackedModes() throws {
        try XCTSkipUnless(
            try hostDeliversSyntheticClicks(),
            "This host does not deliver synthetic mouse events to SwiftUI tap gestures in a background window."
        )
        // Row mode (760 x 220): with Plates (strip 0) selected, strip 1 (Folded paper) and strip 2 (Lines)
        // overlap horizontally across x in [308, 335]. Near the top (320, 20) is visually Folded paper
        // inside Lines' bounding rectangle; near the bottom (325, 200) is visually Lines.
        let rowModel = ChoiceModel()
        let rowWindow = clickWindow(width: 760, height: 220) {
            ChoiceStage(model: rowModel, width: 760)
        }
        defer {
            rowWindow.contentView = nil
            rowWindow.orderOut(nil)
            rowWindow.close()
        }

        try click(rowWindow, x: 320, y: 20)
        if rowModel.selection != .paper {
            let diag = try clickDiagnostics(rowWindow: rowWindow)
            XCTFail("upper side of slanted cut hit \(rowModel.selection.rawValue), expected paper (\(diag))")
            return
        }
        XCTAssertEqual(rowModel.selection, .paper, "upper side of slanted cut must hit Folded paper, not Lines")

        rowModel.selection = .plates
        RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.08))
        try click(rowWindow, x: 325, y: 200)
        XCTAssertEqual(rowModel.selection, .lines, "lower side of slanted cut must hit Lines")

        // Stacked mode (360 x 617): with Plates (strip 0) selected, strip 1 (Folded paper) and strip 2 (Lines)
        // overlap vertically across y in [232, 251]. Left of the cut (30, 240) is visually Folded paper
        // inside Lines' bounding rectangle; right of the cut (330, 240) is visually Lines.
        let stackModel = ChoiceModel()
        let stackWindow = clickWindow(width: 360, height: NockerlGroundChoice.stackedTotalHeight) {
            ChoiceStage(model: stackModel, width: 360)
        }
        defer {
            stackWindow.contentView = nil
            stackWindow.orderOut(nil)
            stackWindow.close()
        }

        try click(stackWindow, x: 30, y: 240)
        XCTAssertEqual(stackModel.selection, .paper, "left side of stacked slanted cut must hit Folded paper, not Lines")

        stackModel.selection = .plates
        RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.08))
        try click(stackWindow, x: 330, y: 240)
        XCTAssertEqual(stackModel.selection, .lines, "right side of stacked slanted cut must hit Lines")
    }

    @MainActor
    func testGroundChoiceRowPatternUsesRealWidthAndStaysConstantDuringSelection() throws {
        guard GroundMetalEngine.shared != nil else { throw XCTSkip("No Metal device available") }
        let model = ChoiceModel()
        let host = InAWindow(width: 760, height: 220) {
            ChoiceStage(model: model, width: 760, reduceMotion: false)
        }
        defer {
            host.window.contentView = nil
            host.close()
        }

        let views = metalViews(in: host.window.contentView)
        XCTAssertEqual(views.count, 8)
        let expectedWidth = 760.0 * 0.46
        for mv in views {
            let w = try XCTUnwrap(mv.fixedLogicalSize?.width)
            XCTAssertEqual(w, expectedWidth, accuracy: 0.5, "strip pattern width must be 46% of real container width (349.6), not including overlaps")
        }

        // Switch selection (animated over 320 ms) and check both mid-transition and settled.
        model.selection = .needles
        host.settle(0.06)
        for mv in views {
            let w = try XCTUnwrap(mv.fixedLogicalSize?.width)
            XCTAssertEqual(w, expectedWidth, accuracy: 0.5, "strip pattern width must stay constant during the 320 ms animation")
        }
        host.settle(0.35)
        for mv in views {
            let w = try XCTUnwrap(mv.fixedLogicalSize?.width)
            XCTAssertEqual(w, expectedWidth, accuracy: 0.5)
        }
    }

    @MainActor
    func testGroundChoiceLeavesReturnKeyForTheWindow() throws {
        guard #available(macOS 14.0, *) else { throw XCTSkip("onKeyPress needs macOS 14") }
        let model = ChoiceModel()
        let host = InAWindow(width: 760, height: 220) {
            ChoiceStage(model: model, width: 760, reduceMotion: false)
        }
        defer {
            host.window.contentView = nil
            host.close()
        }

        if host.window.firstResponder === host.window {
            host.window.selectNextKeyView(nil)
            host.settle()
        }

        // Right arrow is handled by the radio group and does not escape to the window.
        try host.type(String(UnicodeScalar(NSRightArrowFunctionKey)!), code: 124)
        XCTAssertEqual(model.selection, .paper, "right arrow must move selection so the focus test is real")
        XCTAssertEqual(host.window.left, [])

        // Return must NOT be swallowed so a dialog's default button still receives it.
        try host.type("\r", code: 36)
        XCTAssertEqual(host.window.left, ["\r"], "Return must stay free for the window / dialog")
        XCTAssertEqual(model.selection, .paper)
    }
}
#endif
