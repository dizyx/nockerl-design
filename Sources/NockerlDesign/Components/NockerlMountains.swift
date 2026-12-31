// NockerlMountains: what a NockerlPeakChart draws. The mountains of the logo on a cyan line, in front of each other, each
// one with a light face and a shaded one. Only the highest one has its number. Around the one below the mouse the line
// rises, and above it stands what it is.
//
// Every number is the one of the web and of Android (`mountains.ts`, `MountainLine.kt`), so the same values give the same
// mountains everywhere. Only the height is another matter: here the chart takes the room that it gets.

import SwiftUI

/// The mountains as numbers.
enum MountainLine {
    /// How thick the line below them is, with words and without.
    static let line: CGFloat = 1.8
    static let smallLine: CGFloat = 1.2
    /// A drawing that is lower than this has no words.
    static let withWords: CGFloat = 48
    /// How high one line of names is.
    static let nameHigh = NockerlType.bodySmall.lineHeight
    /// The free room between two names is at least this wide.
    static let between: CGFloat = 64
    /// The light face goes this far beyond the middle, as a part of half of its foot.
    static let lit: CGFloat = 0.26
    /// What the number above the highest one needs of the height.
    static let number: CGFloat = 24
    /// Half of the highest one reaches over this many others. With more of them, nobody could tell one from the next.
    static let over: CGFloat = 4.5
    /// Up to so many are peaks in one line on the web and on Android. Here they are mountains, too.
    static let few = 10

    /// So far a mountain goes to each side for each point of its height. Where many share little room, all are steeper.
    static func slope(height: CGFloat, wide: CGFloat, many: Int, hasWords: Bool) -> CGFloat {
        guard many > 0, height > (hasWords ? number : 0) else { return hasWords ? 0.5 : 0.42 }
        // A few would stand at the same place in a narrow card, because half of one could be as wide as the card.
        let half = min(over / CGFloat(many), many > few ? 1 : 1 / 3) * wide
        return hasWords ? min(0.5, half / (height - number)) : min(0.42, half / height)
    }

    /// How high the mountain of a value is. The smallest one is still a mountain, and a zero has none.
    static func high(_ value: Double, top: Double, height: CGFloat, hasWords: Bool) -> CGFloat {
        guard value > 0, top > 0 else { return 0 }
        let least: CGFloat = hasWords ? 5 : 3
        let most = hasWords ? height - number : height - smallLine / 2
        return least + (max(least, most) - least) * CGFloat(min(1, value / top))
    }

    /// The middles of all mountains, at the same distance from each other. The first one begins where the line begins, and
    /// the last one ends where it ends. No other one goes beyond the line either: a high one beside a low first one moves
    /// all of them a little.
    static func middles(_ highs: [CGFloat], wide: CGFloat, slope: CGFloat) -> [CGFloat] {
        let last = highs.count - 1
        guard last > 0 else { return highs.map { _ in wide / 2 } }
        var left: CGFloat = 0, right: CGFloat = 0
        // Both ends depend on each other, but only a little. So after a few times nothing changes any more.
        for _ in 0..<6 {
            for (i, high) in highs.enumerated() {
                let half = slope * high, part = CGFloat(i) / CGFloat(last)
                if i < last { left = max(left, (half - (wide - right) * part) / (1 - part)) }
                if i > 0 { right = max(right, (half - (wide - left) * (1 - part)) / part) }
            }
        }
        let step = max(0, wide - left - right) / CGFloat(last)
        return highs.indices.map { left + step * CGFloat($0) }
    }

    /// The names that may have room: the first and the last one, the one in the middle, the ones between those, and so on.
    static func namesThere(many: Int, wide: CGFloat) -> [Int] {
        guard many > 1 else { return many == 1 ? [0] : [] }
        var parts = 1
        while parts * 2 < many, CGFloat(parts * 2) * between < wide { parts *= 2 }
        return (0...parts).map { Int((Double($0 * (many - 1)) / Double(parts)).rounded()) }
    }

    /// Which of them really have it. The first and the last one always. `widths` belong to the names of `there`.
    static func namesWithRoom(_ there: [Int], widths: [CGFloat], middles: [CGFloat], wide: CGFloat) -> [Int] {
        let last = there.count - 1
        guard last > 1 else { return there }
        func from(_ at: Int) -> CGFloat {
            at == 0 ? 0 : at == last ? wide - widths[at] : middles[there[at]] - widths[at] / 2
        }
        var every = 1
        while every < last {
            let some = Array(stride(from: 0, through: last, by: every))
            let fits = some.dropFirst().allSatisfy { from($0) - from($0 - every) - widths[$0 - every] >= between }
            if fits { return some.map { there[$0] } }
            every *= 2
        }
        return [there[0], there[last]]
    }
}

/// Where everything stands, as soon as nothing moves any more.
struct MountainsPlan {
    let size: CGSize
    let hasWords: Bool
    /// Where the line is. Without words, its lower edge is the one of the drawing.
    let low: CGFloat
    let slope: CGFloat
    let highs: [CGFloat]
    let middles: [CGFloat]

