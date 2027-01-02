// GroundTerraces: a landscape from straight above, as a map shows it. Each step is a layer that is
// cut along straight lines, with a bright line at its upper side and a hard shadow below. The land
// rises and sinks slowly, so the steps wander. A message sends a swell through it, and a step of
// its own runs out from there. The same numbers are in the web package, and a test holds them
// together.

import Foundation

extension Ground {
    private static let terraceCell = 104.0
    private static let terraceJitter = 0.3
    private static let terraceSteps = 7
    private static let terraceLow = -0.036
    private static let terraceEach = 0.0135 // how much brighter one step is than the one below
    private static let terraceShade = -0.09 // darker than this clips below black on the dark ground

    /// How high the land is there, from 0 to 1.
    @inline(__always)
    private static func terraceLand(_ x: Double, _ y: Double, _ place: Place) -> Double {
        let t = place.time
        let waves =
            0.2 * sin(tau * (x / 1130.0 + y / 1710.0 + t / 97.0))
            + 0.16 * sin(tau * (x / 790.0 - y / 940.0 - t / 71.0 + 0.31))
            + 0.15 * sin(tau * (x / 1490.0 - y / 560.0 + t / 113.0 + 0.62))
            + 0.07 * sin(tau * (x / 430.0 + y / 610.0 + t / 61.0 + 0.18))
        return clamp(0.5 + waves + 0.3 * ring(place, x, y, wide: 26_000), 0, 0.999)
    }

    /// The net that the steps are cut from. It always lies in the same place, and `cells` has three
    /// corner indices for each of its triangles.
    final class TerracesNet {
        let xs: [Float]
        let ys: [Float]
        var heights: [Float]
        let cells: [UInt16]

        init(xs: [Float], ys: [Float], cells: [UInt16]) {
            self.xs = xs
            self.ys = ys
            self.heights = Array(repeating: 0, count: xs.count)
            self.cells = cells
        }
    }

    /// Where the edge of a step runs: from left to right, and whether the step lies above it.
    struct TerraceEdge {
        var x0: Double
        var y0: Double
        var x1: Double
        var y1: Double
        var isAbove: Bool
    }

    static func buildTerracesNet(_ w: Double, _ h: Double) -> TerracesNet {
        let cols = Int(ceil(w / terraceCell)) + 3
        let rows = Int(ceil(h / terraceCell)) + 3
        let count = cols * rows
        var xs = Array(repeating: Float(0), count: count)
        var ys = Array(repeating: Float(0), count: count)
        var cells = Array(repeating: UInt16(0), count: (cols - 1) * (rows - 1) * 6)
        var at = 0
        var to = 0
        for row in 0..<rows {
            let odd = (row & 1) != 0
            for col in 0..<cols {
                xs[at] = Float((Double(col) - 1.0 + (odd ? 0.5 : 0.0) + (chance(col, row) - 0.5) * 2.0 * terraceJitter) * terraceCell)
                ys[at] = Float((Double(row) - 1.0 + (chance(col + 101, row + 211) - 0.5) * 2.0 * terraceJitter) * terraceCell)
                if row < rows - 1 && col < cols - 1 {
                    let a = UInt16(at)
                    let a1 = UInt16(at + 1)
                    let below = UInt16(at + cols)
                    let below1 = UInt16(at + cols + 1)
                    if odd {
                        cells[to] = a
                        cells[to + 1] = a1
                        cells[to + 2] = below1
                        cells[to + 3] = a
                        cells[to + 4] = below1
                        cells[to + 5] = below
                    } else {
                        cells[to] = a
                        cells[to + 1] = a1
                        cells[to + 2] = below
                        cells[to + 3] = a1
                        cells[to + 4] = below1
                        cells[to + 5] = below
                    }
                    to += 6
                }
                at += 1
            }
        }
        return TerracesNet(xs: xs, ys: ys, cells: cells)
    }

