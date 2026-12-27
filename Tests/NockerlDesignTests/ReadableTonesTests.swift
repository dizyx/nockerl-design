// Small words in a color can be read: they have a contrast of at least 4.5 on the two card colors,
// in both themes. It is measured in what is really drawn, so it also fails when a component takes
// another ink than the one that was made for this.
#if os(macOS)
import SwiftUI
import XCTest
@testable import NockerlDesign

final class ReadableTonesTests: XCTestCase {

    @MainActor
    func testAChipThatIsNotChosen() throws {
        try assertReadable("the chip") { NockerlChip("Sessions", action: {}) }
    }

    @MainActor
    func testTheStateOfASubagent() throws {
        for status in [NockerlSpawnStatus.running, .success, .error] {
            try assertReadable(status.label) {
                NockerlSpawnStatusChip(status: status, elapsed: nil, animate: false)
            }
        }
    }

    @MainActor
    private func assertReadable<Content: View>(
        _ what: String, line: UInt = #line, @ViewBuilder _ content: () -> Content
    ) throws {
        guard #available(macOS 13, *) else { throw XCTSkip("needs macOS 13 to draw a view") }
        for theme in [ColorScheme.dark, .light] {
            let palette = NockerlPalette.resolve(theme)
            for (name, card) in [("first", palette.cardSurface1), ("second", palette.cardSurface2)] {
                let view = content().padding(4).background(card).environment(\.colorScheme, theme)
                let renderer = ImageRenderer(content: view)
                // So large that every stroke of a letter has pixels of its full color.
                renderer.scale = 4
                let picture = try XCTUnwrap(renderer.cgImage, what, line: line)
                let measured = try contrast(in: picture)
                XCTAssertGreaterThan(measured, 4.5, "\(what), \(theme) theme, \(name) card color", line: line)
            }
        }
    }

    /// Between the color that fills most of the picture and the one that stands out most, which is
    /// the ink of the words.
    private func contrast(in picture: CGImage) throws -> Double {
        let (width, height) = (picture.width, picture.height)
        // Drawn again in sRGB, because the color space of a rendered picture is up to the system.
        let space = try XCTUnwrap(CGColorSpace(name: CGColorSpace.sRGB))
        let context = try XCTUnwrap(
            CGContext(
                data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4, space: space,
                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            )
        )
        context.draw(picture, in: CGRect(x: 0, y: 0, width: width, height: height))
        let bytes = try XCTUnwrap(context.data).bindMemory(to: UInt8.self, capacity: width * height * 4)

        var seen: [[UInt8]: Int] = [:]
        for start in stride(from: 0, to: width * height * 4, by: 4) {
            seen[[bytes[start], bytes[start + 1], bytes[start + 2]], default: 0] += 1
        }
        let most = try XCTUnwrap(seen.max { $0.value < $1.value })
        let ground = luminance(of: most.key)
        let contrasts = seen.keys.map { color -> Double in
            let ink = luminance(of: color)
            return (max(ink, ground) + 0.05) / (min(ink, ground) + 0.05)
        }
        return try XCTUnwrap(contrasts.max())
    }

    /// The same formula as in `NockerlContrast`, for the bytes of a pixel.
    private func luminance(of color: [UInt8]) -> Double {
        let linear = color.map { byte -> Double in
            let channel = Double(byte) / 255
            return channel <= 0.04045 ? channel / 12.92 : pow((channel + 0.055) / 1.055, 2.4)
        }
        return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
    }
}
#endif
