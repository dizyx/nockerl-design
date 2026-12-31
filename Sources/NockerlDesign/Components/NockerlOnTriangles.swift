// NockerlOnTriangles: how a part knows that it stands right on the triangles.
//
// The triangles have edges, and none of them may go through a word. So a field is darker there than they are, and a
// button with an edge is solid like a card and lies on them. On the web and on Android, the triangles hold what stands
// on them and say so themselves. Here they are a view behind the others, and the app says it, once for a whole page.
// Everything solid says the opposite to what stands on it. So a card looks the same wherever it is.

import SwiftUI

private struct NockerlOnTrianglesKey: EnvironmentKey {
    static let defaultValue = false
}

public extension EnvironmentValues {
    /// Whether a view stands right on the triangles of a ``NockerlFacetedBackground``, with nothing solid between them.
    ///
    /// An app says it once, for everything on them:
    ///
    /// ```swift
    /// ZStack {
    ///     NockerlFacetedBackground()
    ///     Page().environment(\.nockerlOnTriangles, true)
    /// }
    /// ```
    ///
    /// Then a field on them is darker than they are, and a button with an edge has the ground of a card. A
    /// ``NockerlCard`` and everything else that is solid takes it back for what stands on it. An app that draws a card
    /// of its own does the same, with `false`.
    var nockerlOnTriangles: Bool {
        get { self[NockerlOnTrianglesKey.self] }
        set { self[NockerlOnTrianglesKey.self] = newValue }
    }
}

extension View {
    /// For whatever stands on something solid: the triangles are no longer right below it.
    func nockerlOnSolid() -> some View {
        environment(\.nockerlOnTriangles, false)
    }

    /// The ground of a card below a button that stands on the triangles, with the bright line right under its edge. One
    /// that is turned off has the ground without the line.
    func nockerlSolidGround(_ palette: NockerlPalette, if isSolid: Bool, isRaised: Bool) -> some View {
        background {
            if isSolid {
                LinearGradient(
                    colors: [palette.cardSurface2, palette.cardSurface1], startPoint: .top, endPoint: .bottom
                )
                .overlay(alignment: .top) {
                    if isRaised {
                        Rectangle()
                            .fill(palette.surfaceHighlight)
                            .frame(height: NockerlSpace.spacePx)
                            .padding(.top, NockerlSpace.spacePx)
                    }
                }
            }
        }
    }

    /// The shadow of such a button, at level 1. It has no blur, so it is the same shape once more, a little lower. The words
    /// in the button have none of their own like this, in no picture that somebody makes of it.
    func nockerlSolidShadow(_ palette: NockerlPalette, radius: CGFloat, if isRaised: Bool) -> some View {
        background {
            if isRaised {
                RoundedRectangle(cornerRadius: radius, style: .continuous)
                    .fill(palette.shadowTint.opacity(NockerlShadowTintAlpha.level1))
                    .offset(y: NockerlElevation.level1)
            }
        }
    }
}

extension NockerlPalette {
    /// The ground of a field. On the triangles it is darker than they are, and lets none of them through.
    func fieldGround(onTriangles: Bool) -> Color {
        onTriangles ? surfaceFacetField : canvasAlt
    }
}
