import Foundation
import XCTest
@testable import NockerlDesign

final class GroundNumbersTests: XCTestCase {
    private struct Fixture: Decodable {
        struct WaveJSON: Decodable {
            let x: Double
            let y: Double
            let age: Double
            let much: Double
        }
        struct ViewJSON: Decodable {
            let w: Double
            let h: Double
            let dpr: Double
            let time: Double
            let waves: [WaveJSON]
        }
        struct NumbersJSON: Decodable {
            let many: Int
            let sums: [Double]
            let inOrder: [Double]
            let corners: [[Double]]
        }
        let views: [ViewJSON]
        let grounds: [String: [NumbersJSON]]
    }

    private func fixtureURL() -> URL {
        let testsDir = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
        return testsDir.appendingPathComponent("scripts/ground-numbers.json")
    }

    func testAllEightGroundsMatchReferenceNumbers() throws {
        let data = try Data(contentsOf: fixtureURL())
        let fixture = try JSONDecoder().decode(Fixture.self, from: data)
        let shapes = Ground.Shapes()

        XCTAssertEqual(NockerlGround.allCases.count, 8)
        XCTAssertEqual(fixture.views.count, 3)

        for ground in NockerlGround.allCases {
            let expectedViews = try XCTUnwrap(fixture.grounds[ground.rawValue], "missing \(ground.rawValue) in fixture")
            XCTAssertEqual(expectedViews.count, fixture.views.count)

            for (viewIdx, viewJSON) in fixture.views.enumerated() {
                let expected = expectedViews[viewIdx]
                let place = Ground.Place(
                    w: viewJSON.w,
                    h: viewJSON.h,
                    dpr: viewJSON.dpr,
                    time: viewJSON.time,
                    waves: viewJSON.waves.map { Ground.Wave(x: $0.x, y: $0.y, age: $0.age, much: $0.much) }
                )
                shapes.begin(place.dpr)
                ground.make(shapes, place)

                XCTAssertEqual(
                    shapes.many, expected.many,
                    "\(ground.rawValue) view \(viewIdx): many was \(shapes.many), expected \(expected.many)"
                )
                if shapes.many != expected.many { continue }

                var sums = Array(repeating: 0.0, count: Ground.size)
                var inOrder = Array(repeating: 0.0, count: Ground.size)
                let all = shapes.all
                var sampleIdx = 0

                for i in 0..<shapes.many {
                    let base = i * Ground.size
                    let weight = Double(i % 97)
                    for k in 0..<Ground.size {
                        let value = Double(all[base + k])
                        sums[k] += value
                        inOrder[k] += value * weight
                    }
                    if i % 61 == 0 {
                        let want = expected.corners[sampleIdx]
                        sampleIdx += 1
                        for k in 0..<Ground.size {
                            let got = Double(all[base + k])
                            let diff = abs(got - want[k])
                            if diff > 0.0002 {
                                XCTFail("\(ground.rawValue) view \(viewIdx) corner \(i) field \(k): got \(got), expected \(want[k]) (diff \(diff))")
                                return
                            }
                        }
                    }
                }

                for k in 0..<Ground.size {
                    let sumDiff = abs(sums[k] - expected.sums[k])
                    XCTAssertLessThanOrEqual(
                        sumDiff, 0.002,
                        "\(ground.rawValue) view \(viewIdx) sums[\(k)]: got \(sums[k]), expected \(expected.sums[k]) (diff \(sumDiff))"
                    )
                    let orderDiff = abs(inOrder[k] - expected.inOrder[k])
                    XCTAssertLessThanOrEqual(
                        orderDiff, 0.002,
                        "\(ground.rawValue) view \(viewIdx) inOrder[\(k)]: got \(inOrder[k]), expected \(expected.inOrder[k]) (diff \(orderDiff))"
                    )
                }
            }
        }
    }

    func testGroundMetadataAndFallback() {
        XCTAssertEqual(NockerlGround.allCases.map(\.id), ["plates", "paper", "lines", "mountains", "terraces", "twist", "needles", "ribbons"])
        XCTAssertEqual(NockerlGround.allCases.map(\.name), ["Plates", "Folded paper", "Lines", "Mountains", "Terraces", "Twist", "Needles", "Ribbons"])
        XCTAssertEqual(NockerlGround.of("paper"), .paper)
        XCTAssertEqual(NockerlGround.of("unknown-future-ground"), .plates)
        XCTAssertEqual(NockerlGround.of(nil), .plates)
        XCTAssertEqual(NockerlGround.of(""), .plates)
    }

    func testIndependentShapesOwnersDoNotInterfere() {
        let a = Ground.Shapes()
        let b = Ground.Shapes()
        let placeA = Ground.Place(w: 443, h: 900, dpr: 2, time: 24, waves: [])
        let placeB = Ground.Place(w: 260, h: 440, dpr: 1, time: 61.3, waves: [])
        a.begin(placeA.dpr)
        b.begin(placeB.dpr)
        NockerlGround.plates.make(a, placeA)
        NockerlGround.plates.make(b, placeB)
        let countA = a.many
        let firstA = a.all[0]
        NockerlGround.terraces.make(b, placeB)
        XCTAssertEqual(a.many, countA)
        XCTAssertEqual(a.all[0], firstA)
    }

    func testGroundTimes() {
        guard ProcessInfo.processInfo.environment["GROUND_TIMES"] == "1" else { return }
        let shapes = Ground.Shapes()
        let place = Ground.Place(w: 1280, h: 800, dpr: 2, time: 24, waves: [])
        for ground in NockerlGround.allCases {
            for i in 0..<200 {
                var p = place
                p.time = 24 + Double(i) * 0.033
                shapes.begin(p.dpr)
                ground.make(shapes, p)
            }
            let start = Date().timeIntervalSinceReferenceDate
            for i in 0..<500 {
                var p = place
                p.time = 30 + Double(i) * 0.033
                shapes.begin(p.dpr)
                ground.make(shapes, p)
            }
            let elapsedMs = (Date().timeIntervalSinceReferenceDate - start) * 1000.0 / 500.0
            let padded = ground.rawValue.padding(toLength: 10, withPad: " ", startingAt: 0)
            print("GROUND_TIME \(padded) \(String(format: "%.4f", elapsedMs)) ms (\(shapes.many) corners)")
        }
    }
}
