// GroundPlates: thin triangles that stand at different heights, and rise and sink slowly. Each has
// a bright line at its upper side and throws a hard shadow on the ones that stand lower. A message
// makes one after the other jump up. The same numbers are in the web package, and a test holds them
// together.

import Foundation

extension Ground {
    private static let plateCell = 128.0 // how large a cell is, with two triangles in it
    private static let plateJitter = 0.34 // how far a corner may lie from its place, as a part of a cell
    private static let plateMost = 2.4 // how high a plate can stand. 1 is the highest without a wave
    private static let plateFallX = 3.0 // how far the shadow of one height falls
    private static let plateFallY = 13.0
    private static let plateShade = 0.034
    private static let plateLine = 0.06

    struct PlatePoint {
        let x: Double
        let y: Double
    }

    struct Plate {
        let ax: Double, ay: Double
        let bx: Double, by: Double
        let cx: Double, cy: Double
        let x: Double, y: Double
        let own: Double
    }

    /// Where two plates meet, from left to right. At the edge of the page one of them is missing.
    struct PlateSide {
        let fromX: Double, fromY: Double
        let toX: Double, toY: Double
        let fromIdx: Int, toIdx: Int
        var above: Int?
        var below: Int?
        /// How much its line is turned to the light.
        let up: Double
        /// Indices of plates its shadow can fall on.
        var reaches: [Int]
    }

    final class PlatesNet {
        let plates: [Plate]
        let sides: [PlateSide]
        var heights: [Double]

        init(plates: [Plate], sides: [PlateSide]) {
            self.plates = plates
            self.sides = sides
            self.heights = Array(repeating: 0, count: plates.count)
        }
    }

    /// Cuts off what does not lie on the plate. Uses two scratch buffers to avoid allocations.
    private static func cutTo(_ plate: Plate, cut: inout [Double], next: inout [Double]) {
        let way: Double = (plate.bx - plate.ax) * (plate.cy - plate.ay)
            - (plate.by - plate.ay) * (plate.cx - plate.ax) > 0 ? 1 : -1

        @inline(__always)
        func clipEdge(_ ux: Double, _ uy: Double, _ vx: Double, _ vy: Double) {
            next.removeAll(keepingCapacity: true)
            let count = cut.count
            guard count >= 3 else {
                swap(&cut, &next)
                return
            }
            let dvx = vx - ux
            let dvy = vy - uy
            var before = count - 3
            var last = way * (dvx * (cut[before + 1] - uy) - dvy * (cut[before] - ux))
            var i = 0
            while i < count {
                let now = way * (dvx * (cut[i + 1] - uy) - dvy * (cut[i] - ux))
                if (now >= 0) != (last >= 0) {
                    let t = last / (last - now)
                    next.append(mix(cut[before], cut[i], t))
                    next.append(mix(cut[before + 1], cut[i + 1], t))
                    next.append(mix(cut[before + 2], cut[i + 2], t))
                }
                if now >= 0 {
                    next.append(cut[i])
                    next.append(cut[i + 1])
                    next.append(cut[i + 2])
                }
                before = i
                last = now
                i += 3
            }
            swap(&cut, &next)
        }

        clipEdge(plate.ax, plate.ay, plate.bx, plate.by)
        clipEdge(plate.bx, plate.by, plate.cx, plate.cy)
        clipEdge(plate.cx, plate.cy, plate.ax, plate.ay)
    }

    /// What falls down from a side when its plate stands `more` higher, as far as it lies on `on`.
    private static func fallsOn(
        _ on: Plate, _ side: PlateSide, _ more: Double, _ px: Double,
        cut: inout [Double], next: inout [Double]
    ) -> Bool {
        let dx = side.toX - side.fromX
        let dy = side.toY - side.fromY
        let deep = ((dx * plateFallY - dy * plateFallX) / hypot(dx, dy)) * more
        if deep <= 1e-3 { return false }
        let far = more * (1 + px / deep)
        cut.removeAll(keepingCapacity: true)
        cut.append(side.fromX)
        cut.append(side.fromY)
        cut.append(deep)
        cut.append(side.toX)
        cut.append(side.toY)
        cut.append(deep)
        cut.append(side.toX + plateFallX * far)
        cut.append(side.toY + plateFallY * far)
        cut.append(-px)
        cut.append(side.fromX + plateFallX * far)
        cut.append(side.fromY + plateFallY * far)
        cut.append(-px)
        cutTo(on, cut: &cut, next: &next)
        return !cut.isEmpty
    }

