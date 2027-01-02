// NockerlGroundChoice: picks one of the eight geometric grounds in settings.
//
// One frame is cut into eight slanted strips by straight lines. The chosen strip opens wider (or
// taller in a narrow place), wears a cyan edge around its cut shape, and turns its name cyan.
// Every strip draws its own live ground at half scale (`zoom: 0.5`) on the shared clock.
//
// Switches between stacked strips and side-by-side strips by its own width (560 pt), never the
// window width. Behaves as a radio group for VoiceOver and the keyboard (arrows, Home, End).

import SwiftUI

/// Picks one of the eight geometric grounds. Shows all eight live in one frame cut by straight
/// lines; the chosen strip opens with a cyan edge and a cyan name.
public struct NockerlGroundChoice: View {
    @Binding private var selection: NockerlGround
    private let label: String

    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @FocusState private var isFocused: Bool
    @State private var measuredWidth: CGFloat = 0

    // Structural geometry matching the web component.
    static let cutStack: CGFloat = 22
    static let cutRow: CGFloat = 30
    static let stripGap: CGFloat = 3
    static let stripThin: CGFloat = 58
    static let stripOpen: CGFloat = 168
    static let rowHigh: CGFloat = 220
    static let rowMinWidth: CGFloat = 560
    static let selectedFlexGrow: CGFloat = 2.7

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

    public var body: some View {
        let palette = NockerlPalette.resolve(colorScheme)
        keyboardGroup(palette)
    }

    @ViewBuilder
    private func keyboardGroup(_ palette: NockerlPalette) -> some View {
        let group = layoutBody(palette)
            .nockerlFocusable()
            .focused($isFocused)
            .accessibilityElement(children: .contain)
            .accessibilityLabel(label)

        if #available(macOS 14.0, iOS 17.0, *) {
            group
                .focusEffectDisabled()
                .onKeyPress(.leftArrow) { move(-1); return .handled }
                .onKeyPress(.rightArrow) { move(1); return .handled }
                .onKeyPress(.upArrow) { move(-1); return .handled }
                .onKeyPress(.downArrow) { move(1); return .handled }
                .onKeyPress(.home) { selection = NockerlGround.allCases.first ?? .plates; return .handled }
                .onKeyPress(.end) { selection = NockerlGround.allCases.last ?? .ribbons; return .handled }
                .onKeyPress(.space) { return .handled }
        } else {
            group
        }
    }

    @ViewBuilder
    private func layoutBody(_ palette: NockerlPalette) -> some View {
        if #available(macOS 13.0, iOS 16.0, *) {
            GroundChoiceLayout(selectedIndex: selectedIndex) {
                ForEach(Array(NockerlGround.allCases.enumerated()), id: \.element.id) { index, ground in
                    GroundChoiceStrip(
                        ground: ground,
                        index: index,
                        count: NockerlGround.allCases.count,
                        isSelected: ground == selection,
                        isGroupFocused: isFocused,
                        palette: palette,
                        reduceMotion: reduceMotion,
                        overrideContainerWidth: measuredWidth > 0 ? measuredWidth : nil
                    ) {
                        selection = ground
                    }
                }
            }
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
                GroundChoiceStrip(
                    ground: ground,
                    index: index,
                    count: NockerlGround.allCases.count,
                    isSelected: ground == selection,
                    isGroupFocused: isFocused,
                    palette: palette,
                    reduceMotion: reduceMotion,
                    overrideIsRow: isRow,
                    overrideContainerWidth: width
                ) {
                    selection = ground
                }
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

    private func move(_ step: Int) {
        selection = Self.nextGround(from: selection, step: step)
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
        let isRow = containerWidth >= rowMinWidth
        var frames: [CGRect] = []
        frames.reserveCapacity(count)

        if isRow {
            let overlap = cutRow - stripGap
            let totalWidth = containerWidth + CGFloat(count - 1) * overlap
            let totalWeight = CGFloat(count - 1) + selectedFlexGrow
            var x: CGFloat = 0
            for i in 0..<count {
                let weight: CGFloat = i == selectedIndex ? selectedFlexGrow : 1.0
                let w = totalWidth * (weight / totalWeight)
                frames.append(CGRect(x: x, y: 0, width: w, height: rowHigh))
                x += w - overlap
            }
        } else {
            let overlap = cutStack - stripGap
            var y: CGFloat = 0
            for i in 0..<count {
                let h = (i == selectedIndex ? stripOpen : stripThin) + cutStack
                frames.append(CGRect(x: 0, y: y, width: containerWidth, height: h))
                y += h - overlap
            }
        }
        return frames
    }
}

