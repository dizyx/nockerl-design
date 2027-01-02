// GroundRibbons: long bands of paper that hang from above and turn slowly. Each piece of a band is
// flat, so it is bright, dark or nearly gone, as it is turned to the light. A message turns them
// over once, one after the other. The same numbers are in the web package, and a test holds them
// together.

import Foundation

extension Ground {
    private static let ribbonWide = 92.0
    private static let ribbonTall = 168.0 // how long one piece is
    private static let ribbonLean = -0.16

    static func ribbons(_ s: Shapes, _ place: Place) {
        let w = place.w
        let h = place.h
        let time = place.time
        let first = Int(floor((ribbonLean * h) / ribbonWide)) - 1
        let last = Int(ceil((w - ribbonLean * h) / ribbonWide)) + 1
        let rows = Int(ceil(h / ribbonTall)) + 2

        /// The middle of a band at a height, where its pieces begin, and how far it is turned there.
        @inline(__always)
        func middle(_ band: Int, _ y: Double) -> Double {
            (Double(band) + 0.5) * ribbonWide + ribbonLean * y
        }

        @inline(__always)
        func begins(_ band: Int, _ row: Int) -> Double {
            (Double(row) - 1.0 + chance(band + 40, 3)) * ribbonTall + (chance(band, row + 60) - 0.5) * 70.0
        }

        func turned(_ band: Int, _ y: Double) -> Double {
            var turn =
                1.05 * sin(tau * (Double(band) * 0.083 + y / 1500.0 - time / 33.0))
                + 0.55 * sin(tau * (Double(band) * 0.047 - y / 2100.0 + time / 51.0 + 0.2))
                + 0.7 * (chance(band, 7) - 0.5)
            for wave in place.waves {
                turn += tau * clamp(0.5 - (hypot(middle(band, y) - wave.x, y - wave.y) - wave.age * fast) / 560.0)
            }
            return turn
        }

        s.ground(place, -0.034)
        // First the shadows, so none lies on a band beside it.
        for pass in 0..<2 {
            let isShadow = pass == 0
            for band in first...last {
                for row in 0..<rows {
                    let y0 = begins(band, row)
                    let y1 = begins(band, row + 1)
                    if y1 < 0 || y0 > h { continue }
                    let turn0 = turned(band, y0)
                    let turn1 = turned(band, y1)
                    let w0 = cos(turn0) * ribbonWide * 0.47
                    let w1 = cos(turn1) * ribbonWide * 0.47
                    let x0 = middle(band, y0)
                    let x1 = middle(band, y1)
                    if isShadow {
                        s.quad(x0 - w0 + 5, y0 + 10, x0 + w0 + 5, y0 + 10, x1 + w1 + 5, y1 + 10, x1 - w1 + 5, y1 + 10, -0.08, 0.7)
                        continue
                    }
                    let turn = (turn0 + turn1) / 2.0
                    let face: Double = cos(turn) > 0 ? 1.0 : -1.0
                    let gray = (face > 0 ? 0.006 : -0.008) + 0.036 * sin(turn) * face
                    s.quad(x0 - w0, y0, x0 + w0, y0, x1 + w1, y1, x1 - w1, y1, gray)
                    s.line(x0 - w0 * face, y0, x1 - w1 * face, y1, gray + 0.035, gray + 0.035, 0.9)
                    s.line(x0 + w0 * face, y0, x1 + w1 * face, y1, gray)
                }
            }
        }
    }
}