    /// What stands below the line with its lower half: a gap, and one line of names.
    static let below: CGFloat = 2 + NockerlSpace.space2 + MountainLine.nameHigh

    init(values: [Double], max: Double?, size: CGSize) {
        let top = max ?? values.max() ?? 0
        let hasWords = size.height - Self.below >= MountainLine.withWords
        let height = hasWords ? size.height - Self.below : size.height
        let slope = MountainLine.slope(height: height, wide: size.width, many: values.count, hasWords: hasWords)
        let highs = values.map { MountainLine.high($0, top: top, height: height, hasWords: hasWords) }
        self.size = size
        self.hasWords = hasWords
        self.low = hasWords ? height : height - MountainLine.smallLine / 2
        self.slope = slope
        self.highs = highs
        self.middles = MountainLine.middles(highs, wide: size.width, slope: slope)
    }

    /// How wide the room of each one is, from the left to the right. Whoever points there means this one.
    var rooms: [CGFloat] {
        let ends = zip(middles, middles.dropFirst()).map { ($0 + $1) / 2 } + (middles.isEmpty ? [] : [size.width])
        return zip(ends, [0] + ends).map { max(0, $0 - $1) }
    }
}

/// How high all mountains are, as one value that moves to another one. SwiftUI adds and multiplies it.
struct MountainHeights: VectorArithmetic {
    var all: [CGFloat]

    static let zero = MountainHeights(all: [])

    private static func both(
        _ a: MountainHeights, _ b: MountainHeights, _ make: (CGFloat, CGFloat) -> CGFloat
    ) -> MountainHeights {
        let many = max(a.all.count, b.all.count)
        return MountainHeights(
            all: (0..<many).map { make($0 < a.all.count ? a.all[$0] : 0, $0 < b.all.count ? b.all[$0] : 0) }
        )
    }

    static func + (a: MountainHeights, b: MountainHeights) -> MountainHeights { both(a, b, +) }
    static func - (a: MountainHeights, b: MountainHeights) -> MountainHeights { both(a, b, -) }
    mutating func scale(by factor: Double) { all = all.map { $0 * CGFloat(factor) } }
    var magnitudeSquared: Double { all.reduce(0) { $0 + Double($1 * $1) } }
}

/// The mountains, the line and the words, as they are at one moment.
struct MountainsDrawing: View, Animatable {
    let plan: MountainsPlan
    let names: [String]
    /// The words of each number.
    let written: [String]
    /// The one that somebody points at.
    let chosen: Int?
    let palette: NockerlPalette
    let isDark: Bool
    /// How high they are. It moves when a value becomes another one.
    var highs: MountainHeights
    /// How much of that has come out of the line, from 0 to 1.
    var risen: CGFloat
    /// Where the line rises around a mountain, and how high it is there.
    var around: CGFloat
    var rise: CGFloat

    var animatableData: AnimatablePair<
        AnimatablePair<MountainHeights, CGFloat>, AnimatablePair<CGFloat, CGFloat>
    > {
        get { AnimatablePair(AnimatablePair(highs, risen), AnimatablePair(around, rise)) }
        set {
            highs = newValue.first.first
            risen = newValue.first.second
            around = newValue.second.first
            rise = newValue.second.second
        }
    }

    var body: some View {
        Canvas { context, size in
            guard !names.isEmpty, size.width > 0 else { return }
            let now = names.indices.map { $0 < highs.all.count ? highs.all[$0] : 0 }
            let middles = MountainLine.middles(now, wide: size.width, slope: plan.slope)
            draw(now, at: middles, in: context)
            drawLine(in: context)
            guard plan.hasWords else { return }
            drawWhatItIs(now, at: middles, in: context)
            drawNames(at: middles, in: context)
        }
    }

    /// Mountains lie in front of each other, so their sides are solid. The light comes from the left, so that side is the
    /// lighter one in both themes. The highest one stands at the back, so a low one beside it is still seen.
    private func draw(_ now: [CGFloat], at middles: [CGFloat], in context: GraphicsContext) {
        let ground = palette.cardSurface1
        let light = NockerlContrast.mix(palette.onCardMuted, into: ground, fraction: isDark ? 0.85 : 0.50)
        let shade = NockerlContrast.mix(palette.onCardMuted, into: ground, fraction: isDark ? 0.48 : 0.78)
        for i in now.indices.sorted(by: { now[$0] > now[$1] }) {
            let high = now[i] * risen
            guard high > 0 else { continue }
            let half = plan.slope * high, x = middles[i], tip = CGPoint(x: x, y: plan.low - high)
            // The shaded face goes a little below the light one, so there is no gap between them.
            context.fill(face(from: x, tip, to: x + half), with: .color(shade))
            context.fill(face(from: x - half, tip, to: x + MountainLine.lit * half), with: .color(light))
        }
    }

