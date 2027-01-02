// NockerlGroundChoice: picks one of the eight geometric grounds in settings.
//
// One frame is cut into eight slanted strips by straight lines. The chosen strip opens wider (or
// taller in a narrow place), wears a cyan edge around its cut shape, and turns its name cyan.
// Every strip draws its own live ground at half scale (`zoom: 0.5`) on the shared clock.
//
// Switches between stacked strips and side-by-side strips by its own width (560 pt), never the
// window width. Behaves as a radio group for VoiceOver and the keyboard (one Tab stop on the
// chosen strip, plus arrows, Home, and End).

import SwiftUI

/// Picks one of the eight geometric grounds. Shows all eight live in one frame cut by straight
/// lines; the chosen strip opens with a cyan edge and a cyan name.
public struct NockerlGroundChoice: View {
    @Binding private var selection: NockerlGround
    private let label: String

    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @FocusState private var isFocused: Bool
    @StateObject private var keyboardFocus = NockerlKeyboardFocus()
    @State private var measuredWidth: CGFloat = 0

    // Structural geometry matching the web and Android components.
    static let cutStack: CGFloat = 22
    static let cutRow: CGFloat = 30
    static let stripGap: CGFloat = 3
    static let stripThin: CGFloat = 58
    static let stripOpen: CGFloat = 168
    static let rowHigh: CGFloat = 220
    static let rowMinWidth: CGFloat = 560
    static let selectedFlexGrow: CGFloat = 2.7
    static let rowOpenMin: CGFloat = 230

    /// Creates the ground picker.
    /// - Parameters:
    ///   - selection: Binding to the chosen ``NockerlGround``.
    ///   - label: Accessible name for the radio group. Defaults to `"Background"`.
    public init(selection: Binding<NockerlGround>, label: String = "Background") {
        self._selection = selection
        self.label = label
    }

    /// Computes the next ground when stepping by `delta` (+1 / -1) with wrap-around.
    static func nextGround(from current: NockerlGround, step: Int) -> NockerlGround {
        let all = NockerlGround.allCases
        let count = all.count
        let idx = all.firstIndex(of: current) ?? 0
        return all[((idx + step) % count + count) % count]
    }

    /// Total stacked height of all eight strips (7 collapsed + 1 open, overlapping by cut - gap).
    static var stackedTotalHeight: CGFloat {
        let count = CGFloat(NockerlGround.allCases.count)
        return (count - 1) * (stripThin + cutStack) + (stripOpen + cutStack)
            + (count - 1) * (stripGap - cutStack)
    }

    /// Flex weight of the open strip in row mode: `2.7` from 638 pt on, and large enough below that
    /// for the open strip to hold at least `rowOpenMin` (230 pt) so the longest name clears the cut.
    static func rowOpenGrow(for containerWidth: CGFloat) -> CGFloat {
        let closed = CGFloat(NockerlGround.allCases.count - 1)
        let overlap = cutRow - stripGap
        let totalSpan = containerWidth + closed * overlap
        let denom = max(1, totalSpan - rowOpenMin)
        return max(selectedFlexGrow, closed * rowOpenMin / denom)
    }

    /// Width of the open strip in row mode for `containerWidth`.
    static func openStripWidth(for containerWidth: CGFloat) -> CGFloat {
        let closed = CGFloat(NockerlGround.allCases.count - 1)
        let totalSpan = containerWidth + closed * (cutRow - stripGap)
        let grow = rowOpenGrow(for: containerWidth)
        return totalSpan * (grow / (closed + grow))
    }

    /// Width of each closed strip in row mode for `containerWidth`.
    static func closedStripWidth(for containerWidth: CGFloat) -> CGFloat {
        let closed = CGFloat(NockerlGround.allCases.count - 1)
        let totalSpan = containerWidth + closed * (cutRow - stripGap)
        let grow = rowOpenGrow(for: containerWidth)
        return totalSpan / (closed + grow)
    }

