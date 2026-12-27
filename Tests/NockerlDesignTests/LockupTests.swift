// What a lockup really shows: which sign stands in front, and in which colors. It looks at the
// drawn pixels, because a wrong sign and a wrong coloring both build and run without a word.
//
// The signs of the products come from the asset catalog, which only an Xcode build compiles.
// So that part is skipped under `swift test`, like in MarkLoadTests.
#if os(macOS)
import AppKit
import SwiftUI
import XCTest
@testable import NockerlDesign

final class LockupTests: XCTestCase {

    /// Checks the color of a lockup at a point of its sign, measured from the corner of the sign.
    @available(macOS 13, *)
    @MainActor
    private func assertColor(
        of lockup: NockerlLockup, in theme: ColorScheme, sign: CGFloat, x: Int, y: CGFloat,
        is token: Color, _ what: String, line: UInt = #line
    ) throws {
        let renderer = ImageRenderer(content: lockup.environment(\.colorScheme, theme))
        let picture = try XCTUnwrap(renderer.cgImage, what, line: line)
        // The words are higher than the sign, and the sign stands in the middle of them.
        let top = (CGFloat(picture.height) - sign) / 2
        let seen = try color(in: picture, x: x, y: Int(top + y))
        let wanted = try XCTUnwrap(NSColor(token).usingColorSpace(.sRGB), what, line: line)
        XCTAssertEqual(seen[0], wanted.redComponent, accuracy: 0.02, "\(what): red", line: line)
        XCTAssertEqual(seen[1], wanted.greenComponent, accuracy: 0.02, "\(what): green", line: line)
        XCTAssertEqual(seen[2], wanted.blueComponent, accuracy: 0.02, "\(what): blue", line: line)
        XCTAssertEqual(seen[3], 1, accuracy: 0.02, "\(what): alpha", line: line)
    }

    /// Red, green, blue and alpha of one pixel. It is drawn into a context that is sRGB for sure,
    /// because the color space of a rendered picture is up to the system.
    private func color(in picture: CGImage, x: Int, y: Int) throws -> [CGFloat] {
        let space = try XCTUnwrap(CGColorSpace(name: CGColorSpace.sRGB))
        let context = try XCTUnwrap(
            CGContext(
                data: nil, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4, space: space,
                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            )
        )
        // Moves the picture until the pixel lies at 0, 0. In a context, y goes up.
        let corner = CGPoint(x: -x, y: y + 1 - picture.height)
        context.draw(picture, in: CGRect(origin: corner, size: CGSize(width: picture.width, height: picture.height)))
        let bytes = try XCTUnwrap(context.data).bindMemory(to: UInt8.self, capacity: 4)
        return (0..<4).map { CGFloat(bytes[$0]) / 255 }
    }

    /// The theme around a lockup, the tone it is given, and the surface it has to be drawn for.
    private let cases: [(theme: ColorScheme, tone: NockerlLogoTone?, surface: NockerlLogoTone)] = [
        (.light, nil, .onLight),
        (.dark, nil, .onDark),
        (.light, .onDark, .onDark),
        (.dark, .onLight, .onLight),
    ]

    @MainActor
    func testTheSignOfAProductFollowsTheThemeAndTheTone() throws {
        guard #available(macOS 13, *) else { throw XCTSkip("needs macOS 13 to draw a view") }
        try XCTSkipUnless(
            Bundle.module.url(forResource: "Assets", withExtension: "car") != nil,
            "the asset catalog was not compiled, which is expected under `swift test`"
        )
        for (theme, tone, surface) in cases {
            let lockup = NockerlLockup(product: "Voice", size: 64, tone: tone)
            let setting = "\(theme) theme, tone \(tone.map { "\($0)" } ?? "none")"
            // The left side of the microphone, and the line around it on the right. The peaks
            // have nothing at either place.
            try assertColor(of: lockup, in: theme, sign: 64, x: 25, y: 20, is: surface.ink.1, "\(setting), microphone")
            try assertColor(of: lockup, in: theme, sign: 64, x: 46, y: 17, is: surface.cyan, "\(setting), line")
        }
    }

    @MainActor
    func testAnyOtherWordKeepsThePeaks() throws {
        guard #available(macOS 13, *) else { throw XCTSkip("needs macOS 13 to draw a view") }
        for (theme, tone, surface) in cases {
            // One point for each unit of the drawing.
            let lockup = NockerlLockup(product: "Console", size: 56, tone: tone)
            let setting = "\(theme) theme, tone \(tone.map { "\($0)" } ?? "none")"
            try assertColor(of: lockup, in: theme, sign: 56, x: 36, y: 20, is: surface.ink.1, "\(setting), center peak")
            try assertColor(of: lockup, in: theme, sign: 56, x: 4, y: 53, is: surface.cyan, "\(setting), line")
        }
    }
}
#endif