// MARK: - Strip position & polygon shape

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

// MARK: - Single strip view

private struct GroundChoiceStrip: View {
    let ground: NockerlGround
    let index: Int
    let count: Int
    let isSelected: Bool
    let isGroupFocused: Bool
    let palette: NockerlPalette
    let reduceMotion: Bool
    var overrideIsRow: Bool? = nil
    var overrideContainerWidth: CGFloat? = nil
    let onSelect: () -> Void

    private var position: StripPosition {
        if index == 0 { return .first }
        if index == count - 1 { return .last }
        return .middle
    }

    private var showFocusRing: Bool { isGroupFocused && isSelected }

    private var ringInset: CGFloat {
        if showFocusRing {
            return NockerlSpace.space1 + NockerlSpace.space05
        }
        if isSelected {
            return NockerlSpace.space05
        }
        return NockerlSpace.space0
    }

    var body: some View {
        GeometryReader { geo in
            let w = geo.size.width
            let h = geo.size.height
            let isRow = overrideIsRow ?? (abs(h - NockerlGroundChoice.rowHigh) < 1.0 && w > 0)
            let cut = isRow ? NockerlGroundChoice.cutRow : NockerlGroundChoice.cutStack
            let outerShape = NockerlGroundChoice.stripShape(at: index, isRow: isRow)
            let innerShape = NockerlGroundChoice.stripShape(at: index, isRow: isRow, inset: ringInset)
            let logicalSize = fixedGroundSize(isRow: isRow, stripWidth: w)

            ZStack(alignment: .bottomLeading) {
                // Outer polygon carries the cyan selection edge (and focus ring when focused).
                if showFocusRing {
                    outerShape.fill(palette.accentPrimary)
                    GroundStripShape(
                        isRow: isRow,
                        position: position,
                        cut: cut,
                        inset: NockerlSpace.space05,
                        cornerRadius: NockerlRadius.control
                    )
                    .fill(palette.canvas)
                    GroundStripShape(
                        isRow: isRow,
                        position: position,
                        cut: cut,
                        inset: NockerlSpace.space1,
                        cornerRadius: NockerlRadius.control
                    )
                    .fill(palette.accentPrimary)
                } else if isSelected {
                    outerShape.fill(palette.accentPrimary)
                }

                // Inner clipped ground + name.
                innerContent(
                    isRow: isRow,
                    cut: cut,
                    stripWidth: w,
                    stripHeight: h,
                    logicalSize: logicalSize,
                    innerShape: innerShape
                )
            }
            .clipShape(outerShape)
            .nockerlOnPress(in: outerShape, onSelect)
            .accessibilityLabel(ground.name)
            .accessibilityAddTraits(isSelected ? [.isSelected] : [])
        }
    }

    private func fixedGroundSize(isRow: Bool, stripWidth: CGFloat) -> CGSize {
        if isRow {
            let containerW: CGFloat
            if let measured = overrideContainerWidth, measured > 0 {
                containerW = measured
            } else {
                // Pass-1 fallback (e.g. ImageRenderer before preference change): subtract the
                // 7 strip overlaps (cutRow - stripGap) so the width matches the real container width.
                let totalWeight = CGFloat(count - 1) + NockerlGroundChoice.selectedFlexGrow
                let weight: CGFloat = isSelected ? NockerlGroundChoice.selectedFlexGrow : 1.0
                let overlapSum = CGFloat(count - 1) * (NockerlGroundChoice.cutRow - NockerlGroundChoice.stripGap)
                containerW = max(NockerlGroundChoice.rowMinWidth, stripWidth * (totalWeight / weight) - overlapSum)
            }
            return NockerlGroundChoice.stripGroundSize(containerWidth: containerW)
        } else {
            let containerW = (overrideContainerWidth ?? 0) > 0 ? overrideContainerWidth! : stripWidth
            return CGSize(
                width: max(120, containerW),
                height: NockerlGroundChoice.stripOpen + NockerlGroundChoice.cutStack
            )
        }
    }