    private var baseColor: Color {
        colorScheme == .dark ? NockerlDarkColors.surfaceFacetBase : NockerlLightColors.surfaceFacetBase
    }

    public var body: some View {
        let palette = NockerlPalette.resolve(colorScheme)
        keyboardGroup(palette)
    }

    @ViewBuilder
    private func keyboardGroup(_ palette: NockerlPalette) -> some View {
        let group = layoutBody(palette)
            .overlay(alignment: .topLeading) { chosenOne }
            .accessibilityElement(children: .contain)
            .accessibilityLabel(label)
            .onChange(of: isFocused) { now in
                keyboardFocus.update(isFocused: now)
            }

        if #available(macOS 14.0, iOS 17.0, *) {
            group
                .onKeyPress(.leftArrow) { moveByKey(-1); return .handled }
                .onKeyPress(.rightArrow) { moveByKey(1); return .handled }
                .onKeyPress(.upArrow) { moveByKey(-1); return .handled }
                .onKeyPress(.downArrow) { moveByKey(1); return .handled }
                .onKeyPress(.home) { selectByKey(NockerlGround.allCases.first ?? .plates); return .handled }
                .onKeyPress(.end) { selectByKey(NockerlGround.allCases.last ?? .ribbons); return .handled }
                .onKeyPress(.space) { keyboardFocus.noteKeyboard(); return .handled }
        } else {
            group
        }
    }

    /// The keyboard and VoiceOver, at the strip that is open.
    private var chosenOne: some View {
        let strip = Self.stripFrames(containerWidth: max(1, measuredWidth), selectedIndex: selectedIndex)[selectedIndex]
        return NockerlChosenInGroup(
            name: selection.name, isSelected: true, index: selectedIndex, focused: $isFocused
        ) { selectByPointer(selection) }
        .frame(width: strip.width, height: strip.height)
        .offset(x: strip.minX, y: strip.minY)
    }

    @ViewBuilder
    private func stripView(index: Int, ground: NockerlGround, palette: NockerlPalette, overrideIsRow: Bool? = nil, overrideWidth: CGFloat? = nil) -> some View {
        let isSelected = ground == selection
        GroundChoiceStrip(
            ground: ground,
            index: index,
            count: NockerlGround.allCases.count,
            isSelected: isSelected,
            showFocusRing: keyboardFocus.isVisible && isSelected,
            palette: palette,
            baseColor: baseColor,
            overrideIsRow: overrideIsRow,
            overrideContainerWidth: overrideWidth
        ) {
            selectByPointer(ground)
        }
    }

    @ViewBuilder
    private func layoutBody(_ palette: NockerlPalette) -> some View {
        let count = NockerlGround.allCases.count
        let targetWeights = (0..<count).map { $0 == selectedIndex ? CGFloat(1) : CGFloat(0) }

        if #available(macOS 13.0, iOS 16.0, *) {
            GroundChoiceAnimatedStrips(
                openWeights: targetWeights,
                selection: selection,
                showFocusRing: keyboardFocus.isVisible,
                palette: palette,
                baseColor: baseColor,
                measuredWidth: measuredWidth,
                onSelect: { selectByPointer($0) }
            )
            .background(
                GeometryReader { geo in
                    Color.clear.preference(key: GroundChoiceWidthKey.self, value: geo.size.width)
                }
            )
            .onPreferenceChange(GroundChoiceWidthKey.self) { nextWidth in
                if abs(nextWidth - measuredWidth) > 0.5 {
                    measuredWidth = nextWidth
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: NockerlRadius.control, style: .continuous))
            .animation(
                reduceMotion ? nil : .nockerlStandard(NockerlMotionDuration.slow),
                value: selection
            )
        } else {
            fallbackLayout(palette)
        }
    }

    /// macOS 12 / iOS 15 layout path using a width preference.
    private func fallbackLayout(_ palette: NockerlPalette) -> some View {
        let width = max(1, measuredWidth)
        let isRow = width >= Self.rowMinWidth
        let totalHeight = isRow ? Self.rowHigh : Self.stackedTotalHeight
        let frames = Self.stripFrames(containerWidth: width, selectedIndex: selectedIndex)

        return ZStack(alignment: .topLeading) {
            ForEach(Array(NockerlGround.allCases.enumerated()), id: \.element.id) { index, ground in
                let rect = frames[index]
                stripView(
                    index: index,
                    ground: ground,
                    palette: palette,
                    overrideIsRow: isRow,
                    overrideWidth: width
                )
                .frame(width: rect.width, height: rect.height)
                .offset(x: rect.minX, y: rect.minY)
            }
        }
        .frame(maxWidth: .infinity)
        .frame(height: totalHeight)
        .background(
            GeometryReader { geo in
                Color.clear.preference(key: GroundChoiceWidthKey.self, value: geo.size.width)
            }
        )
        .onPreferenceChange(GroundChoiceWidthKey.self) { nextWidth in
            if abs(nextWidth - measuredWidth) > 0.5 {
                measuredWidth = nextWidth
            }
        }
        .clipShape(RoundedRectangle(cornerRadius: NockerlRadius.control, style: .continuous))
        .animation(
            reduceMotion ? nil : .nockerlStandard(NockerlMotionDuration.slow),
            value: selection
        )
    }

    private var selectedIndex: Int {
        NockerlGround.allCases.firstIndex(of: selection) ?? 0
    }

    private func moveByKey(_ step: Int) {
        selectByKey(Self.nextGround(from: selection, step: step))
    }

    private func selectByKey(_ next: NockerlGround) {
        keyboardFocus.noteKeyboard()
        selection = next
    }

    private func selectByPointer(_ next: NockerlGround) {
        keyboardFocus.notePointer()
        selection = next
        isFocused = true
    }

    /// Fixed logical ground size inside each strip for a given container width. Stays constant
    /// while a strip opens or closes so the pattern never flows during the 320 ms transition.
    static func stripGroundSize(containerWidth: CGFloat) -> CGSize {
        if containerWidth >= rowMinWidth {
            return CGSize(width: containerWidth * 0.46, height: rowHigh)
        } else {
            return CGSize(width: containerWidth, height: stripOpen + cutStack)
        }
    }

    /// Exact slanted polygon shape for strip `index`, used both to clip the strip and as its
    /// hit area in `nockerlOnPress(in:)`.
    static func stripShape(at index: Int, isRow: Bool, inset: CGFloat = 0) -> GroundStripShape {
        let count = NockerlGround.allCases.count
        let position: StripPosition = index == 0 ? .first : (index == count - 1 ? .last : .middle)
        return GroundStripShape(
            isRow: isRow,
            position: position,
            cut: isRow ? cutRow : cutStack,
            inset: inset,
            cornerRadius: NockerlRadius.control
        )
    }

    /// Computes exact overlapping frames for all eight strips inside `containerWidth`.
    static func stripFrames(containerWidth: CGFloat, selectedIndex: Int) -> [CGRect] {
        let count = NockerlGround.allCases.count
        let weights = (0..<count).map { $0 == selectedIndex ? CGFloat(1) : CGFloat(0) }
        return stripFrames(containerWidth: containerWidth, openWeights: weights)
    }

    /// Computes exact overlapping frames for all eight strips given per-strip open weights in `0...1`.
    static func stripFrames(containerWidth: CGFloat, openWeights: [CGFloat]) -> [CGRect] {
        let count = NockerlGround.allCases.count
        let isRow = containerWidth >= rowMinWidth
        var frames: [CGRect] = []
        frames.reserveCapacity(count)

        if isRow {
            let overlap = cutRow - stripGap
            let totalWidth = containerWidth + CGFloat(count - 1) * overlap
            let grow = rowOpenGrow(for: containerWidth)
            let weights: [CGFloat] = (0..<count).map { i in
                let t = i < openWeights.count ? max(0, min(1, openWeights[i])) : 0
                return 1.0 + (grow - 1.0) * t
            }
            let totalWeight = max(1, weights.reduce(0, +))
            var x: CGFloat = 0
            for i in 0..<count {
                let w = totalWidth * (weights[i] / totalWeight)
                frames.append(CGRect(x: x, y: 0, width: w, height: rowHigh))
                x += w - overlap
            }
        } else {
            let overlap = cutStack - stripGap
            var y: CGFloat = 0
            for i in 0..<count {
                let t = i < openWeights.count ? max(0, min(1, openWeights[i])) : 0
                let h = stripThin + (stripOpen - stripThin) * t + cutStack
                frames.append(CGRect(x: 0, y: y, width: containerWidth, height: h))
                y += h - overlap
            }
        }
        return frames
    }
}

