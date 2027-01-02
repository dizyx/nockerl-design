// GroundTwist: thin triangles on top of each other, each a little smaller and turned a little
// further, like a shell seen from above. Each has a bright line at its upper side and throws a hard
// shadow on the one below. Where the wave of a message is, they turn further for a moment. The same
// numbers are in the web package, and a test holds them together.

import Foundation

extension Ground {
    private static let twistEach = 0.86 // how large one is beside the one below it
    private static let twistLow = -0.026
    private static let twistLeast = 7.0 // no triangle is smaller, from its middle to a corner

    private struct TwistTri {
        var x0: Double, y0: Double
        var x1: Double, y1: Double
        var x2: Double, y2: Double

        @inline(__always)
        func x(_ i: Int) -> Double {
            switch i {
            case 0: return x0
            case 1: return x1
            default: return x2
            }
        }

        @inline(__always)
        func y(_ i: Int) -> Double {
            switch i {
            case 0: return y0
            case 1: return y1
            default: return y2
            }
        }
    }

    /// The triangle `p` in one gray, without what the next one on top of it hides. All of them
    /// whole would paint each pixel nine times.
    private static func twistAround(_ s: Shapes, _ p: TwistTri, _ next: TwistTri, _ gray: Double) {
        for u in 0..<3 {
            let v = (u + 1) % 3
            let ux = next.x(u)
            let uy = next.y(u)
            let dx = next.x(v) - ux
            let dy = next.y(v) - uy
            let long = hypot(dx, dy)

            /// How far a corner lies outside of this side of the next one. It is moved in by one
            /// point, so there is never a gap between the two.
            @inline(__always)
            func out(_ i: Int) -> Double {
                1.0 - (dx * (p.y(i) - uy) - dy * (p.x(i) - ux)) / long
            }

            var many = 0
            var x0 = 0.0
            var y0 = 0.0
            var x1 = 0.0
            var y1 = 0.0

            @inline(__always)
            func add(_ x: Double, _ y: Double) {
                if many == 0 {
                    x0 = x
                    y0 = y
                } else if many > 1 {
                    s.tri(x0, y0, x1, y1, x, y, gray)
                }
                x1 = x
                y1 = y
                many += 1
            }

            for i in 0..<3 {
                let j = (i + 1) % 3
                let here = out(i)
                let there = out(j)
                if here > 0 {
                    add(p.x(i), p.y(i))
                }
                if (here > 0) != (there > 0) {
                    let t = here / (here - there)
                    add(mix(p.x(i), p.x(j), t), mix(p.y(i), p.y(j), t))
                }
            }
        }
    }

    static func twist(_ s: Shapes, _ place: Place) {
        let w = place.w
        let h = place.h
        let time = place.time
        let cx = w * 0.63
        let cy = h * 0.46
        let bend = 0.13 + 0.045 * sin((time * tau) / 47.0)
        var turn = time / 75.0
        var more = 0.0

        /// Turns the next one, as far as the waves push it, and says where its corners are.
        func makeTri(_ size: Double) -> TwistTri {
            more = 0
            for wave in place.waves {
                let off = abs(size * 0.62 - hypot(wave.x - cx, wave.y - cy)) - wave.age * fast
                more += strength(wave) * exp((-off * off) / 30_000.0)
            }
            turn += bend + 0.16 * more
            let t1 = turn + tau / 3.0
            let t2 = turn + (2.0 * tau) / 3.0
            return TwistTri(
                x0: cx + sin(turn) * size, y0: cy - cos(turn) * size,
                x1: cx + sin(t1) * size, y1: cy - cos(t1) * size,
                x2: cx + sin(t2) * size, y2: cy - cos(t2) * size
            )
        }

        // The first one is larger than the page.
        var size = hypot(max(cx, w - cx), max(cy, h - cy)) * 2.1
        var p = makeTri(size)
        var high = 0
        while size > twistLeast {
            let gray = twistLow + 0.003 * Double(high) + 0.03 * more
            // A small one lies lower, so its shadow is shorter.
            let deep = clamp(size / 60.0, 0.12, 1.0)
            for i in 0..<3 {
                let j = (i + 1) % 3
                s.shadow(p.x(j), p.y(j), p.x(i), p.y(i), 3.0 * deep, 11.0 * deep, gray - 0.05)
            }
            let nextSize = size * twistEach
            let next = makeTri(nextSize)
            if nextSize > twistLeast {
                twistAround(s, p, next, gray)
            } else {
                s.tri(p.x0, p.y0, p.x1, p.y1, p.x2, p.y2, gray)
            }
            for i in 0..<3 {
                let j = (i + 1) % 3
                let dx = p.x(j) - p.x(i)
                let dy = p.y(j) - p.y(i)
                let up = clamp((dx / hypot(dx, dy)) * 1.3 - 0.1)
                s.line(p.x(i), p.y(i), p.x(j), p.y(j), gray + 0.055 * up, gray + 0.055 * up, up > 0 ? 1.0 : 0.5)
            }
            p = next
            size = nextSize
            high += 1
        }
    }
}
