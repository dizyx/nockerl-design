// GroundShapes: every ground is a list of triangles made anew for each picture by plain arithmetic.
// The same numbers are in the web package, and a test holds them together. Each corner says how
// bright it is and how far it lies inside of two smooth edges.

import Foundation

/// Namespace for the triangle arithmetic shared by all eight grounds.
enum Ground {
    static let tau = Double.pi * 2

    /// A number from 0 to 1 that looks like chance and is always the same for the same place.
    static func chance(_ x: Int32, _ y: Int32) -> Double {
        var h = x &* 374_761_393 &+ y &* 668_265_263
        h = (h ^ Int32(bitPattern: UInt32(bitPattern: h) >> 13)) &* 1_274_126_177
        h = h ^ Int32(bitPattern: UInt32(bitPattern: h) >> 16)
        return Double(h & 0xFFFFFF) / 16_777_216.0
    }

    static func chance(_ x: Int, _ y: Int) -> Double {
        chance(Int32(truncatingIfNeeded: x), Int32(truncatingIfNeeded: y))
    }

    static func clamp(_ value: Double, _ low: Double = 0, _ high: Double = 1) -> Double {
        value < low ? low : (value > high ? high : value)
    }

    static func mix(_ a: Double, _ b: Double, _ t: Double) -> Double {
        a + (b - a) * t
    }

    /// Somebody has sent something: a ring that runs out from there.
    struct Wave: Equatable, Sendable {
        var x: Double
        var y: Double
        /// In seconds.
        var age: Double
        /// 1 for a message, and less for an answer.
        var much: Double
    }

    /// What a ground is drawn for. All lengths are in points, so they do not depend on the screen.
    struct Place: Sendable {
        var w: Double
        var h: Double
        /// How many pixels of the screen one point has.
        var dpr: Double
        /// In seconds.
        var time: Double
        var waves: [Wave]
    }

    /// How far a ring runs in a second.
    static let fast = 760.0
    /// After so many seconds nobody sees anything of a wave any more.
    static let waveLasts = 4.5

    static func strength(_ wave: Wave) -> Double {
        wave.much * exp(-wave.age * 0.95)
    }

    /// How much of one wave is at a place right now, from 0 to about 1.
    static func ringOf(_ wave: Wave, _ x: Double, _ y: Double, wide: Double = 17_000) -> Double {
        let off = hypot(x - wave.x, y - wave.y) - wave.age * fast
        return strength(wave) * exp((-off * off) / wide)
    }

    /// The same, for all waves together.
    static func ring(_ place: Place, _ x: Double, _ y: Double, wide: Double = 17_000) -> Double {
        var sum = 0.0
        for wave in place.waves {
            sum += ringOf(wave, x, y, wide: wide)
        }
        return sum
    }

    /// How many numbers one corner has.
    static let size = 6
    /// For an edge that is not smooth, so everything lies far inside of it.
    static let inside = 9999.0

    /// Keeps what was made for the last few sizes. A page has a large ground, and its settings show
    /// small ones beside it.
    final class Kept<Value> {
        private let make: (Double, Double) -> Value
        private var entries: [(w: Double, h: Double, value: Value)] = []

        init(_ make: @escaping (Double, Double) -> Value) {
            self.make = make
            entries.reserveCapacity(7)
        }

        func get(_ w: Double, _ h: Double) -> Value {
            if let last = entries.last, last.w == w, last.h == h {
                return last.value
            }
            if let idx = entries.firstIndex(where: { $0.w == w && $0.h == h }) {
                let item = entries.remove(at: idx)
                entries.append(item)
                return item.value
            }
            let value = make(w, h)
            entries.append((w, h, value))
            if entries.count > 6 {
                entries.removeFirst()
            }
            return value
        }
    }

    /// The triangle list and all scratch storage kept between two pictures for one owner.
    /// Each corner has six numbers: where it is (2), how much brighter than the ground it is (1),
    /// how solid (1), and how far it lies inside of two smooth edges (2). What comes later lies on
    /// top. Between its corners everything goes evenly, and within one pixel around a smooth edge
    /// it fades out.
    final class Shapes {
        private(set) var all: UnsafeMutablePointer<Float>
        private(set) var capacity: Int
        /// How many corners there are.
        private(set) var many: Int = 0
        /// One pixel of the screen, in points.
        private(set) var px: Double = 1