    /// All plates of a page. Each corner of a grid lies a little beside its place, and the line
    /// between the two plates of a cell goes the other way in every second cell, so it never looks
    /// like stripes.
    static func buildPlatesNet(_ w: Double, _ h: Double) -> PlatesNet {
        let cols = Int(floor(w / plateCell)) + 1
        let rows = Int(floor(h / plateCell)) + 1
        let stride = cols + 1
        let totalPoints = stride * (rows + 1)

        var points: [PlatePoint] = []
        points.reserveCapacity(totalPoints)
        for i in 0..<totalPoints {
            let col = i % stride
            let row = i / stride
            if col == 0 || row == 0 || col == cols || row == rows {
                points.append(PlatePoint(x: Double(col) * plateCell, y: Double(row) * plateCell))
            } else {
                let x = (Double(col) + (chance(col, row) - 0.5) * 2 * plateJitter) * plateCell
                let y = (Double(row) + (chance(col + 101, row + 211) - 0.5) * 2 * plateJitter) * plateCell
                points.append(PlatePoint(x: x, y: y))
            }
        }

        var plates: [Plate] = []
        plates.reserveCapacity(cols * rows * 2)
        var sides: [PlateSide] = []
        sides.reserveCapacity(cols * rows * 3 + cols + rows)
        var sideLookup: [Int64: Int] = [:]
        sideLookup.reserveCapacity(cols * rows * 3 + cols + rows)
        var around: [[Int]] = Array(repeating: [], count: totalPoints)

        func addEdge(_ uIdx: Int, _ vIdx: Int, plateIdx: Int, px: Double, py: Double) {
            let u = points[uIdx]
            let v = points[vIdx]
            let swapOrder = v.x < u.x || (v.x == u.x && v.y < u.y)
            let fIdx = swapOrder ? vIdx : uIdx
            let tIdx = swapOrder ? uIdx : vIdx
            let from = swapOrder ? v : u
            let to = swapOrder ? u : v
            let key = (Int64(fIdx) << 32) | Int64(UInt32(bitPattern: Int32(tIdx)))
            let sideIdx: Int
            if let existing = sideLookup[key] {
                sideIdx = existing
            } else {
                let dx = to.x - from.x
                let dy = to.y - from.y
                let up = clamp((dx / hypot(dx, dy)) * 1.4 - 0.2)
                sideIdx = sides.count
                sides.append(PlateSide(
                    fromX: from.x, fromY: from.y,
                    toX: to.x, toY: to.y,
                    fromIdx: fIdx, toIdx: tIdx,
                    above: nil, below: nil, up: up, reaches: []
                ))
                sideLookup[key] = sideIdx
            }
            let isAbove = (to.x - from.x) * (py - from.y) - (to.y - from.y) * (px - from.x) < 0
            if isAbove {
                sides[sideIdx].above = plateIdx
            } else {
                sides[sideIdx].below = plateIdx
            }
        }

        func addPlate(_ aIdx: Int, _ bIdx: Int, _ cIdx: Int, _ own: Double) {
            let a = points[aIdx]
            let b = points[bIdx]
            let c = points[cIdx]
            let mx = (a.x + b.x + c.x) / 3
            let my = (a.y + b.y + c.y) / 3
            let idx = plates.count
            plates.append(Plate(ax: a.x, ay: a.y, bx: b.x, by: b.y, cx: c.x, cy: c.y, x: mx, y: my, own: own))
            around[aIdx].append(idx)
            around[bIdx].append(idx)
            around[cIdx].append(idx)
            addEdge(aIdx, bIdx, plateIdx: idx, px: mx, py: my)
            addEdge(bIdx, cIdx, plateIdx: idx, px: mx, py: my)
            addEdge(cIdx, aIdx, plateIdx: idx, px: mx, py: my)
        }

        for row in 0..<rows {
            for col in 0..<cols {
                let at = row * stride + col
                let tl = at
                let tr = at + 1
                let bl = at + stride
                let br = at + stride + 1
                let own0 = chance(col * 2 + 11, row + 5)
                let own1 = chance(col * 2 + 1 + 11, row + 5)
                if (col + row) % 2 == 0 {
                    addPlate(tl, tr, br, own0)
                    addPlate(tl, br, bl, own1)
                } else {
                    addPlate(tl, tr, bl, own0)
                    addPlate(tr, br, bl, own1)
                }
            }
        }

        var cut: [Double] = []
        var next: [Double] = []
        cut.reserveCapacity(64)
        next.reserveCapacity(64)
        var seen: [Int] = []
        seen.reserveCapacity(16)

        for i in 0..<sides.count {
            guard let aboveIdx = sides[i].above else { continue }
            seen.removeAll(keepingCapacity: true)
            for pIdx in around[sides[i].fromIdx] where !seen.contains(pIdx) {
                seen.append(pIdx)
            }
            for pIdx in around[sides[i].toIdx] where !seen.contains(pIdx) {
                seen.append(pIdx)
            }
            for pIdx in seen {
                if pIdx != aboveIdx && fallsOn(plates[pIdx], sides[i], plateMost, 1, cut: &cut, next: &next) {
                    sides[i].reaches.append(pIdx)
                }
            }
        }

        return PlatesNet(plates: plates, sides: sides)
    }

