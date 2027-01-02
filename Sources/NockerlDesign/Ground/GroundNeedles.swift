// GroundNeedles: a field of thin blades that lean in a slow wind. Each has two sides, and the light
// from above shines on the one that is turned to it. A message is a gust that blows all of them
// away from it. The same numbers are in the web package, and a test holds them together.

import Foundation

extension Ground {
    private static let needleGap = 58.0 // from one blade to the next
    private static let needleLong = 58.0
    private static let needleWide = 11.0

    static func needles(_ s: Shapes, _ place: Place) {
        let time = place.time
        let rows = Int(ceil(place.h / (needleGap * 0.87))) + 2
        let cols = Int(ceil(place.w / needleGap)) + 2
        s.ground(place, -0.014)
        for row in 0..<rows {
            let rowShift = (row & 1) != 0 ? 0.5 : 0.0
            let y = (Double(row) - 0.3) * needleGap * 0.87
            for col in 0..<cols {
                let x = (Double(col) + rowShift - 0.5) * needleGap
                // Straight up is 0.
                var turn =
                    0.9 * sin(tau * (x / 980.0 + y / 1500.0 - time / 23.0))
                    + 0.55 * sin(tau * (x / 1900.0 - y / 720.0 + time / 37.0 + 0.4))
                    + 0.25 * (chance(col, row) - 0.5)
                var lift = 0.0
                for wave in place.waves {
                    let off = hypot(x - wave.x, y - wave.y) - wave.age * fast
                    let its = min(1.0, strength(wave) * exp((-off * off) / 30_000.0) * 1.25)
                    if its <= 0.004 { continue }
                    var away = atan2(y - wave.y, x - wave.x) + Double.pi / 2.0
                    while away - turn > Double.pi { away -= tau }
                    while away - turn < -Double.pi { away += tau }
                    turn = mix(turn, away, its)
                    lift += its
                }
                let ux = sin(turn)
                let uy = -cos(turn)
                let topX = x + ux * needleLong * 0.5
                let topY = y + uy * needleLong * 0.5
                let endX = x - ux * needleLong * 0.275
                let endY = y - uy * needleLong * 0.275
                // Where it is widest.
                let midX = x - ux * needleLong * 0.1
                let midY = y - uy * needleLong * 0.1
                let sideX = -uy * needleWide * 0.5
                let sideY = ux * needleWide * 0.5
                s.tri(topX + 2, topY + 7, midX + sideX + 2, midY + sideY + 7, midX - sideX + 2, midY - sideY + 7, -0.05, 0.6)
                s.tri(endX + 2, endY + 7, midX + sideX + 2, midY + sideY + 7, midX - sideX + 2, midY - sideY + 7, -0.05, 0.6)
                let gray = 0.016 + 0.02 * lift
                let light = (uy * 0.5 - ux * 0.87) * (0.046 + 0.03 * lift)
                s.quad(topX, topY, midX + sideX, midY + sideY, endX, endY, midX, midY, gray + light)
                s.quad(topX, topY, midX - sideX, midY - sideY, endX, endY, midX, midY, gray - light)
            }
        }
    }
}
