// NockerlGround: the eight geometric grounds behind every page, in display order. The same numbers
// are in the web package, and a test holds them together.

import Foundation

/// One of the eight geometric grounds drawn behind a page by ``NockerlFacetedBackground``.
public enum NockerlGround: String, CaseIterable, Identifiable, Sendable {
    /// Thin triangles at different heights that rise and sink slowly with hard shadows.
    case plates
    /// One folded sheet in a zigzag that opens and closes slowly.
    case paper
    /// Horizontal lines rising into moving peaks with straight sides.
    case lines
    /// Layered mountain ranges under a sun that moves across once a minute.
    case mountains
    /// Contour layers seen from above that wander as the terrain shifts.
    case terraces
    /// Stacked triangles turning slowly like a shell seen from above.
    case twist
    /// Thin blades leaning together in a slow wind.
    case needles
    /// Hanging bands of paper turning slowly in flat segments.
    case ribbons

    /// Stable identifier shared across web, Android, and macOS settings.
    public var id: String { rawValue }

    /// Display name shown in ``NockerlGroundChoice``.
    public var name: String {
        switch self {
        case .plates: return "Plates"
        case .paper: return "Folded paper"
        case .lines: return "Lines"
        case .mountains: return "Mountains"
        case .terraces: return "Terraces"
        case .twist: return "Twist"
        case .needles: return "Needles"
        case .ribbons: return "Ribbons"
        }
    }

    /// Resolves a stored identifier, returning ``plates`` for an unknown or missing value.
    public static func of(_ id: String?) -> NockerlGround {
        guard let id, let ground = NockerlGround(rawValue: id) else { return .plates }
        return ground
    }

    func make(_ s: Ground.Shapes, _ place: Ground.Place) {
        switch self {
        case .plates: Ground.plates(s, place)
        case .paper: Ground.paper(s, place)
        case .lines: Ground.lines(s, place)
        case .mountains: Ground.mountains(s, place)
        case .terraces: Ground.terraces(s, place)
        case .twist: Ground.twist(s, place)
        case .needles: Ground.needles(s, place)
        case .ribbons: Ground.ribbons(s, place)
        }
    }
}

extension Ground {
    /// What a ground that stands still shows, in seconds. Each of them looks good there.
    static let still = 24.0
}
