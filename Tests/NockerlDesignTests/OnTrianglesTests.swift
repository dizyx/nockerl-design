// Right on the triangles, none of their edges goes through a word: a field and a button with an edge are solid there. On a
// card, everything is as it always was.
import SwiftUI
import XCTest

@testable import NockerlDesign

final class OnTrianglesTests: XCTestCase {
    func testTheWordsCanBeReadOnTheirNewGrounds() {
        for theme in [ColorScheme.dark, .light] {
            let palette = NockerlPalette.resolve(theme)
            for card in [palette.cardSurface1, palette.cardSurface2] {
                XCTAssertGreaterThan(contrast(palette.onCardError, card), 4.5, "red words in the \(theme) theme")
                XCTAssertGreaterThan(contrast(palette.accentPrimary, card), 4.5, "cyan words in the \(theme) theme")
            }
            let field = palette.fieldGround(onTriangles: true)
            XCTAssertGreaterThan(contrast(palette.onCard, field), 4.5, "words in a field in the \(theme) theme")
            XCTAssertGreaterThan(contrast(palette.onCardMuted, field), 4.5, "gray words in a field in the \(theme) theme")
            XCTAssertEqual(palette.fieldGround(onTriangles: false), palette.canvasAlt)
        }
    }

    private func contrast(_ first: Color, _ second: Color) -> Double {
        let (a, b) = (NockerlContrast.luminance(of: first), NockerlContrast.luminance(of: second))
        return (max(a, b) + 0.05) / (min(a, b) + 0.05)
    }

    #if os(macOS)
    /// Everything that is another one on the triangles, by its name.
    private var parts: [(String, AnyView)] {
        [
            ("destructive", AnyView(NockerlButton("Clear all", variant: .destructive, size: .sm) {})),
            ("tertiary", AnyView(NockerlButton("Open settings", variant: .tertiary) {})),
            ("secondary", AnyView(NockerlButton("Approve", variant: .secondary) {})),
            ("neutral", AnyView(NockerlButton("Empty", variant: .neutralOutline) {})),
            ("outline", AnyView(NockerlIconButton(systemName: "plus", label: "Add", style: .outline) {})),
            ("accent outline", AnyView(NockerlIconButton(systemName: "plus", label: "Add", style: .accentOutline) {})),
            ("field", AnyView(Text("Search").nockerlFieldWell())),
            ("well", AnyView(Text("Search").nockerlWell(.field))),
            ("select", AnyView(NockerlSelect(options: [.init(value: "a", label: "Large")], selection: .constant("a")).frame(width: 160))),
        ]
    }

    @MainActor
    func testNothingShinesThroughThem() throws {
        guard #available(macOS 13, *) else { throw XCTSkip("needs macOS 13 to draw a view") }
        for theme in [ColorScheme.dark, .light] {
            for (name, part) in parts {
                // The same part on two grounds that have nothing in common. Its corners are round, so they don't count.
                func inside(_ ground: Color, on triangles: Bool) throws -> [[UInt8]] {
                    let view = part.fixedSize().background(ground)
                        .environment(\.nockerlOnTriangles, triangles).environment(\.colorScheme, theme)
                    return try Pixels(view).inner(8)
                }
                XCTAssertTrue(try inside(.red, on: true) == inside(.blue, on: true), "\(name) in the \(theme) theme")
                if ["destructive", "tertiary", "secondary", "neutral", "outline", "accent outline"].contains(name) {
                    XCTAssertFalse(try inside(.red, on: false) == inside(.blue, on: false), "\(name) was solid before")
                }
            }
        }
    }

    @MainActor
    func testOnSomethingSolidTheyStayAsTheyWere() throws {
        guard #available(macOS 13, *) else { throw XCTSkip("needs macOS 13 to draw a view") }
        let badge = NockerlBadge("Running", tone: .accent, variant: .soft)
        for theme in [ColorScheme.dark, .light] {
            func picture(on triangles: Bool, solid: Bool) throws -> Pixels {
                let all = VStack(alignment: .leading) {
                    ForEach(parts.indices, id: \.self) { self.parts[$0].1 }
                    badge
                }
                let view = Group { if solid { NockerlCard { all.padding() } } else { all.padding() } }
                return try Pixels(
                    view.padding().background(Color.gray).environment(\.nockerlOnTriangles, triangles)
                        .environment(\.colorScheme, theme)
                )
            }
            let onACard = try picture(on: true, solid: true).difference(from: picture(on: false, solid: true))
            XCTAssertNil(onACard, "on a card, \(theme) theme")
            // And without a card, it does make a difference.
            XCTAssertNotNil(try picture(on: true, solid: false).difference(from: picture(on: false, solid: false)))
        }
    }

    @MainActor
    func testAContainerLetsTheTrianglesThrough() throws {
        guard #available(macOS 13, *) else { throw XCTSkip("needs macOS 13 to draw a view") }
        // What stands in it still stands on them, so its field is the darker one.
        let palette = NockerlPalette.resolve(.dark)
        func ground(_ view: some View) throws -> [UInt8] {
            let picture = try Pixels(view.environment(\.colorScheme, .dark))
            return picture.color(at: picture.wide / 2, picture.high / 2)
        }
        let field = Color.clear.frame(width: 60, height: 20).nockerlFieldWell()
        let on = try ground(field.nockerlWell(.container).environment(\.nockerlOnTriangles, true))
        let off = try ground(field.nockerlWell(.container))
        XCTAssertEqual(on, try ground(palette.surfaceFacetField.frame(width: 9, height: 9)))
        XCTAssertEqual(off, try ground(palette.canvasAlt.frame(width: 9, height: 9)))
    }
    #endif
}
