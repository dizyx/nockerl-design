#if os(macOS)
import AppKit
import Metal
import SwiftUI
import XCTest
@testable import NockerlDesign

final class FacetedBackgroundTests: XCTestCase {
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
        defer { host.close() }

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
        defer { host.close() }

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
}
#endif