    @ViewBuilder
    private func innerContent(
        isRow: Bool,
        cut: CGFloat,
        stripWidth: CGFloat,
        stripHeight: CGFloat,
        logicalSize: CGSize,
        innerShape: GroundStripShape
    ) -> some View {
        let innerW = max(1, stripWidth - ringInset * 2)
        let innerH = max(1, stripHeight - ringInset * 2)

        #if os(macOS)
        let clip = makeClipSpec(
            innerShape: innerShape,
            innerRect: CGRect(x: 0, y: 0, width: innerW, height: innerH)
        )
        let groundView = GroundSurface(
            explicitGround: ground,
            paused: false,
            zoom: 0.5,
            fixedLogicalSize: logicalSize,
            clipSpec: clip
        )
        #else
        let groundView = GroundSurface(
            explicitGround: ground,
            paused: false,
            zoom: 0.5,
            fixedLogicalSize: logicalSize
        )
        #endif

        groundView
            .frame(width: innerW, height: innerH)
            .nockerlDrawnOver(.bottomLeading) {
                labelView(isRow: isRow, cut: cut, innerWidth: innerW)
            }
            .clipShape(
                GroundStripShape(
                    isRow: isRow,
                    position: position,
                    cut: cut,
                    inset: 0,
                    cornerRadius: max(0, NockerlRadius.control - ringInset)
                )
            )
            .padding(ringInset)
    }

    #if os(macOS)
    private func makeClipSpec(innerShape: GroundStripShape, innerRect: CGRect) -> GroundClipSpec {
        let localShape = GroundStripShape(
            isRow: innerShape.isRow,
            position: innerShape.position,
            cut: innerShape.cut,
            inset: 0,
            cornerRadius: max(0, NockerlRadius.control - ringInset)
        )
        let (p0, p1, p2, p3) = localShape.vertices(in: innerRect)
        let flags = localShape.roundFlags()
        return GroundClipSpec.quad(
            p0, p1, p2, p3,
            rect: innerRect,
            cornerRadius: max(0, NockerlRadius.control - ringInset),
            roundTL: flags.tl, roundTR: flags.tr, roundBR: flags.br, roundBL: flags.bl
        )
    }
    #endif

    @ViewBuilder
    private func labelView(isRow: Bool, cut: CGFloat, innerWidth: CGFloat) -> some View {
        let textColor = isSelected ? palette.accentPrimary : palette.onCanvas
        if isRow {
            if isSelected {
                Text(ground.name)
                    .font(.nockerl(size: NockerlFontSize.size28, weight: .ultraLight))
                    .foregroundColor(textColor)
                    .lineLimit(1)
                    .fixedSize()
                    .offset(
                        x: NockerlSpace.space4 + NockerlSpace.space05,
                        y: -(NockerlSpace.space4 - NockerlSpace.space05)
                    )
            } else {
                // Unselected strip in row mode: name runs parallel to the slanted cut.
                let angle = Angle(radians: atan2(Double(cut), Double(NockerlGroundChoice.rowHigh)) - .pi / 2.0)
                let startX = innerWidth / 2.0 - cut / 2.0 + NockerlSpace.space2 + NockerlSpace.spacePx
                Text(ground.name)
                    .font(.nockerl(size: NockerlFontSize.size20, weight: .ultraLight))
                    .foregroundColor(textColor)
                    .lineLimit(1)
                    .fixedSize()
                    .rotationEffect(angle, anchor: .bottomLeading)
                    .offset(
                        x: startX,
                        y: -(NockerlSpace.space4 - NockerlSpace.space05)
                    )
            }
        } else {
            let bottomPad: CGFloat = isSelected
                ? (NockerlSpace.space6 - NockerlSpace.space05)
                : (position == .last ? (NockerlSpace.space4 + NockerlSpace.space05) : (NockerlSpace.space4 - NockerlSpace.spacePx))
            Text(ground.name)
                .font(.nockerl(size: isSelected ? NockerlFontSize.size28 : NockerlFontSize.size20, weight: .ultraLight))
                .foregroundColor(textColor)
                .lineLimit(1)
                .fixedSize()
                .offset(x: NockerlSpace.space4, y: -bottomPad)
        }
    }
}

// MARK: - Synchronous pass-1 Layout (macOS 13+, iOS 16+)

@available(macOS 13.0, iOS 16.0, *)
private struct GroundChoiceLayout: Layout {
    let selectedIndex: Int

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? 360
        let height = width >= NockerlGroundChoice.rowMinWidth
            ? NockerlGroundChoice.rowHigh
            : NockerlGroundChoice.stackedTotalHeight
        return CGSize(width: width, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let frames = NockerlGroundChoice.stripFrames(containerWidth: bounds.width, selectedIndex: selectedIndex)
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
