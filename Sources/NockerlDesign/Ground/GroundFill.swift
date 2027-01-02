// GroundFill: the same picture as the graphics chip makes, by plain arithmetic. For a preview, a
// test, a machine without Metal, and iOS, where the ground stands still. The same numbers are in
// the web package, and a test holds them together.

import Foundation

extension Ground {
    /// A number from 0 to 1 for a pixel of the screen, as different as possible from the ones
    /// beside it. A screen has 255 steps for a gray, and in the dark theme one of them is 6 % more
    /// light. So a gray between two steps becomes some pixels of the one and some of the other, and
    /// this number decides which.
    @inline(__always)
    static func dot(_ x: Double, _ y: Double) -> Double {
        let a = 0.06711056 * x + 0.00583715 * y
        let b = 52.9829189 * (a - floor(a))
        return b - floor(b)
    }

    /// Rasterizes `shapes` into RGBA bytes (red, green, blue, 255) for `w x h` points at `dpr`.
    static func fill(
        _ shapes: Shapes, _ w: Double, _ h: Double, _ dpr: Double,
        _ baseR: Double, _ baseG: Double, _ baseB: Double
    ) -> [UInt8] {
        let wide = Int((w * dpr + 0.5).rounded(.down))
        let high = Int((h * dpr + 0.5).rounded(.down))
        guard wide > 0, high > 0 else { return [] }
        var gray = [Float](repeating: 0, count: wide * high)
        let all = shapes.all
        let total = shapes.many * Ground.size
        let stride = Ground.size * 3
        let eps = Double.leastNonzeroMagnitude

        var at = 0
        while at < total {
            let p = at
            var q = at + Ground.size
            var r = at + Ground.size * 2
            at += stride

            let px0 = Double(all[p])
            let py0 = Double(all[p + 1])
            let qx0 = Double(all[q])
            let qy0 = Double(all[q + 1])
            let rx0 = Double(all[r])
            let ry0 = Double(all[r + 1])

            let twice = (qx0 - px0) * (ry0 - py0) - (qy0 - py0) * (rx0 - px0)
            if twice == 0 { continue }
            if twice < 0 {
                let tmp = q
                q = r
                r = tmp
            }

            let ax = Double(all[p]) * dpr
            let ay = Double(all[p + 1]) * dpr
            let bx = Double(all[q]) * dpr
            let by = Double(all[q + 1]) * dpr
            let cx = Double(all[r]) * dpr
            let cy = Double(all[r + 1]) * dpr

            // A pixel right on a side that two triangles have in common belongs to one of them.
            let qrX0 = bx, qrY0 = by, qrDx = cx - bx, qrDy = cy - by
            let qrLeast = (cy < by || (cy == by && cx > bx)) ? 0.0 : eps
            let rpX0 = cx, rpY0 = cy, rpDx = ax - cx, rpDy = ay - cy
            let rpLeast = (ay < cy || (ay == cy && ax > cx)) ? 0.0 : eps
            let pqX0 = ax, pqY0 = ay, pqDx = bx - ax, pqDy = by - ay
            let pqLeast = (by < ay || (by == ay && bx > ax)) ? 0.0 : eps

            let part = 1.0 / (abs(twice) * dpr * dpr)
            let top = max(0, Int(floor(min(ay, min(by, cy)))))
            let end = min(high, Int(ceil(max(ay, max(by, cy)))) + 1)
            let from = max(0, Int(floor(min(ax, min(bx, cx)))))
            let to = min(wide, Int(ceil(max(ax, max(bx, cx)))) + 1)

            let pGray = all[p + 2]
            let isFlat =
                all[p + 3] == 1
                && min(all[p + 4], min(all[q + 4], min(all[r + 4], min(all[p + 5], min(all[q + 5], all[r + 5]))))) > 99
                && pGray == all[q + 2]
                && pGray == all[r + 2]

            if top >= end || from >= to { continue }

            let p2 = Double(all[p + 2]), q2 = Double(all[q + 2]), r2 = Double(all[r + 2])
            let p3 = Double(all[p + 3]), q3 = Double(all[q + 3]), r3 = Double(all[r + 3])
            let p4 = Double(all[p + 4]), q4 = Double(all[q + 4]), r4 = Double(all[r + 4])
            let p5 = Double(all[p + 5]), q5 = Double(all[q + 5]), r5 = Double(all[r + 5])

            for y in top..<end {
                let py = Double(y) + 0.5
                @inline(__always)
                func isInside(_ x: Int) -> Bool {
                    let px = Double(x) + 0.5
                    return qrDx * (py - qrY0) - qrDy * (px - qrX0) >= qrLeast
                        && rpDx * (py - rpY0) - rpDy * (px - rpX0) >= rpLeast
                        && pqDx * (py - pqY0) - pqDy * (px - pqX0) >= pqLeast
                }

                // First roughly where the row begins and ends in here, and then exactly.
                var left = from
                var right = to
                if qrDy < 0 {
                    let x = qrX0 + (qrDx * (py - qrY0)) / qrDy - 0.5
                    left = max(left, min(to, Int(floor(x)) - 1))
                } else if qrDy > 0 {
                    let x = qrX0 + (qrDx * (py - qrY0)) / qrDy - 0.5
                    right = min(right, max(from, Int(ceil(x)) + 2))
                }
                if rpDy < 0 {
                    let x = rpX0 + (rpDx * (py - rpY0)) / rpDy - 0.5
                    left = max(left, min(to, Int(floor(x)) - 1))
                } else if rpDy > 0 {
                    let x = rpX0 + (rpDx * (py - rpY0)) / rpDy - 0.5
                    right = min(right, max(from, Int(ceil(x)) + 2))
                }
                if pqDy < 0 {
                    let x = pqX0 + (pqDx * (py - pqY0)) / pqDy - 0.5
                    left = max(left, min(to, Int(floor(x)) - 1))
                } else if pqDy > 0 {
                    let x = pqX0 + (pqDx * (py - pqY0)) / pqDy - 0.5
                    right = min(right, max(from, Int(ceil(x)) + 2))
                }

                while left < right && !isInside(left) { left += 1 }
                while right > left && !isInside(right - 1) { right -= 1 }
                if left >= right { continue }

                let rowBase = y * wide
                if isFlat {
                    for x in left..<right {
                        gray[rowBase + x] = pGray
                    }
                    continue
                }

                for x in left..<right {
                    let px = Double(x) + 0.5
                    let u = (qrDx * (py - qrY0) - qrDy * (px - qrX0)) * part
                    let v = (rpDx * (py - rpY0) - rpDy * (px - rpX0)) * part
                    let t = (pqDx * (py - pqY0) - pqDy * (px - pqX0)) * part
                    let gVal = p2 * u + q2 * v + r2 * t
                    let sVal = p3 * u + q3 * v + r3 * t
                    let e1 = p4 * u + q4 * v + r4 * t
                    let e2 = p5 * u + q5 * v + r5 * t
                    let solid = sVal * clamp(min(e1, e2) * dpr + 0.5)
                    let idx = rowBase + x
                    let prev = Double(gray[idx])
                    gray[idx] = Float(prev + (gVal - prev) * solid)
                }
            }
        }

        var pixels = [UInt8](repeating: 0, count: wide * high * 4)
        let rBase = baseR * 255.0
        let gBase = baseG * 255.0
        let bBase = baseB * 255.0
        var i = 0
        for y in 0..<high {
            let py = Double(y) + 0.5
            for x in 0..<wide {
                let more = Double(gray[i]) * 255.0 + dot(Double(x) + 0.5, py)
                let rv = floor(rBase + more)
                let gv = floor(gBase + more)
                let bv = floor(bBase + more)
                let out = i * 4
                pixels[out] = UInt8(rv <= 0 ? 0 : (rv >= 255 ? 255 : rv))
                pixels[out + 1] = UInt8(gv <= 0 ? 0 : (gv >= 255 ? 255 : gv))
                pixels[out + 2] = UInt8(bv <= 0 ? 0 : (bv >= 255 ? 255 : bv))
                pixels[out + 3] = 255
                i += 1
            }
        }
        return pixels
    }
}