        // Per-owner scratch and size caches so drawing runs on its own queue with no global state.
        lazy var platesNet = Kept<PlatesNet> { Ground.buildPlatesNet($0, $1) }
        var platesCut: [Double] = []
        var platesCutScratch: [Double] = []
        var paperXs: [Float] = []
        var paperYs: [Float] = []
        var paperGrays: [Float] = []
        var linesList: [Double] = Array(repeating: 0, count: 128)
        var mountainsLists: [[Double]] = Array(repeating: Array(repeating: 0, count: 128), count: 7)
        var mountainsRanges: [MountainRange] = []
        lazy var terracesNet = Kept<TerracesNet> { Ground.buildTerracesNet($0, $1) }
        var terracesEdges: [TerraceEdge] = []
        var terracesFlat: [Double] = []

        init() {
            capacity = Ground.size * 3 * 2048
            all = UnsafeMutablePointer<Float>.allocate(capacity: capacity)
            platesCut.reserveCapacity(64)
            platesCutScratch.reserveCapacity(64)
            mountainsRanges.reserveCapacity(7)
            terracesEdges.reserveCapacity(256)
            terracesFlat.reserveCapacity(1024)
        }

        deinit {
            all.deallocate()
        }

        func begin(_ dpr: Double) {
            many = 0
            px = 1.0 / dpr
        }

        @inline(__always)
        func corner(
            _ x: Double, _ y: Double, _ gray: Double, _ solid: Double,
            _ inside: Double, _ also: Double = Ground.inside
        ) {
            let at = many * Ground.size
            many += 1
            if at + Ground.size > capacity {
                let nextCapacity = capacity * 2
                let more = UnsafeMutablePointer<Float>.allocate(capacity: nextCapacity)
                more.initialize(from: all, count: at)
                all.deallocate()
                all = more
                capacity = nextCapacity
            }
            all[at] = Float(x)
            all[at + 1] = Float(y)
            all[at + 2] = Float(gray)
            all[at + 3] = Float(solid)
            all[at + 4] = Float(inside)
            all[at + 5] = Float(also)
        }

        /// A triangle in one gray, with hard edges.
        @inline(__always)
        func tri(
            _ x0: Double, _ y0: Double,
            _ x1: Double, _ y1: Double,
            _ x2: Double, _ y2: Double,
            _ gray: Double, _ solid: Double = 1
        ) {
            corner(x0, y0, gray, solid, Ground.inside)
            corner(x1, y1, gray, solid, Ground.inside)
            corner(x2, y2, gray, solid, Ground.inside)
        }

        /// The same with four corners, one after the other.
        @inline(__always)
        func quad(
            _ x0: Double, _ y0: Double,
            _ x1: Double, _ y1: Double,
            _ x2: Double, _ y2: Double,
            _ x3: Double, _ y3: Double,
            _ gray: Double, _ solid: Double = 1
        ) {
            tri(x0, y0, x1, y1, x2, y2, gray, solid)
            tri(x0, y0, x2, y2, x3, y3, gray, solid)
        }

        /// All of the page.
        func ground(_ place: Place, _ gray: Double) {
            quad(0, 0, place.w, 0, place.w, place.h, 0, place.h, gray)
        }

        /// Where two flat parts meet: one pixel wide, from the gray of the one to the gray of the
        /// other. `up` is the gray above a line that goes from left to right.
        func seam(_ x0: Double, _ y0: Double, _ x1: Double, _ y1: Double, _ up: Double, _ down: Double) {
            let long = hypot(x1 - x0, y1 - y0)
            if long < 1e-6 { return }
            let nx = ((y1 - y0) / long) * px * 0.5
            let ny = (-(x1 - x0) / long) * px * 0.5
            corner(x0 + nx, y0 + ny, up, 1, Ground.inside)
            corner(x1 + nx, y1 + ny, up, 1, Ground.inside)
            corner(x1 - nx, y1 - ny, down, 1, Ground.inside)
            corner(x0 + nx, y0 + ny, up, 1, Ground.inside)
            corner(x1 - nx, y1 - ny, down, 1, Ground.inside)
            corner(x0 - nx, y0 - ny, down, 1, Ground.inside)
        }