    @inline(__always)
    private static func plateGray(_ high: Double) -> Double {
        0.052 * (high - 0.55)
    }

    static func plates(_ s: Shapes, _ place: Place) {
        let net = s.platesNet.get(place.w, place.h)
        let all = net.plates
        let sides = net.sides
        let plateCount = all.count

        for i in 0..<plateCount {
            let plate = all[i]
            let slow = 0.5 + 0.5 * sin(tau * (plate.own + place.time / 17.0 - (plate.x + plate.y * 1.4) / 1500.0))
            net.heights[i] = clamp(plate.own * 0.62 + 0.38 * slow + 1.7 * ring(place, plate.x, plate.y, wide: 5200), 0, plateMost)
        }
        for i in 0..<plateCount {
            let plate = all[i]
            s.tri(plate.ax, plate.ay, plate.bx, plate.by, plate.cx, plate.cy, plateGray(net.heights[i]))
        }

        // The bright line lies inside of the lower one of two plates, at its upper side.
        let wide = 0.5 + s.px * 1.5
        let near = 0.5 + s.px / 2.0
        for side in sides {
            guard let belowIdx = side.below, side.up != 0 else { continue }
            let dx = side.toX - side.fromX
            let dy = side.toY - side.fromY
            let long = hypot(dx, dy)
            let nx = (-dy / long) * wide
            let ny = (dx / long) * wide
            let gray = plateGray(net.heights[belowIdx]) + plateLine * side.up
            s.corner(side.fromX, side.fromY, gray, 1, near)
            s.corner(side.toX, side.toY, gray, 1, near)
            s.corner(side.toX + nx, side.toY + ny, gray, 1, near - wide)
            s.corner(side.fromX, side.fromY, gray, 1, near)
            s.corner(side.toX + nx, side.toY + ny, gray, 1, near - wide)
            s.corner(side.fromX + nx, side.fromY + ny, gray, 1, near - wide)
        }

        for side in sides {
            guard let aboveIdx = side.above else { continue }
            let aboveHigh = net.heights[aboveIdx]
            for plateIdx in side.reaches {
                let plateHigh = net.heights[plateIdx]
                let more = aboveHigh - plateHigh
                if more <= 0 || !fallsOn(all[plateIdx], side, more, s.px, cut: &s.platesCut, next: &s.platesCutScratch) {
                    continue
                }
                let gray = plateGray(plateHigh) - plateShade
                let cutCount = s.platesCut.count
                var i = 6
                while i < cutCount {
                    s.corner(s.platesCut[0], s.platesCut[1], gray, 1, s.platesCut[2])
                    s.corner(s.platesCut[i - 3], s.platesCut[i - 2], gray, 1, s.platesCut[i - 1])
                    s.corner(s.platesCut[i], s.platesCut[i + 1], gray, 1, s.platesCut[i + 2])
                    i += 3
                }
            }
        }

        // And where two of them meet, one pixel goes from the one to the other.
        for side in sides {
            guard let aboveIdx = side.above, let belowIdx = side.below else { continue }
            let dx = side.toX - side.fromX
            let dy = side.toY - side.fromY
            let deep = ((dx * plateFallY - dy * plateFallX) / hypot(dx, dy)) * (net.heights[aboveIdx] - net.heights[belowIdx])
            s.seam(
                side.fromX, side.fromY, side.toX, side.toY,
                plateGray(net.heights[aboveIdx]),
                plateGray(net.heights[belowIdx]) + mix(plateLine * side.up, -plateShade, clamp(deep / s.px))
            )
        }
    }
}
