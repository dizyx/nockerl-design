// GroundPaper: one large sheet, folded in a zigzag, that opens and closes slowly. Each side of it
// has one gray, as it is turned to the light. A message pushes the sheet outwards, so the folds
// close in front of the wave and open behind it. The same numbers are in the web package, and a
// test holds them together.

import Foundation

extension Ground {
    private static let paperWide = 92.0 // from one fold to the next
    private static let paperTall = 112.0 // and from one row to the next
    private static let paperDeep = 46.0 // how far the zigzag goes up and down
    private static let paperSway = 0.36 // how much the folds open and close, to the side
    private static let paperRoll = 0.2 // and up and down
    private static let paperPush = 46.0

    /// How far the two slow movements are at a place.
    @inline(__always)
    private static func swayAt(_ x: Double, _ y: Double, _ time: Double) -> Double {
        tau * (x / 1100.0 + y / 2700.0 - time / 26.0)
    }

    @inline(__always)
    private static func rollAt(_ x: Double, _ y: Double, _ time: Double) -> Double {
        tau * (y / 820.0 - x / 2900.0 + time / 34.0)
    }

    /// How tightly it is folded there, to the side and up and down. 1 is the middle.
    @inline(__always)
    private static func tightAt(_ sway: Double) -> Double {
        1.0 + ((paperSway * tau) / 1100.0) * paperWide * cos(sway)
    }

    @inline(__always)
    private static func flatAt(_ roll: Double) -> Double {
        1.0 + ((paperRoll * tau) / 820.0) * paperTall * cos(roll)
    }

    /// Where the fold `col` crosses the row `row`. `zig` is 1 at every second fold, where the row
    /// is down, and 0 at the others. The movements depend on the place itself, so it comes closer
    /// in three steps.
    @inline(__always)
    private static func crossing(_ col: Double, _ row: Double, _ zig: Double, _ time: Double) -> (Double, Double) {
        var x = col * paperWide
        var y = row * paperTall + zig * paperDeep
        for _ in 0..<3 {
            let sway = swayAt(x, y, time)
            x -= ((x / paperWide + paperSway * sin(sway) - col) * paperWide) / tightAt(sway)
            y = paperTall * (row - paperRoll * sin(rollAt(x, y, time)))
                + zig * paperDeep * (0.55 + 0.45 * tightAt(swayAt(x, y, time)))
        }
        return (x, y)
    }

    static func paper(_ s: Shapes, _ place: Place) {
        let time = place.time
        let cols = Int(ceil(place.w / paperWide)) + 6
        let rows = Int(ceil(place.h / paperTall)) + 5
        let across = cols + 1
        let sun = -2.15 + 0.5 * sin((time * tau) / 46.0)
        let cosSun = cos(sun)
        let sinSun = sin(sun)
        let needed = across * (rows + 1)
        if s.paperXs.count < needed {
            s.paperXs = Array(repeating: 0, count: needed)
            s.paperYs = Array(repeating: 0, count: needed)
            s.paperGrays = Array(repeating: 0, count: needed)
        }

        var at = 0
        for j in 0...rows {
            let row = Double(j - 3)
            for i in 0...cols {
                let (cx, cy) = crossing(Double(i - 3), row, Double(i & 1), time)
                s.paperXs[at] = Float(cx)
                s.paperYs[at] = Float(cy)
                at += 1
            }
        }

        // Each side has one gray, the one of its middle.
        for j in 0..<rows {
            let jSign: Double = (j & 1) == 0 ? 1 : -1
            for i in 0..<cols {
                let a = j * across + i
                let d = a + across
                let x = (Double(s.paperXs[a]) + Double(s.paperXs[a + 1]) + Double(s.paperXs[d]) + Double(s.paperXs[d + 1])) / 4.0
                let y = (Double(s.paperYs[a]) + Double(s.paperYs[a + 1]) + Double(s.paperYs[d]) + Double(s.paperYs[d + 1])) / 4.0
                let sway = swayAt(x, y, time)
                let roll = rollAt(x, y, time)
                let lift = ring(place, x, y)
                let tight = tightAt(sway)
                let flat = flatAt(roll)
                let iSign: Double = (i & 1) == 0 ? 1 : -1
                let gray =
                    iSign * 0.034 * (tight * tight) * cosSun * (1.0 + 2.0 * lift)
                    + jSign * 0.018 * (flat * flat) * sinSun
                    + 0.014 * sin(sway + roll)
                    + 0.012 * (chance(i + 897, j + 897) - 0.5)
                    + 0.035 * lift
                s.paperGrays[a] = Float(gray)
            }
        }

        for wave in place.waves {
            for idx in 0..<needed {
                let x = Double(s.paperXs[idx])
                let y = Double(s.paperYs[idx])
                let dx = x - wave.x
                let dy = y - wave.y
                let dist = hypot(dx, dy)
                let by = (paperPush * ringOf(wave, x, y)) / (dist == 0 ? 1.0 : dist)
                s.paperXs[idx] = Float(x + dx * by)
                s.paperYs[idx] = Float(y + dy * by)
            }
        }

        for j in 0..<rows {
            for i in 0..<cols {
                let a = j * across + i
                let d = a + across
                s.quad(
                    Double(s.paperXs[a]), Double(s.paperYs[a]),
                    Double(s.paperXs[a + 1]), Double(s.paperYs[a + 1]),
                    Double(s.paperXs[d + 1]), Double(s.paperYs[d + 1]),
                    Double(s.paperXs[d]), Double(s.paperYs[d]),
                    Double(s.paperGrays[a])
                )
            }
        }
        for j in 0..<rows {
            for i in 0..<cols {
                let a = j * across + i
                if j > 0 {
                    s.seam(
                        Double(s.paperXs[a]), Double(s.paperYs[a]),
                        Double(s.paperXs[a + 1]), Double(s.paperYs[a + 1]),
                        Double(s.paperGrays[a - across]), Double(s.paperGrays[a])
                    )
                }
                if i > 0 {
                    s.seam(
                        Double(s.paperXs[a]), Double(s.paperYs[a]),
                        Double(s.paperXs[a + across]), Double(s.paperYs[a + across]),
                        Double(s.paperGrays[a]), Double(s.paperGrays[a - 1])
                    )
                }
            }
        }
    }
}