// MARK: - Strip position, polygon shape, and annular ring

enum StripPosition {
    case first
    case middle
    case last
}

/// Slanted parallelogram (with rounded outer corners on the first and last strip) matching the
/// `clip-path: polygon(...)` geometry of the web ground choice.
struct GroundStripShape: Shape {
    let isRow: Bool
    let position: StripPosition
    let cut: CGFloat
    let inset: CGFloat
    let cornerRadius: CGFloat

    /// Four clockwise vertices of this polygon inside `rect` (after applying `inset`).
    func vertices(in rect: CGRect) -> (CGPoint, CGPoint, CGPoint, CGPoint) {
        let r = rect.insetBy(dx: inset, dy: inset)
        if isRow {
            let p0 = CGPoint(x: position == .first ? r.minX : r.minX + cut, y: r.minY)
            let p1 = CGPoint(x: r.maxX, y: r.minY)
            let p2 = CGPoint(x: position == .last ? r.maxX : r.maxX - cut, y: r.maxY)
            let p3 = CGPoint(x: r.minX, y: r.maxY)
            return (p0, p1, p2, p3)
        } else {
            let p0 = CGPoint(x: r.minX, y: position == .first ? r.minY : r.minY + cut)
            let p1 = CGPoint(x: r.maxX, y: r.minY)
            let p2 = CGPoint(x: r.maxX, y: position == .last ? r.maxY : r.maxY - cut)
            let p3 = CGPoint(x: r.minX, y: r.maxY)
            return (p0, p1, p2, p3)
        }
    }

