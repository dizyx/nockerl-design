// NockerlProductMark: the sign of one product, a drawing in one ink with a cyan line around
// it. Voice is a microphone, CtxMS a document, Security a padlock, Design a palette.
//
// The art comes from the package's asset catalog, which is a copy of the official drawings in
// `logos/app-icons`. A catalog gives it light and dark switching plus vector scaling at any
// size for free. The logo of Nockerl is painted in code instead (see `NockerlLogo`), from the
// same drawings.
//
// `NockerlLockup` finds the sign of our products by itself. `NockerlRecordingHUD` does not know
// whose it is, so an app passes its own there:
//
//     NockerlRecordingHUD(phase: .recording, mark: NockerlProductMark(.voice))
//
// The default size is `NockerlRecordingHUD.markHeight`, so the mark lands exactly where the
// logo of Nockerl sat without the caller doing arithmetic.

import SwiftUI

/// The products this framework dresses, each with a mark in the package's asset catalog.
///
/// The raw value is the catalog imageset name, which is also the file stem in
/// `logos/app-icons`, so the three stay in step by construction rather than by convention.
public enum NockerlProduct: String, CaseIterable, Hashable, Sendable {
    /// Nockerl itself, in the square of an app icon. Beside text, use ``NockerlLogo``.
    case nockerl
    case voice
    case security
    case ctxms
    case design

    /// The product that a word after "Nockerl" stands for, or `nil` when it is none of ours.
    init?(word: String?) {
        guard let word, let product = NockerlProduct(rawValue: word.lowercased()),
              product != .nockerl
        else { return nil }
        self = product
    }

    /// The mark as a SwiftUI `Image`, resolved from the package bundle.
    ///
    /// Light and dark cuts are selected by the catalog from the current appearance, so this
    /// needs no colour scheme argument. Use ``NockerlProductMark`` unless you need to apply
    /// your own sizing, since this image is unsized and will take whatever space it is
    /// offered.
    public var image: Image {
        Image(rawValue, bundle: .module)
    }
}

/// A product's mark, sized and ready to drop into a component's `mark:` slot.
///
///     NockerlRecordingHUD(phase: .recording, mark: NockerlProductMark(.voice))
///
/// The default size matches the HUD's leading mark, so the common case needs no arithmetic.
/// The marks are square, so one dimension sizes both.
public struct NockerlProductMark: View {
    private let product: NockerlProduct
    private let size: CGFloat
    private let tone: NockerlLogoTone?
    private let accessibilityLabel: String?

    @Environment(\.colorScheme) private var colorScheme

    /// Create a product mark.
    /// - Parameters:
    ///   - product: which product's art to draw.
    ///   - size: the rendered edge, defaulting to the HUD's leading-mark height so a mark
    ///     dropped into that slot sits exactly where the logo of Nockerl sat.
    ///   - tone: the kind of surface, or `nil` (default) to follow the theme.
    ///   - accessibilityLabel: the a11y name, or `nil` (the default) when a sibling wordmark
    ///     or the host component already names it. Marks are usually decorative: the HUD
    ///     carries its own live label, and the lockup has the word beside it.
    public init(
        _ product: NockerlProduct,
        size: CGFloat = NockerlRecordingHUD.markHeight,
        tone: NockerlLogoTone? = nil,
        accessibilityLabel: String? = nil
    ) {
        self.product = product
        self.size = size
        self.tone = tone
        self.accessibilityLabel = accessibilityLabel
    }

    public var body: some View {
        product.image
            .resizable()
            // The art is square and full bleed, so this only guards against a future mark
            // that is not: it fits rather than distorting.
            .aspectRatio(contentMode: .fit)
            .frame(width: size, height: size)
            // The catalog picks the coloring by the theme around the image.
            .environment(\.colorScheme, tone?.colorScheme ?? colorScheme)
            .accessibilityLabel(accessibilityLabel ?? "")
            .accessibilityHidden(accessibilityLabel == nil)
    }
}
