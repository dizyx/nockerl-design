// NockerlLogo: the logo of Nockerl, three peaks in three grays on a cyan line. The grays give
// it its depth, so it is never one flat color, and the line is part of it. The peaks overlap
// and are painted left → center → right.
//
// Nobody draws it here. The shapes are in `NockerlLogoDrawing`, which is made from the official
// drawing in `logos/app-icons`, like on every other platform.
//
// It is painted in code rather than loaded from the asset catalog, for two reasons: a menu bar
// needs it as a template image, and `tone` can force an ink that is not the one of the theme.

import SwiftUI

/// The kind of surface a logo stands ON, for one that does not follow the theme.
public enum NockerlLogoTone: Equatable {
    /// For a DARK surface: LIGHT ink.
    case onDark
    /// For a LIGHT surface: DARK ink.
    case onLight

    /// The theme whose surfaces are like this one.
    var colorScheme: ColorScheme {
        self == .onDark ? .dark : .light
    }

    /// The three grays of the peaks (left, center, right) on this surface.
    var ink: (Color, Color, Color) {
        switch self {
        case .onDark:
            return (
                NockerlDarkColors.coreLogoInverse,
                NockerlDarkColors.coreLogoInverseHi,
                NockerlDarkColors.coreLogoInverseLo
            )
        case .onLight:
            return (
                NockerlLightColors.coreLogoInk,
                NockerlLightColors.coreLogoInkHi,
                NockerlLightColors.coreLogoInkLo
            )
        }
    }

    /// The cyan of the line on this surface.
    var cyan: Color {
        NockerlPalette.resolve(colorScheme).accentPrimary
    }
}

/// The logo of Nockerl (see the file header). It follows the theme by itself; pass a [tone] for
/// a surface that does not.
public struct NockerlLogo: View {
    private let size: CGFloat
    private let tone: NockerlLogoTone?
    private let accessibilityLabel: String?

    /// Create the logo.
    /// - Parameters:
    ///   - size: the HEIGHT. The logo is a little wider than high, 72 to 56.
    ///   - tone: the kind of surface, or `nil` (default) to follow the theme.
    ///   - accessibilityLabel: the a11y name, or `nil` when a word beside it says it
    ///     (then the logo is decoration).
    public init(
        size: CGFloat = 24,
        tone: NockerlLogoTone? = nil,
        accessibilityLabel: String? = "Nockerl"
    ) {
        self.size = size
        self.tone = tone
        self.accessibilityLabel = accessibilityLabel
    }

    public var body: some View {
        LogoBody(size: size, tone: tone, accessibilityLabel: accessibilityLabel)
    }

    /// The width that belongs to a height.
    static func width(for size: CGFloat) -> CGFloat {
        size * NockerlLogoDrawing.box.width / NockerlLogoDrawing.box.height
    }

    private struct LogoBody: View {
        let size: CGFloat
        let tone: NockerlLogoTone?
        let accessibilityLabel: String?

        @Environment(\.colorScheme) private var colorScheme

        var body: some View {
            let surface = tone ?? (colorScheme == .dark ? .onDark : .onLight)
            let ink = surface.ink

            Canvas { context, canvasSize in
                let box = NockerlLogoDrawing.box
                context.scaleBy(x: canvasSize.width / box.width, y: canvasSize.height / box.height)
                context.translateBy(x: -box.minX, y: -box.minY)
                // left → center → right (paint order = depth order).
                for (corners, gray) in zip(NockerlLogoDrawing.peaks, [ink.0, ink.1, ink.2]) {
                    var peak = Path()
                    peak.addLines(corners)
                    peak.closeSubpath()
                    context.fill(peak, with: .color(gray))
                }
                var line = Path()
                line.move(to: NockerlLogoDrawing.line.from)
                line.addLine(to: NockerlLogoDrawing.line.to)
                context.stroke(
                    line,
                    with: .color(surface.cyan),
                    style: StrokeStyle(lineWidth: NockerlLogoDrawing.lineWidth, lineCap: .round)
                )
            }
            .frame(width: NockerlLogo.width(for: size), height: size)
            .accessibilityHidden(accessibilityLabel == nil)
            .accessibilityLabel(accessibilityLabel ?? "")
            .accessibilityAddTraits(.isImage)
        }
    }
}

#if os(macOS)
import AppKit

public extension NockerlLogo {
    /// The logo as a **template** `NSImage` for AppKit status-item hosts (`MenuBarExtra`
    /// labels, `NSStatusItem` buttons), the one surface a SwiftUI view cannot reach. Apple's
    /// HIG: menu-bar icons must be template images so the system tints them for light/dark,
    /// vibrancy, and the selection highlight.
    ///
    /// Template rendering keeps only the ALPHA channel, so the grays of the peaks survive as
    /// how strong each peak is, and the line has the one ink of the menu bar. Peaks paint
    /// left → center → right with paint-order (replace, never blend) overlap semantics,
    /// exactly like the logo in an app.
    ///
    /// - Parameter size: the HEIGHT in points (the width follows, 72 to 56). The default 16
    ///   sits the logo in the menu bar's ~18pt content box, the status-item norm.
    /// - Returns: a template `NSImage` (`isTemplate = true`) the system tints.
    static func statusItemImage(size: CGFloat = 16) -> NSImage {
        // flipped: true = a y-DOWN handler space, like the grid of the drawing.
        let image = NSImage(size: NSSize(width: width(for: size), height: size), flipped: true) { rect in
            guard let ctx = NSGraphicsContext.current else { return false }
            let box = NockerlLogoDrawing.box
            let scale = rect.height / box.height
            func at(_ point: CGPoint) -> CGPoint {
                CGPoint(x: (point.x - box.minX) * scale, y: (point.y - box.minY) * scale)
            }
            for (corners, strength) in zip(NockerlLogoDrawing.peaks, NockerlLogoDrawing.strengths) {
                let peak = NSBezierPath()
                peak.move(to: at(corners[0]))
                peak.line(to: at(corners[1]))
                peak.line(to: at(corners[2]))
                peak.close()
                // Opaque fill first: paint-order overlap with clean AA edges…
                ctx.compositingOperation = .sourceOver
                NSColor.black.setFill()
                peak.fill()
                // …then thin the peak DOWN to its strength (destination-out reduces
                // uniformly and its edge rides the same AA boundary, so overlaps never seam).
                if strength < 1 {
                    ctx.compositingOperation = .destinationOut
                    NSColor(white: 0, alpha: 1 - strength).setFill()
                    peak.fill()
                }
            }
            ctx.compositingOperation = .sourceOver
            let line = NSBezierPath()
            line.move(to: at(NockerlLogoDrawing.line.from))
            line.line(to: at(NockerlLogoDrawing.line.to))
            line.lineWidth = NockerlLogoDrawing.lineWidth * scale
            line.lineCapStyle = .round
            NSColor.black.setStroke()
            line.stroke()
            return true
        }
        image.isTemplate = true
        image.accessibilityDescription = "Nockerl"
        return image
    }
}
#endif