    private func face(from left: CGFloat, _ tip: CGPoint, to right: CGFloat) -> Path {
        Path { path in
            path.addLines([CGPoint(x: left, y: plan.low), tip, CGPoint(x: right, y: plan.low)])
            path.closeSubpath()
        }
    }

    /// The line, with a peak around one of the mountains.
    private func drawLine(in context: GraphicsContext) {
        let half = plan.slope * rise, low = plan.low
        let peak = [
            CGPoint(x: around - half, y: low), CGPoint(x: around, y: low - rise), CGPoint(x: around + half, y: low),
        ]
        let path = Path { path in
            path.addLines(
                [CGPoint(x: 0, y: low)] + (rise > 0 ? peak : []) + [CGPoint(x: plan.size.width, y: low)]
            )
        }
        var line = context
        line.opacity = plan.hasWords ? 1 : 0.8
        let thick = plan.hasWords ? MountainLine.line : MountainLine.smallLine
        let style = StrokeStyle(lineWidth: thick, lineJoin: .miter, miterLimit: 100)
        line.stroke(path, with: .color(palette.accentPrimary), style: style)
    }

    /// The number of the highest one, or the name and the number of the one that somebody points at.
    private func drawWhatItIs(_ now: [CGFloat], at middles: [CGFloat], in context: GraphicsContext) {
        guard let best = plan.highs.indices.max(by: { plan.highs[$0] < plan.highs[$1] }) else { return }
        let wide = plan.size.width
        let number = context.resolve(
            Text(written[chosen ?? best]).font(.nockerl(.bodyMedium)).foregroundColor(palette.onCard)
        )
        let size = number.measure(in: plan.size)
        guard let chosen else {
            // A month without anything has no highest one.
            guard plan.highs[best] > 0 else { return }
            let left = within(middles[best], size.width, wide)
            let y = plan.low - now[best] * risen - Self.aboveTip
            context.draw(number, at: CGPoint(x: left, y: y), anchor: .leading)
            return
        }
        let before = NockerlSpace.space1 + NockerlSpace.space05
        let name = context.resolve(small(names[chosen]))
        let nameWide = max(0, min(name.measure(in: plan.size).width, wide - size.width - before))
        let left = within(around, nameWide + before + size.width, wide)
        draw(name, from: left, wide: nameWide, middle: Self.atTheTop + 0.5, in: context)
        context.draw(number, at: CGPoint(x: left + nameWide + before, y: Self.atTheTop), anchor: .leading)
    }

    /// As many names as have room. The first one begins with the line, and the last one ends with it.
    private func drawNames(at middles: [CGFloat], in context: GraphicsContext) {
        let wide = plan.size.width
        let there = MountainLine.namesThere(many: names.count, wide: wide)
        let words = there.map { context.resolve(small(names[$0])) }
        let widths = words.map { $0.measure(in: CGSize(width: CGFloat.infinity, height: plan.size.height)).width }
        let shown = MountainLine.namesWithRoom(there, widths: widths, middles: plan.middles, wide: wide)
        // When the first and the last one don't fit beside each other, both end sooner.
        let ends = (widths.first ?? 0) + (there.count > 1 ? widths.last ?? 0 : 0)
        let part = min(1, max(0, wide - NockerlSpace.space3) / max(1, ends))
        let middle = plan.low + 2 + NockerlSpace.space2 + MountainLine.nameHigh / 2
        for (at, i) in there.enumerated() where shown.contains(i) {
            let isLast = at > 0 && at == there.count - 1
            let own = at == 0 || isLast ? widths[at] * part : widths[at]
            let left = isLast ? wide - own : there.count == 1 || at > 0 ? middles[i] - own / 2 : 0
            draw(words[at], from: left, wide: own, middle: middle, in: context)
        }
    }

    private func small(_ words: String) -> Text {
        Text(words)
            .font(.nockerl(size: NockerlFontSize.size12, weight: .nockerlLabel))
            .foregroundColor(palette.onCardMuted)
    }

    /// Words in one line. When they have less room than they need, they end sooner.
    private func draw(
        _ words: GraphicsContext.ResolvedText, from left: CGFloat, wide: CGFloat, middle: CGFloat,
        in context: GraphicsContext
    ) {
        if words.measure(in: CGSize(width: CGFloat.infinity, height: plan.size.height)).width <= wide + 0.01 {
            context.draw(words, at: CGPoint(x: left, y: middle), anchor: .leading)
        } else {
            let high = MountainLine.nameHigh
            context.draw(words, in: CGRect(x: left, y: middle - high / 2, width: wide, height: high))
        }
    }

    /// Where something begins that stands around a middle, and never beyond an end of the line.
    private func within(_ middle: CGFloat, _ own: CGFloat, _ wide: CGFloat) -> CGFloat {
        max(0, min(middle - own / 2, wide - own))
    }

    /// The middle of the number above the tip of the highest one: a line of words is 20 high and ends 5 above it.
    private static let aboveTip: CGFloat = 15
    /// The middle of the words that say which one it is.
    private static let atTheTop: CGFloat = 9
}