        /// A thin line with two smooth sides, one point wide.
        func line(
            _ x0: Double, _ y0: Double,
            _ x1: Double, _ y1: Double,
            _ gray0: Double, _ gray1: Double? = nil, _ solid: Double = 1
        ) {
            let g1 = gray1 ?? gray0
            let long = hypot(x1 - x0, y1 - y0)
            if long < 1e-6 { return }
            let out = 0.5 + px
            let nx = ((y1 - y0) / long) * out
            let ny = (-(x1 - x0) / long) * out
            let near = 0.5 - out
            let far = 0.5 + out
            corner(x0 + nx, y0 + ny, gray0, solid, near, far)
            corner(x1 + nx, y1 + ny, g1, solid, near, far)
            corner(x1 - nx, y1 - ny, g1, solid, far, near)
            corner(x0 + nx, y0 + ny, gray0, solid, near, far)
            corner(x1 - nx, y1 - ny, g1, solid, far, near)
            corner(x0 - nx, y0 - ny, gray0, solid, far, near)
        }

        /// What falls down from a side, as far as (fallX, fallY): a hard shadow. The side itself is
        /// hidden by what throws it, so only the lower edge is smooth. Nothing falls from a side
        /// that looks up.
        func shadow(
            _ x0: Double, _ y0: Double,
            _ x1: Double, _ y1: Double,
            _ fallX: Double, _ fallY: Double,
            _ gray: Double, _ solid: Double = 1
        ) {
            let len = hypot(x1 - x0, y1 - y0)
            let deep = ((x1 - x0) * fallY - (y1 - y0) * fallX) / (len == 0 ? 1 : len)
            if deep <= 0 { return }
            let more = 1 + px / deep
            let dx = fallX * more
            let dy = fallY * more
            corner(x0, y0, gray, solid, deep)
            corner(x1, y1, gray, solid, deep)
            corner(x1 + dx, y1 + dy, gray, solid, -px)
            corner(x0, y0, gray, solid, deep)
            corner(x1 + dx, y1 + dy, gray, solid, -px)
            corner(x0 + dx, y0 + dy, gray, solid, -px)
        }

        /// A shape with four corners whose first side, from (x0, y0) to (x1, y1), goes to the right
        /// and is smooth. The two others lie below it, first the one below (x1, y1).
        func under(
            _ x0: Double, _ y0: Double,
            _ x1: Double, _ y1: Double,
            _ x2: Double, _ y2: Double,
            _ x3: Double, _ y3: Double,
            _ gray: Double
        ) {
            let long = hypot(x1 - x0, y1 - y0)
            if long < 1e-6 { return }
            let dx = x1 - x0
            let dy = y1 - y0
            @inline(__always)
            func below(_ x: Double, _ y: Double) -> Double {
                (dx * (y - y0) - dy * (x - x0)) / long
            }
            let right = below(x2, y2)
            let left = below(x3, y3)
            if left <= 0 && right <= 0 { return }
            // It goes one pixel over that side, along its two other sides. So two shapes beside
            // each other still meet.
            let a = left > px ? px / left : 0
            let b = right > px ? px / right : 0
            let ax = x0 + (x0 - x3) * a
            let ay = y0 + (y0 - y3) * a
            let bx = x1 + (x1 - x2) * b
            let by = y1 + (y1 - y2) * b
            let aBelow = below(ax, ay)
            let bBelow = below(bx, by)
            corner(ax, ay, gray, 1, aBelow)
            corner(bx, by, gray, 1, bBelow)
            corner(x2, y2, gray, 1, right)
            corner(ax, ay, gray, 1, aBelow)
            corner(x2, y2, gray, 1, right)
            corner(x3, y3, gray, 1, left)
        }
    }

    /// Peaks with straight sides that stand in one row, sorted from left to right. One that lies
    /// behind another one is taken out. `list` has two numbers for each, its place and its height,
    /// and the answer says how many are left.
    static func seen(_ list: inout [Double], _ many: Int, _ side: Double) -> Int {
        if many <= 1 { return many }
        for i in 1..<many {
            let x = list[i * 2]
            let h = list[i * 2 + 1]
            var at = i
            while at > 0 && list[(at - 1) * 2] > x {
                list[at * 2] = list[(at - 1) * 2]
                list[at * 2 + 1] = list[(at - 1) * 2 + 1]
                at -= 1
            }
            list[at * 2] = x
            list[at * 2 + 1] = h
        }
        var left = 0
        for i in 0..<many {
            let x = list[i * 2]
            let h = list[i * 2 + 1]
            if left > 0 && list[left * 2 - 1] - side * (x - list[left * 2 - 2]) >= h {
                continue
            }
            while left > 0 && h - side * (x - list[left * 2 - 2]) >= list[left * 2 - 1] {
                left -= 1
            }
            list[left * 2] = x
            list[left * 2 + 1] = h
            left += 1
        }
        return left
    }
}
