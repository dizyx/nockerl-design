// GroundLines: the line of the navigation, many times, one below the other. Each one rises to peaks
// with straight sides, a little beside the ones of the line before, so together they draw a range
// that moves. A message sends a peak along each line, one to the left and one to the right. The
// same numbers are in the web package, and a test holds them together.

import Foundation

extension Ground {
    private static let lineGap = 24.0 // from one line to the next
    private static let lineFar = 330.0 // from one range to the next
    private static let lineSide = 0.92 // how steep a peak is
    private static let lineMost = 130.0 // and how high it can get
    private static let lineFlat = 0.016 // how bright a flat line is
    private static let lineFull = 46.0 // at this height a line is as bright as it gets

    /// Straight up and straight down again, from -1 to 1.
    @inline(__always)
    private static func zag(_ x: Double) -> Double {
        abs((x - floor(x)) * 2.0 - 1.0) * 2.0 - 1.0
    }

    /// One side of a peak: what is below it in one gray, and its line.
    private static func linePeakSide(
        _ s: Shapes, _ y: Double,
        _ x0: Double, _ h0: Double,
        _ x1: Double, _ h1: Double,
        _ top: Double
    ) {
        if x1 - x0 < 1e-4 { return }
        let isLit = h1 > h0
        s.under(
            x0, y - h0, x1, y - h1, x1, y + lineGap, x0, y + lineGap,
            (isLit ? 0.012 : -0.016) * clamp(top / 60.0)
        )
        let most = isLit ? 0.09 : 0.046
        @inline(__always)
        func tone(_ h: Double) -> Double {
            mix(lineFlat, most, clamp(h / lineFull))
        }
        if min(h0, h1) < lineFull && max(h0, h1) > lineFull {
            let x = x0 + ((lineFull - h0) / (h1 - h0)) * (x1 - x0)
            s.line(x0, y - h0, x, y - lineFull, tone(h0), most)
            s.line(x, y - lineFull, x1, y - h1, most, tone(h1))
        } else {
            s.line(x0, y - h0, x1, y - h1, tone(h0), tone(h1))
        }
    }

    static func lines(_ s: Shapes, _ place: Place) {
        let time = place.time
        let waves = place.waves
        let ranges = Int(ceil(place.w / lineFar)) + 2
        let needed = (ranges + waves.count * 2) * 2
        if s.linesList.count < needed {
            s.linesList = Array(repeating: 0, count: needed * 2)
        }
        s.ground(place, 0)
        let lastRow = Int(ceil((place.h + lineMost) / lineGap))
        for i in -1...lastRow {
            let y = (Double(i) + 0.5) * lineGap
            var many = 0
            for range in -1..<(ranges - 1) {
                let own = chance(range, 5)
                let h = (60.0 + 66.0 * zag(y / mix(380.0, 560.0, own) + Double(range) * 0.61 - time / 44.0)) * (0.6 + 0.5 * own)
                if h <= 0 { continue }
                s.linesList[many * 2] = (Double(range) + 0.5 + (own - 0.5) * 0.4) * lineFar
                    + 84.0 * zag(y / mix(520.0, 760.0, own) + Double(range) * 0.37 + time / 58.0)
                s.linesList[many * 2 + 1] = h
                many += 1
            }
            for wave in waves {
                // Where the ring meets this line.
                let radius = wave.age * fast
                let dy = y - wave.y
                let far = radius * radius - dy * dy
                let x = far > 0 ? sqrt(far) : 0.0
                let h = 96.0 * strength(wave) * clamp(x / 90.0)
                if h < 0.5 { continue }
                s.linesList[many * 2] = wave.x - x
                s.linesList[many * 2 + 1] = h
                many += 1
                s.linesList[many * 2] = wave.x + x
                s.linesList[many * 2 + 1] = h
                many += 1
            }
            many = seen(&s.linesList, many, lineSide)
            var x = -2.0
            for k in 0..<many {
                let at = s.linesList[k * 2]
                let h = s.linesList[k * 2 + 1]
                let foot = at - h / lineSide
                if foot > x {
                    s.line(x, y, foot, y, lineFlat)
                }
                let from = max(x, foot)
                linePeakSide(s, y, from, h - lineSide * (at - from), at, h, h)
                // Down to where the next one begins, or to the line.
                let next = k + 1 < many
                    ? (at + s.linesList[k * 2 + 2]) / 2.0 + (h - s.linesList[k * 2 + 3]) / (2.0 * lineSide)
                    : Double.infinity
                x = min(next, at + h / lineSide)
                linePeakSide(s, y, at, h, x, h - lineSide * (x - at), h)
            }
            if x < place.w {
                s.line(x, y, place.w + 2.0, y, lineFlat)
            }
        }
    }
}