    func roundFlags() -> (tl: Bool, tr: Bool, br: Bool, bl: Bool) {
        if isRow {
            return (
                tl: position == .first,
                tr: position == .last,
                br: position == .last,
                bl: position == .first
            )
        } else {
            return (
                tl: position == .first,
                tr: position == .first,
                br: position == .last,
                bl: position == .last
            )
        }
    }

    func path(in rect: CGRect) -> Path {
        let r = rect.insetBy(dx: inset, dy: inset)
        guard r.width > 0, r.height > 0 else { return Path() }
        let (p0, p1, p2, p3) = vertices(in: rect)
        let flags = roundFlags()
        let rad = max(0, min(cornerRadius - inset, min(r.width, r.height) / 2))

        var path = Path()
        let pts = [p0, p1, p2, p3]
        let rounded = [flags.tl, flags.tr, flags.br, flags.bl]
        let midStart = CGPoint(x: (p3.x + p0.x) / 2, y: (p3.y + p0.y) / 2)
        path.move(to: midStart)
        for i in 0..<4 {
            let cur = pts[i]
            let next = pts[(i + 1) % 4]
            if rounded[i] && rad > 0 {
                path.addArc(tangent1End: cur, tangent2End: next, radius: rad)
            } else {
                path.addLine(to: cur)
            }
        }
        path.closeSubpath()
        return path
    }
}

/// Hollow band between `outerInset` and `innerInset` of a strip polygon, filled with even-odd
/// winding so it draws cleanly over the ground without ever painting a solid block underneath.
private struct GroundStripRing: Shape {
    let isRow: Bool
    let position: StripPosition
    let cut: CGFloat
    let outerInset: CGFloat
    let innerInset: CGFloat
    let cornerRadius: CGFloat

