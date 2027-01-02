import Foundation
import XCTest
@testable import NockerlDesign

final class GroundFillTests: XCTestCase {
    func testDotMatchesReferencePixels() {
        XCTAssertEqual(Ground.dot(0.5, 0.5), 0.9324913014353595, accuracy: 1e-12)
        XCTAssertEqual(Ground.dot(10.5, 20.5), 0.6750097807138999, accuracy: 1e-12)
        XCTAssertEqual(Ground.dot(123.5, 45.5), 0.338999140077231, accuracy: 1e-12)
        XCTAssertEqual(Ground.dot(259.5, 439.5), 0.9559904552358844, accuracy: 1e-12)
    }

    func testFillMatchesWebForAllEightGrounds() {
        let expected: [(NockerlGround, Int, [(Int, [UInt8])])] = [
            (.plates, 38_201_749, [(0, [32, 35, 40, 255]), (1234, [27, 30, 35, 255]), (25_000, [22, 25, 30, 255]), (57_200, [22, 25, 30, 255]), (114_399, [25, 28, 33, 255])]),
            (.paper, 39_424_237, [(0, [24, 27, 32, 255]), (1234, [25, 28, 33, 255]), (25_000, [34, 37, 42, 255]), (57_200, [28, 32, 36, 255]), (114_399, [28, 31, 36, 255])]),
            (.lines, 39_129_377, [(0, [24, 27, 32, 255]), (1234, [24, 27, 32, 255]), (25_000, [24, 27, 32, 255]), (57_200, [24, 28, 32, 255]), (114_399, [27, 31, 35, 255])]),
            (.mountains, 39_046_002, [(0, [28, 32, 36, 255]), (1234, [28, 31, 36, 255]), (25_000, [28, 32, 36, 255]), (57_200, [29, 32, 37, 255]), (114_399, [16, 19, 24, 255])]),
            (.terraces, 38_610_515, [(0, [26, 29, 33, 255]), (1234, [28, 31, 36, 255]), (25_000, [26, 29, 33, 255]), (57_200, [26, 29, 34, 255]), (114_399, [19, 22, 27, 255])]),
            (.twist, 37_507_926, [(0, [19, 22, 26, 255]), (1234, [19, 22, 27, 255]), (25_000, [23, 26, 31, 255]), (57_200, [21, 24, 29, 255]), (114_399, [20, 23, 28, 255])]),
            (.needles, 37_545_795, [(0, [21, 24, 29, 255]), (1234, [20, 23, 28, 255]), (25_000, [21, 24, 29, 255]), (57_200, [21, 24, 29, 255]), (114_399, [21, 24, 29, 255])]),
            (.ribbons, 37_137_722, [(0, [16, 19, 24, 255]), (1234, [24, 27, 32, 255]), (25_000, [31, 34, 39, 255]), (57_200, [31, 34, 39, 255]), (114_399, [17, 20, 25, 255])]),
        ]

        let shapes = Ground.Shapes()
        for (ground, expectedSum, picks) in expected {
            shapes.begin(1)
            ground.make(shapes, Ground.Place(w: 260, h: 440, dpr: 1, time: Ground.still, waves: []))
            let pixels = Ground.fill(shapes, 260, 440, 1, 0.094, 0.106, 0.125)
            XCTAssertEqual(pixels.count, 260 * 440 * 4, ground.rawValue)
            var sum = 0
            for byte in pixels { sum += Int(byte) }
            XCTAssertEqual(sum, expectedSum, accuracy: 20, "\(ground.rawValue): sum \(sum) vs \(expectedSum)")
            for (idx, rgba) in picks {
                let got = Array(pixels[(idx * 4)..<(idx * 4 + 4)])
                XCTAssertEqual(got, rgba, "\(ground.rawValue) pixel \(idx)")
            }
        }
    }
}
