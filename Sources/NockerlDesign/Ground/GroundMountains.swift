// GroundMountains: the three peaks of the logo as a landscape. The sun goes over it once a minute,
// and each side of a mountain gets its light and its shade. A message makes every mountain rise
// once, the front ones first. The same numbers are in the web package, and a test holds them
// together.

import Foundation

extension Ground {
    private static let mountainRangesCount = 7
    private static let mountainRoom = 64 // more mountains than any screen has in one range

    struct MountainRange {
        /// From the back (0) to the front (1).
        var near: Double
        var many: Int
        var side: Double
        var foot: Double
        var step: Double
        /// The lowest place of its upper edge.
        var valley: Double
    }

    static func mountains(_ s: Shapes, _ place: Place) {
        let w = place.w
        let h = place.h
        let time = place.time
        let wide = clamp(w / 1280.0, 0.5, 1.25)
        let day = sin((time * tau) / 60.0 + 0.9)
        let sun = 0.25 + 0.75 * day
        let lean = 0.34 * day

        @inline(__always)
        func rises(_ x: Double, _ foot: Double, _ step: Double) -> Double {
            0.8 * ring(place, x, foot - step * 0.4)
        }

        s.mountainsRanges.removeAll(keepingCapacity: true)
        for i in 0..<mountainRangesCount {
            let near = Double(i) / Double(mountainRangesCount - 1)
            let step = mix(150.0, 430.0, near) * wide
            let side = mix(1.0, 0.8, near)
            let foot = h * mix(0.27, 0.9, pow(near, 1.1)) + step * side * 0.62
            // The front ones go by more quickly than the ones far away.
            let gone = time * mix(0.5, 4.5, near * near) + Double(i) * 377.0
            let kStart = Int(floor(gone / step)) - 2
            let kEnd = Int(ceil((gone + w) / step)) + 1
            var many = 0
            if kStart <= kEnd {
                for k in kStart...kEnd {
                    if many >= mountainRoom { break }
                    let x = (Double(k) + 0.5 + (chance(k, i * 7) - 0.5) * 0.5) * step - gone
                    s.mountainsLists[i][many * 2] = x
                    s.mountainsLists[i][many * 2 + 1] =
                        step * side * (0.45 + 0.55 * chance(k + 31, i * 5 + 2)) * (1.0 + rises(x, foot, step))
                    many += 1
                }
            }
            many = seen(&s.mountainsLists[i], many, side)
            var valley = 0.0
            if many > 1 {
                for k in 1..<many {
                    let hPrev = s.mountainsLists[i][k * 2 - 1]
                    let hCurr = s.mountainsLists[i][k * 2 + 1]
                    let xCurr = s.mountainsLists[i][k * 2]
                    let xPrev = s.mountainsLists[i][k * 2 - 2]
                    valley = max(valley, foot - (hPrev + hCurr - side * (xCurr - xPrev)) / 2.0)
                }
            }
            s.mountainsRanges.append(MountainRange(near: near, many: many, side: side, foot: foot, step: step, valley: valley))
        }

        s.ground(place, 0.016)
        for i in 0..<mountainRangesCount {
            let range = s.mountainsRanges[i]
            let near = range.near
            let many = range.many
            let side = range.side
            let foot = range.foot
            let step = range.step
            // What the next range covers as a whole is left out.
            let floorY = i + 1 < mountainRangesCount ? min(h, s.mountainsRanges[i + 1].valley + 1.0) : h
            let base = mix(0.03, -0.034, near)
            let part = mix(0.009, 0.016, near)
            // The line between light and shade goes down from each peak and each valley, as the sun stands.
            @inline(__always)
            func down(_ x: Double, _ high: Double) -> Double {
                x + lean * (high - (foot - floorY))
            }
            var before = 0.0
            if many > 1 {
                for k in 0..<(many - 1) {
                    let ax = s.mountainsLists[i][k * 2]
                    let ah = s.mountainsLists[i][k * 2 + 1]
                    let bx = s.mountainsLists[i][k * 2 + 2]
                    let bh = s.mountainsLists[i][k * 2 + 3]
                    let x = (ax + bx) / 2.0 + (ah - bh) / (2.0 * side)
                    let high = ah - side * (x - ax)
                    let shade = base - part * (sun + rises(ax, foot, step))
                    let light = base + part * (sun + rises(bx, foot, step))
                    s.under(ax, foot - ah, x, foot - high, down(x, high), floorY, down(ax, ah), floorY, shade)
                    s.under(x, foot - high, bx, foot - bh, down(bx, bh), floorY, down(x, high), floorY, light)
                    if k > 0 {
                        s.seam(ax, foot - ah, down(ax, ah), floorY, shade, before)
                    }
                    s.seam(x, foot - high, down(x, high), floorY, light, shade)
                    before = light
                }
            }
        }
    }
}