    func path(in rect: CGRect) -> Path {
        var path = GroundStripShape(
            isRow: isRow, position: position, cut: cut, inset: outerInset, cornerRadius: cornerRadius
        ).path(in: rect)
        path.addPath(
            GroundStripShape(
                isRow: isRow, position: position, cut: cut, inset: innerInset, cornerRadius: cornerRadius
            ).path(in: rect)
        )
        return path
    }
}

// MARK: - Single strip view

private struct GroundChoiceStrip: View {
    let ground: NockerlGround
    let index: Int
    let count: Int
    let isSelected: Bool
    var openProgress: CGFloat? = nil
    let showFocusRing: Bool
    let palette: NockerlPalette
    let baseColor: Color
    var overrideIsRow: Bool? = nil
    var overrideContainerWidth: CGFloat? = nil
    let onSelect: () -> Void

    private var position: StripPosition {
        if index == 0 { return .first }
        if index == count - 1 { return .last }
        return .middle
    }

    var body: some View {
        GeometryReader { geo in
            let w = geo.size.width
            let h = geo.size.height
            let isRow = overrideIsRow ?? (abs(h - NockerlGroundChoice.rowHigh) < 1.0 && w > 0)
            let cut = isRow ? NockerlGroundChoice.cutRow : NockerlGroundChoice.cutStack
            let containerW = resolvedContainerWidth(isRow: isRow, stripWidth: w)
            let logicalSize = NockerlGroundChoice.stripGroundSize(containerWidth: containerW)
            let surfaceSize = fixedSurfaceSize(isRow: isRow, containerWidth: containerW)
            let closedWidth = NockerlGroundChoice.closedStripWidth(for: containerW)
            let outerShape = NockerlGroundChoice.stripShape(at: index, isRow: isRow)

            ZStack(alignment: .bottomLeading) {
                // Solid base tone behind the Metal surface so nothing bare or cyan ever flashes.
                outerShape.fill(baseColor)

                // Full open-strip size from the start: opening reveals more of the live surface
                // through the strip clip without resizing the Metal drawable on every frame.
                GroundSurface(
                    explicitGround: ground,
                    paused: false,
                    zoom: 0.5,
                    fixedLogicalSize: logicalSize
                )
                .frame(width: surfaceSize.width, height: surfaceSize.height)
                .frame(width: w, height: h, alignment: .topLeading)

                // One label that turns, grows, moves, and changes color over the same 320 ms.
                GroundChoiceLabel(
                    name: ground.name,
                    isRow: isRow,
                    position: position,
                    cut: cut,
                    closedWidth: closedWidth,
                    openColor: palette.accentPrimary,
                    closedColor: palette.onCanvas,
                    openProgress: openProgress ?? (isSelected ? 1 : 0)
                )
            }
            .frame(width: w, height: h, alignment: .bottomLeading)
            .clipShape(outerShape)
            .nockerlDrawnOver {
                ringOverlay(isRow: isRow, cut: cut)
            }
            .nockerlOnPress(in: outerShape, onSelect)
            .accessibilityLabel(ground.name)
            .nockerlPlaceInGroup(index)
            // `NockerlChosenInGroup` says the chosen one.
            .accessibilityHidden(isSelected)
        }
    }

    private func resolvedContainerWidth(isRow: Bool, stripWidth: CGFloat) -> CGFloat {
        if let measured = overrideContainerWidth, measured > 0 {
            return measured
        }
        if isRow {
            let totalWeight = CGFloat(count - 1) + NockerlGroundChoice.selectedFlexGrow
            let weight: CGFloat = isSelected ? NockerlGroundChoice.selectedFlexGrow : 1.0
            let overlapSum = CGFloat(count - 1) * (NockerlGroundChoice.cutRow - NockerlGroundChoice.stripGap)
            return max(NockerlGroundChoice.rowMinWidth, stripWidth * (totalWeight / weight) - overlapSum)
        }
        return max(120, stripWidth)
    }

