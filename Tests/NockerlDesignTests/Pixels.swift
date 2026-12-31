// What a view looks like, as pixels. It needs macOS 13, because only from there on SwiftUI draws a view without a window.
#if os(macOS)
import SwiftUI
import XCTest

struct Pixels: Equatable {
    let wide: Int
    let high: Int
    private let bytes: [UInt8]

    @available(macOS 13, *)
    @MainActor
    init(_ view: some View, scale: CGFloat = 1) throws {
        let renderer = ImageRenderer(content: view)
        renderer.scale = scale
        let picture = try XCTUnwrap(renderer.cgImage)
        (wide, high) = (picture.width, picture.height)
        // Drawn again in sRGB, because the color space of a rendered picture is up to the system.
        let space = try XCTUnwrap(CGColorSpace(name: CGColorSpace.sRGB))
        var all = [UInt8](repeating: 0, count: wide * high * 4)
        let area = CGRect(x: 0, y: 0, width: wide, height: high)
        try all.withUnsafeMutableBytes { room in
            let context = try XCTUnwrap(
                CGContext(
                    data: room.baseAddress, width: picture.width, height: picture.height, bitsPerComponent: 8,
                    bytesPerRow: picture.width * 4, space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
                )
            )
            context.draw(picture, in: area)
        }
        bytes = all
    }

    /// Red, green and blue of one pixel, from the left and from the top.
    func color(at x: Int, _ y: Int) -> [UInt8] {
        let start = (y * wide + x) * 4
        return Array(bytes[start..<start + 3])
    }

    /// How many bytes are others than in a second picture, and by how much at most. Nothing when both are the same.
    func difference(from other: Pixels) -> String? {
        guard wide == other.wide, high == other.high else { return "\(wide) x \(high), not \(other.wide) x \(other.high)" }
        let all = zip(bytes, other.bytes).map { abs(Int($0) - Int($1)) }.filter { $0 > 0 }
        return all.isEmpty ? nil : "\(all.count) bytes, by up to \(all.max() ?? 0)"
    }

    /// The same picture without the edge around it.
    func inner(_ edge: Int) -> [[UInt8]] {
        (edge..<high - edge).flatMap { y in (edge..<wide - edge).map { color(at: $0, y) } }
    }
}
#endif