    static func terraces(_ s: Shapes, _ place: Place) {
        let net = s.terracesNet.get(place.w, place.h)
        let xs = net.xs
        let ys = net.ys
        let cells = net.cells
        let pointCount = xs.count
        for i in 0..<pointCount {
            net.heights[i] = Float(terraceLand(Double(xs[i]), Double(ys[i]), place) * Double(terraceSteps))
        }
        let heights = net.heights
        s.ground(place, terraceLow)

        for stepInt in 1..<terraceSteps {
            let step = Double(stepInt)
            let gray = terraceLow + step * terraceEach
            s.terracesEdges.removeAll(keepingCapacity: true)
            s.terracesFlat.removeAll(keepingCapacity: true)
            var i = 0
            let cellCount = cells.count
            while i < cellCount {
                var p = Int(cells[i])
                var q = Int(cells[i + 1])
                var r = Int(cells[i + 2])
                i += 3
                let hp0 = Double(heights[p])
                let hq0 = Double(heights[q])
                let hr0 = Double(heights[r])
                let isP = hp0 > step
                let isQ = hq0 > step
                let isR = hr0 > step
                if !isP && !isQ && !isR { continue }
                if isP && isQ && isR {
                    // What the next step covers as a whole is left out.
                    if min(hp0, min(hq0, hr0)) <= step + 1.0 {
                        s.terracesFlat.append(Double(xs[p]))
                        s.terracesFlat.append(Double(ys[p]))
                        s.terracesFlat.append(Double(xs[q]))
                        s.terracesFlat.append(Double(ys[q]))
                        s.terracesFlat.append(Double(xs[r]))
                        s.terracesFlat.append(Double(ys[r]))
                    }
                    continue
                }
                // `p` is the corner that is alone on its side of the edge.
                if isP == isR {
                    let t = p; p = q; q = r; r = t
                } else if isP == isQ {
                    let t = p; p = r; r = q; q = t
                }
                let hp = Double(heights[p])
                let hq = Double(heights[q])
                let hr = Double(heights[r])
                let xp = Double(xs[p])
                let yp = Double(ys[p])
                let xq = Double(xs[q])
                let yq = Double(ys[q])
                let xr = Double(xs[r])
                let yr = Double(ys[r])
                let toQ = (step - hp) / (hq - hp)
                let toR = (step - hp) / (hr - hp)
                let x0 = xp + (xq - xp) * toQ
                let y0 = yp + (yq - yp) * toQ
                let x1 = xp + (xr - xp) * toR
                let y1 = yp + (yr - yp) * toR
                let isAlone = hp > step
                if isAlone {
                    s.terracesFlat.append(xp)
                    s.terracesFlat.append(yp)
                    s.terracesFlat.append(x0)
                    s.terracesFlat.append(y0)
                    s.terracesFlat.append(x1)
                    s.terracesFlat.append(y1)
                } else {
                    s.terracesFlat.append(x0)
                    s.terracesFlat.append(y0)
                    s.terracesFlat.append(xq)
                    s.terracesFlat.append(yq)
                    s.terracesFlat.append(xr)
                    s.terracesFlat.append(yr)
                    s.terracesFlat.append(x0)
                    s.terracesFlat.append(y0)
                    s.terracesFlat.append(xr)
                    s.terracesFlat.append(yr)
                    s.terracesFlat.append(x1)
                    s.terracesFlat.append(y1)
                }
                let ex0: Double, ey0: Double, ex1: Double, ey1: Double
                if x1 < x0 {
                    ex0 = x1; ey0 = y1; ex1 = x0; ey1 = y0
                } else {
                    ex0 = x0; ey0 = y0; ex1 = x1; ey1 = y1
                }
                let isOver = (ex1 - ex0) * (yp - ey0) - (ey1 - ey0) * (xp - ex0) < 0
                s.terracesEdges.append(TerraceEdge(x0: ex0, y0: ey0, x1: ex1, y1: ey1, isAbove: isOver == isAlone))
            }

            for edge in s.terracesEdges where edge.isAbove {
                s.shadow(edge.x0, edge.y0, edge.x1, edge.y1, 3, 10, terraceShade, 0.45)
            }
            var fi = 0
            let flatCount = s.terracesFlat.count
            while fi < flatCount {
                s.tri(
                    s.terracesFlat[fi], s.terracesFlat[fi + 1],
                    s.terracesFlat[fi + 2], s.terracesFlat[fi + 3],
                    s.terracesFlat[fi + 4], s.terracesFlat[fi + 5],
                    gray
                )
                fi += 6
            }
            for edge in s.terracesEdges {
                let len = hypot(edge.x1 - edge.x0, edge.y1 - edge.y0)
                let up = edge.isAbove ? 0.0 : clamp(((edge.x1 - edge.x0) / (len == 0 ? 1.0 : len)) * 1.4 - 0.2)
                s.line(
                    edge.x0, edge.y0, edge.x1, edge.y1,
                    gray + 0.05 * up, gray + 0.05 * up,
                    edge.isAbove ? 0.5 : 0.35 + 0.65 * up
                )
            }
        }
    }
}