    /// Fixed Metal surface frame large enough for an open strip at `containerWidth`, so selecting a
    /// strip never resizes the backing drawable.
    private func fixedSurfaceSize(isRow: Bool, containerWidth: CGFloat) -> CGSize {
        if isRow {
            return CGSize(
                width: ceil(NockerlGroundChoice.openStripWidth(for: containerWidth)),
                height: NockerlGroundChoice.rowHigh
            )
        } else {
            return CGSize(
                width: max(1, containerWidth),
                height: NockerlGroundChoice.stripOpen + NockerlGroundChoice.cutStack
            )
        }
    }

    @ViewBuilder
    private func ringOverlay(isRow: Bool, cut: CGFloat) -> some View {
        let step1 = NockerlSpace.space05
        let step2 = NockerlSpace.space1
        let step3 = NockerlSpace.space1 + NockerlSpace.space05

        // Always keep the ring shapes in the tree so they track the live strip bounds during the
        // 320 ms opening instead of being inserted at the final width by a transition.
        ZStack {
            GroundStripRing(
                isRow: isRow, position: position, cut: cut,
                outerInset: 0, innerInset: step1, cornerRadius: NockerlRadius.control
            )
            .fill(palette.accentPrimary, style: FillStyle(eoFill: true))
            .opacity(isSelected || showFocusRing ? 1 : 0)

            GroundStripRing(
                isRow: isRow, position: position, cut: cut,
                outerInset: step1, innerInset: step2, cornerRadius: NockerlRadius.control
            )
            .fill(palette.canvas, style: FillStyle(eoFill: true))
            .opacity(showFocusRing ? 1 : 0)

            GroundStripRing(
                isRow: isRow, position: position, cut: cut,
                outerInset: step2, innerInset: step3, cornerRadius: NockerlRadius.control
            )
            .fill(palette.accentPrimary, style: FillStyle(eoFill: true))
            .opacity(showFocusRing && isSelected ? 1 : 0)
        }
    }
}

/// Single strip name that smoothly interpolates size, angle, position, and color over the opening
/// transition instead of cross-fading two separate `Text` views.
private struct GroundChoiceLabel: View, Animatable {
    let name: String
    let isRow: Bool
    let position: StripPosition
    let cut: CGFloat
    let closedWidth: CGFloat
    let openColor: Color
    let closedColor: Color
    var openProgress: CGFloat

    var animatableData: CGFloat {
        get { openProgress }
        set { openProgress = newValue }
    }

    private var blendedColor: Color {
        let t = Double(max(0, min(1, openProgress)))
        if t <= 0 { return closedColor }
        if t >= 1 { return openColor }
        guard let a = NockerlContrast.sRGBAComponents(of: closedColor),
              let b = NockerlContrast.sRGBAComponents(of: openColor) else {
            return t >= 0.5 ? openColor : closedColor
        }
        return Color(
            red: a.r + (b.r - a.r) * t,
            green: a.g + (b.g - a.g) * t,
            blue: a.b + (b.b - a.b) * t,
            opacity: a.a + (b.a - a.a) * t
        )
    }

    private func layoutMetrics(for t: CGFloat) -> (angle: Angle, x: CGFloat, y: CGFloat) {
        if isRow {
            let closedAngle = atan2(Double(cut), Double(NockerlGroundChoice.rowHigh)) - .pi / 2.0
            let angle = Angle(radians: closedAngle * (1.0 - Double(t)))
            let closedX = closedWidth / 2.0 - cut / 2.0 + NockerlSpace.space2 + NockerlSpace.spacePx
            let openX = NockerlSpace.space05 + NockerlSpace.space4 + NockerlSpace.space05
            let closedY = -(NockerlSpace.space4 - NockerlSpace.space05)
            let openY = -(NockerlSpace.space05 + NockerlSpace.space4 - NockerlSpace.space05)
            return (angle, closedX + (openX - closedX) * t, closedY + (openY - closedY) * t)
        } else {
            let closedX = NockerlSpace.space4
            let openX = NockerlSpace.space05 + NockerlSpace.space4
            let closedY: CGFloat = -(
                position == .last
                    ? (NockerlSpace.space4 + NockerlSpace.space05)
                    : (NockerlSpace.space4 - NockerlSpace.spacePx)
            )
            let openY = -(NockerlSpace.space05 + NockerlSpace.space6 - NockerlSpace.space05)
            return (.zero, closedX + (openX - closedX) * t, closedY + (openY - closedY) * t)
        }
    }

    var body: some View {
        let t = max(0, min(1, openProgress))
        let fontSize = NockerlFontSize.size20 + (NockerlFontSize.size28 - NockerlFontSize.size20) * t
        let m = layoutMetrics(for: t)

        Text(name)
            .font(.nockerl(size: fontSize, weight: .ultraLight))
            .foregroundColor(blendedColor)
            .lineLimit(1)
            .fixedSize()
            .rotationEffect(m.angle, anchor: .bottomLeading)
            .offset(x: m.x, y: m.y)
    }
}

// MARK: - Animatable strip container + synchronous pass-1 Layout (macOS 13+, iOS 16+)

@available(macOS 13.0, iOS 16.0, *)
private struct GroundChoiceAnimatedStrips: View, Animatable {
    var openWeights: [CGFloat]
    let selection: NockerlGround
    let showFocusRing: Bool
    let palette: NockerlPalette
    let baseColor: Color
    let measuredWidth: CGFloat
    let onSelect: (NockerlGround) -> Void

    typealias Four = AnimatablePair<AnimatablePair<CGFloat, CGFloat>, AnimatablePair<CGFloat, CGFloat>>
    var animatableData: AnimatablePair<Four, Four> {
        get {
            func at(_ i: Int) -> CGFloat { i < openWeights.count ? openWeights[i] : 0 }
            return AnimatablePair(
                AnimatablePair(AnimatablePair(at(0), at(1)), AnimatablePair(at(2), at(3))),
                AnimatablePair(AnimatablePair(at(4), at(5)), AnimatablePair(at(6), at(7)))
            )
        }
        set {
            openWeights = [
                newValue.first.first.first, newValue.first.first.second,
                newValue.first.second.first, newValue.first.second.second,
                newValue.second.first.first, newValue.second.first.second,
                newValue.second.second.first, newValue.second.second.second,
            ]
        }
    }

    var body: some View {
        GroundChoiceLayout(openWeights: openWeights) {
            ForEach(Array(NockerlGround.allCases.enumerated()), id: \.element.id) { index, ground in
                let isSelected = ground == selection
                let progress = index < openWeights.count ? openWeights[index] : (isSelected ? 1 : 0)
                GroundChoiceStrip(
                    ground: ground,
                    index: index,
                    count: NockerlGround.allCases.count,
                    isSelected: isSelected,
                    openProgress: progress,
                    showFocusRing: showFocusRing && isSelected,
                    palette: palette,
                    baseColor: baseColor,
                    overrideContainerWidth: measuredWidth > 0 ? measuredWidth : nil
                ) {
                    onSelect(ground)
                }
            }
        }
    }
}

@available(macOS 13.0, iOS 16.0, *)
private struct GroundChoiceLayout: Layout {
    let openWeights: [CGFloat]

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? 360
        let height = width >= NockerlGroundChoice.rowMinWidth
            ? NockerlGroundChoice.rowHigh
            : NockerlGroundChoice.stackedTotalHeight
        return CGSize(width: width, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let frames = NockerlGroundChoice.stripFrames(containerWidth: bounds.width, openWeights: openWeights)
        for (index, subview) in subviews.enumerated() where index < frames.count {
            let rect = frames[index]
            subview.place(
                at: CGPoint(x: bounds.minX + rect.minX, y: bounds.minY + rect.minY),
                anchor: .topLeading,
                proposal: ProposedViewSize(width: rect.width, height: rect.height)
            )
        }
    }
}

private struct GroundChoiceWidthKey: PreferenceKey {
    static var defaultValue: CGFloat { 0 }
    static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) {
        value = max(value, nextValue())
    }
}
