// NockerlFacetedBackground: the geometric ground behind every page. Draws one of eight grounds
// (`NockerlGround`) via Metal on macOS at 30 pictures a second, reacts to messages with waves
// through `NockerlWaves`, and comes to rest after two minutes without activity. Falls back to one
// cached still from `Ground.fill` on iOS, in previews, or when no Metal device is available.

import CoreGraphics
import SwiftUI
#if os(macOS)
import AppKit
import QuartzCore
#endif

// MARK: - Environment

private struct NockerlGroundKey: EnvironmentKey {
    static let defaultValue: NockerlGround = .plates
}

public extension EnvironmentValues {
    /// The geometric ground drawn by ``NockerlFacetedBackground`` when no explicit ground is passed.
    var nockerlGround: NockerlGround {
        get { self[NockerlGroundKey.self] }
        set { self[NockerlGroundKey.self] = newValue }
    }
}

public extension View {
    /// Sets the geometric ground for every ``NockerlFacetedBackground`` inside this view.
    func nockerlGround(_ ground: NockerlGround) -> some View {
        environment(\.nockerlGround, ground)
    }
}

// MARK: - Public view

/// The geometric ground behind a page. Reads `surfaceFacetBase` (`chatBg`) from the active theme,
/// follows `@Environment(\.nockerlGround)` unless an explicit `ground` is given, and stops motion
/// automatically when Reduce Motion is enabled or `paused` is `true`.
public struct NockerlFacetedBackground: View {
    private let ground: NockerlGround?
    private let paused: Bool

    /// Creates the ground view.
    /// - Parameters:
    ///   - ground: Which of the eight grounds to draw; `nil` follows ``EnvironmentValues/nockerlGround`` (default `.plates`).
    ///   - paused: `true` stops the motion and keeps the current frame on screen.
    public init(ground: NockerlGround? = nil, paused: Bool = false) {
        self.ground = ground
        self.paused = paused
    }

    public var body: some View {
        GroundSurface(explicitGround: ground, paused: paused, zoom: 1.0)
    }
}

// MARK: - Internal shared surface (full scale and half-scale previews)

struct GroundSurface: View {
    let explicitGround: NockerlGround?
    let paused: Bool
    let zoom: Double
    var fixedLogicalSize: CGSize? = nil
    #if os(macOS)
    var clipSpec: GroundClipSpec = .none
    #endif

    @Environment(\.nockerlGround) private var envGround
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.displayScale) private var displayScale

    private var activeGround: NockerlGround { explicitGround ?? envGround }

    private var baseColor: Color {
        colorScheme == .dark ? NockerlDarkColors.surfaceFacetBase : NockerlLightColors.surfaceFacetBase
    }

    private var baseRGB: (Double, Double, Double) {
        if let c = NockerlContrast.sRGBAComponents(of: baseColor) {
            return (c.r, c.g, c.b)
        }
        return (0.094, 0.106, 0.125)
    }

    /// Internal test override to exercise the `Ground.fill` still surface on machines with Metal.
    static var preferStillSurface = false

    var body: some View {
        #if os(macOS)
        let inPreview = ProcessInfo.processInfo.environment["XCODE_RUNNING_FOR_PREVIEWS"] == "1"
        if !inPreview, !Self.preferStillSurface, GroundMetalEngine.shared != nil {
            GroundMetalRepresentable(
                ground: activeGround,
                paused: paused,
                reduceMotion: reduceMotion,
                zoom: zoom,
                fixedLogicalSize: fixedLogicalSize,
                baseR: baseRGB.0,
                baseG: baseRGB.1,
                baseB: baseRGB.2,
                clip: clipSpec
            )
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        } else {
            GroundStillSurface(
                ground: activeGround,
                zoom: zoom,
                fixedLogicalSize: fixedLogicalSize,
                scale: Double(max(1, displayScale)),
                baseR: baseRGB.0,
                baseG: baseRGB.1,
                baseB: baseRGB.2
            )
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
        #else
        GroundStillSurface(
            ground: activeGround,
            zoom: zoom,
            fixedLogicalSize: fixedLogicalSize,
            scale: Double(max(1, displayScale)),
            baseR: baseRGB.0,
            baseG: baseRGB.1,
            baseB: baseRGB.2
        )
        .allowsHitTesting(false)
        .accessibilityHidden(true)
        #endif
    }
}

// MARK: - Still fallback (iOS, previews, tests, or machines without Metal)

private struct GroundStillSurface: View {
    let ground: NockerlGround
    let zoom: Double
    let fixedLogicalSize: CGSize?
    let scale: Double
    let baseR: Double
    let baseG: Double
    let baseB: Double

    @State private var cache = GroundStillCache()

    var body: some View {
        GeometryReader { geo in
            let w = Double(geo.size.width)
            let h = Double(geo.size.height)
            if w > 0, h > 0, let image = cache.image(
                ground: ground,
                w: w,
                h: h,
                fixedLogicalSize: fixedLogicalSize,
                scale: scale,
                zoom: zoom,
                baseR: baseR,
                baseG: baseG,
                baseB: baseB
            ) {
                Image(decorative: image, scale: CGFloat(cache.renderedScale))
                    .resizable()
                    .interpolation(.none)
            } else {
                Color(red: baseR, green: baseG, blue: baseB)
            }
        }
    }
}

private final class GroundStillCache {
    private struct Key: Equatable {
        let ground: NockerlGround
        let pw: Int
        let ph: Int
        let lw: Int
        let lh: Int
        let scale: Int
        let zoom: Int
        let baseR: Int
        let baseG: Int
        let baseB: Int
    }

    private static let maxPixels = 1_400_000
    private let shapes = Ground.Shapes()
    private var lastKey: Key?
    private var lastImage: CGImage?
    private(set) var renderedScale: Double = 1

    func image(
        ground: NockerlGround,
        w: Double, h: Double,
        fixedLogicalSize: CGSize?,
        scale: Double, zoom: Double,
        baseR: Double, baseG: Double, baseB: Double
    ) -> CGImage? {
        let cappedScale = min(max(scale, 1.0), 3.0)
        let rawPw = max(1, Int((w * cappedScale + 0.5).rounded(.down)))
        let rawPh = max(1, Int((h * cappedScale + 0.5).rounded(.down)))
        let budgetRatio = rawPw * rawPh > Self.maxPixels
            ? sqrt(Double(Self.maxPixels) / Double(rawPw * rawPh))
            : 1.0
        let effScale = cappedScale * budgetRatio
        let pw = max(1, Int((w * effScale + 0.5).rounded(.down)))
        let ph = max(1, Int((h * effScale + 0.5).rounded(.down)))
        let lw = fixedLogicalSize.map { Double($0.width) } ?? w
        let lh = fixedLogicalSize.map { Double($0.height) } ?? h

        let key = Key(
            ground: ground,
            pw: pw, ph: ph,
            lw: Int((lw * 10).rounded()), lh: Int((lh * 10).rounded()),
            scale: Int((effScale * 1000).rounded()),
            zoom: Int((zoom * 1000).rounded()),
            baseR: Int((baseR * 1000).rounded()),
            baseG: Int((baseG * 1000).rounded()),
            baseB: Int((baseB * 1000).rounded())
        )
        if key == lastKey, let lastImage {
            return lastImage
        }

        let drawDpr = effScale * zoom
        shapes.begin(drawDpr)
        ground.make(shapes, Ground.Place(w: lw / zoom, h: lh / zoom, dpr: drawDpr, time: Ground.still, waves: []))
        let bytes = Ground.fill(shapes, w / zoom, h / zoom, drawDpr, baseR, baseG, baseB)
        guard bytes.count == pw * ph * 4,
              let space = CGColorSpace(name: CGColorSpace.sRGB),
              let provider = CGDataProvider(data: Data(bytes) as CFData),
              let cg = CGImage(
                  width: pw, height: ph,
                  bitsPerComponent: 8, bitsPerPixel: 32,
                  bytesPerRow: pw * 4,
                  space: space,
                  bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipLast.rawValue),
                  provider: provider, decode: nil,
                  shouldInterpolate: false, intent: .defaultIntent
              ) else {
            return nil
        }

        renderedScale = effScale
        lastKey = key
        lastImage = cg
        return cg
    }
}

// MARK: - macOS Metal view

#if os(macOS)
private struct GroundMetalRepresentable: NSViewRepresentable {
    let ground: NockerlGround
    let paused: Bool
    let reduceMotion: Bool
    let zoom: Double
    let fixedLogicalSize: CGSize?
    let baseR: Double
    let baseG: Double
    let baseB: Double
    let clip: GroundClipSpec

    func makeNSView(context: Context) -> GroundMetalNSView {
        let view = GroundMetalNSView()
        view.configure(
            ground: ground,
            paused: paused,
            reduceMotion: reduceMotion,
            zoom: zoom,
            fixedLogicalSize: fixedLogicalSize,
            baseR: baseR,
            baseG: baseG,
            baseB: baseB,
            clip: clip
        )
        return view
    }

    func updateNSView(_ nsView: GroundMetalNSView, context: Context) {
        nsView.configure(
            ground: ground,
            paused: paused,
            reduceMotion: reduceMotion,
            zoom: zoom,
            fixedLogicalSize: fixedLogicalSize,
            baseR: baseR,
            baseG: baseG,
            baseB: baseB,
            clip: clip
        )
    }

    static func dismantleNSView(_ nsView: GroundMetalNSView, coordinator: ()) {
        nsView.tearDown()
    }
}

/// Layer-backed `NSView` owning a `CAMetalLayer` configured with `.bgra8Unorm` and sRGB.
/// Uses `layerContentsPlacement = .topLeft`, disables implicit layer animations, and presents
/// synchronously on initial open and live resize so nothing flashes blank, stretches, or wobbles.
@MainActor
final class GroundMetalNSView: NSView, GroundClockTarget {
    private var ground: NockerlGround = .plates
    private var paused = false
    private var reduceMotion = false
    private(set) var groundZoom: Double = 1.0
    private(set) var fixedLogicalSize: CGSize?
    private var baseR = 0.094
    private var baseG = 0.106
    private var baseB = 0.125
    private var clip: GroundClipSpec = .none

    private var clockId: UInt64?
    private var windowObservers: [NSObjectProtocol] = []
    private var visibilityObservation: NSKeyValueObservation?
    private var hasDrawnFirstFrame = false
    private(set) var lastDrawnTime: Double = Ground.still
    private(set) var drawCount: Int = 0
    private var lastDrawableSize: CGSize = .zero
    private let inFlightLock = NSLock()
    private var asyncInFlight = false

    private static let sRGBSpace = CGColorSpace(name: CGColorSpace.sRGB)

    var hostView: NSView { self }

    var swiftUIGlobalFrame: CGRect {
        guard let content = window?.contentView else { return .zero }
        let rect = convert(bounds, to: content)
        let topDownY = content.isFlipped ? rect.minY : (content.bounds.height - rect.maxY)
        return CGRect(x: rect.minX, y: topDownY, width: rect.width, height: rect.height)
    }

    override init(frame frameRect: NSRect) {
        super.init(frame: frameRect)
        wantsLayer = true
        layerContentsPlacement = .topLeft
        layerContentsRedrawPolicy = .duringViewResize
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not supported")
    }

    override func makeBackingLayer() -> CALayer {
        let layer = CAMetalLayer()
        if let engine = GroundMetalEngine.shared {
            layer.device = engine.device
        }
        layer.pixelFormat = .bgra8Unorm
        layer.colorspace = Self.sRGBSpace
        layer.framebufferOnly = true
        layer.isOpaque = true
        layer.contentsGravity = .topLeft
        layer.maximumDrawableCount = 3
        layer.actions = [
            "bounds": NSNull(),
            "frame": NSNull(),
            "position": NSNull(),
            "contents": NSNull(),
            "drawableSize": NSNull(),
            "contentsScale": NSNull(),
        ]
        return layer
    }

    private var metalLayer: CAMetalLayer? { layer as? CAMetalLayer }

    override func draw(_ dirtyRect: NSRect) {
        // Live display uses `CAMetalLayer` directly; only render via offscreen Metal when AppKit
        // caches into a bitmap (`cacheDisplay(in:to:)`) or prints (`!isDrawingToScreen`).
        guard let gctx = NSGraphicsContext.current,
              !gctx.isDrawingToScreen,
              let cg = renderSnapshotCGImage() else { return }
        gctx.cgContext.draw(cg, in: bounds)
    }

    /// Renders this view's exact Metal output (including zoom, fixed logical size, and shader clip)
    /// into a `CGImage` for snapshot verification.
    func renderSnapshotCGImage(scale overrideScale: Double? = nil) -> CGImage? {
        guard let engine = GroundMetalEngine.shared, bounds.width > 0, bounds.height > 0 else { return nil }
        let scale = overrideScale ?? Double(min(max(window?.backingScaleFactor ?? 2.0, 1.0), 3.0))
        let w = Double(bounds.width)
        let h = Double(bounds.height)
        let pw = Int((w * scale + 0.5).rounded(.down))
        let ph = Int((h * scale + 0.5).rounded(.down))
        guard pw > 0, ph > 0,
              let rgba = engine.renderOffscreen(
                  ground: ground, w: w, h: h, dpr: scale,
                  time: reduceMotion ? Ground.still : (paused ? lastDrawnTime : GroundHostClock.shared.currentTime),
                  waves: [],
                  baseR: baseR, baseG: baseG, baseB: baseB,
                  zoom: groundZoom,
                  logicalSize: fixedLogicalSize,
                  clip: clip
              ),
              let space = Self.sRGBSpace,
              let provider = CGDataProvider(data: Data(rgba) as CFData) else { return nil }
        return CGImage(
            width: pw, height: ph,
            bitsPerComponent: 8, bitsPerPixel: 32,
            bytesPerRow: pw * 4,
            space: space,
            bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue),
            provider: provider, decode: nil,
            shouldInterpolate: false, intent: .defaultIntent
        )
    }

    override func hitTest(_ point: NSPoint) -> NSView? {
        // The ground never intercepts clicks meant for views behind or over it.
        nil
    }

    func configure(
        ground: NockerlGround,
        paused: Bool,
        reduceMotion: Bool,
        zoom: Double,
        fixedLogicalSize: CGSize?,
        baseR: Double, baseG: Double, baseB: Double,
        clip: GroundClipSpec
    ) {
        let visualChanged =
            self.ground != ground
            || self.groundZoom != zoom
            || self.fixedLogicalSize != fixedLogicalSize
            || self.baseR != baseR || self.baseG != baseG || self.baseB != baseB
            || self.clip != clip
        let pausedChanged = self.paused != paused
        let reduceMotionChanged = self.reduceMotion != reduceMotion

        self.ground = ground
        self.paused = paused
        self.reduceMotion = reduceMotion
        self.groundZoom = zoom
        self.fixedLogicalSize = fixedLogicalSize
        self.baseR = baseR
        self.baseG = baseG
        self.baseB = baseB
        self.clip = clip

        if let metalLayer {
            let opaque = clip.planeCount == 0
            if metalLayer.isOpaque != opaque {
                metalLayer.isOpaque = opaque
            }
            if opaque, let space = Self.sRGBSpace {
                metalLayer.backgroundColor = CGColor(
                    colorSpace: space,
                    components: [CGFloat(baseR), CGFloat(baseG), CGFloat(baseB), 1]
                )
            } else {
                metalLayer.backgroundColor = nil
            }
        }

        if pausedChanged || reduceMotionChanged {
            syncClockRegistration()
        }
        // Changing `paused` alone keeps the exact picture already on screen without redrawing.
        if visualChanged || reduceMotionChanged {
            drawImmediate(synchronous: !hasDrawnFirstFrame || inLiveResize)
        }
    }

    override func viewDidMoveToWindow() {
        super.viewDidMoveToWindow()
        removeWindowObservers()
        if let window {
            installWindowObservers(for: window)
            syncLayerMetrics()
            syncClockRegistration()
            drawImmediate(synchronous: true)
        } else {
            unregisterClock()
        }
    }

    override func viewDidChangeBackingProperties() {
        super.viewDidChangeBackingProperties()
        syncLayerMetrics()
        drawImmediate(synchronous: true)
    }

    override func setFrameSize(_ newSize: NSSize) {
        let changed = newSize != frame.size
        super.setFrameSize(newSize)
        if changed {
            syncLayerMetrics()
            drawImmediate(synchronous: true)
        }
    }

    override func layout() {
        super.layout()
        let sizeChanged = syncLayerMetrics()
        if sizeChanged || !hasDrawnFirstFrame {
            drawImmediate(synchronous: true)
        }
    }

    override func viewDidHide() {
        super.viewDidHide()
        updateVisibility()
    }

    override func viewDidUnhide() {
        super.viewDidUnhide()
        updateVisibility()
    }

    func tearDown() {
        removeWindowObservers()
        unregisterClock()
    }

    // MARK: - Clock and visibility

    private var shouldAnimate: Bool {
        !paused && !reduceMotion && window != nil
    }

    private var isCurrentlyVisible: Bool {
        guard let window else { return false }
        guard !isHiddenOrHasHiddenAncestor, !window.isMiniaturized, !NSApp.isHidden, window.isVisible else {
            return false
        }
        let belowDesktop = window.level.rawValue < Int(CGWindowLevelForKey(.desktopWindow))
        return belowDesktop || window.occlusionState.contains(.visible)
    }

    private func syncClockRegistration() {
        if shouldAnimate {
            if let id = clockId {
                GroundHostClock.shared.setPaused(id, false)
                GroundHostClock.shared.setVisible(id, isCurrentlyVisible)
            } else {
                clockId = GroundHostClock.shared.register(self, isVisible: isCurrentlyVisible, isPaused: false)
            }
        } else {
            unregisterClock()
        }
    }

    private func unregisterClock() {
        if let id = clockId {
            clockId = nil
            GroundHostClock.shared.unregister(id)
        }
    }

    private func updateVisibility() {
        if let id = clockId {
            GroundHostClock.shared.setVisible(id, isCurrentlyVisible)
        }
    }

    private func installWindowObservers(for window: NSWindow) {
        visibilityObservation = window.observe(\.isVisible, options: [.new]) { [weak self] _, _ in
            if Thread.isMainThread {
                MainActor.assumeIsolated { self?.updateVisibility() }
            } else {
                Task { @MainActor [weak self] in self?.updateVisibility() }
            }
        }
        let nc = NotificationCenter.default
        let names: [(Notification.Name, Any?)] = [
            (NSWindow.didChangeOcclusionStateNotification, window),
            (NSWindow.didMiniaturizeNotification, window),
            (NSWindow.didDeminiaturizeNotification, window),
            (NSWindow.willCloseNotification, window),
            (NSApplication.didHideNotification, NSApp),
            (NSApplication.didUnhideNotification, NSApp),
        ]
        windowObservers = names.map { name, obj in
            nc.addObserver(forName: name, object: obj, queue: .main) { [weak self] note in
                let isClosing = note.name == NSWindow.willCloseNotification
                Task { @MainActor [weak self] in
                    guard let self else { return }
                    if isClosing {
                        if let id = self.clockId {
                            GroundHostClock.shared.setVisible(id, false)
                        }
                    } else {
                        self.updateVisibility()
                    }
                }
            }
        }
    }

    private func removeWindowObservers() {
        visibilityObservation?.invalidate()
        visibilityObservation = nil
        let nc = NotificationCenter.default
        for obs in windowObservers {
            nc.removeObserver(obs)
        }
        windowObservers.removeAll()
    }

    // MARK: - Drawing

    @discardableResult
    private func syncLayerMetrics() -> Bool {
        guard let metalLayer else { return false }
        let scale = min(max(window?.backingScaleFactor ?? NSScreen.main?.backingScaleFactor ?? 2.0, 1.0), 3.0)
        let pw = max(0, Int((bounds.width * scale + 0.5).rounded(.down)))
        let ph = max(0, Int((bounds.height * scale + 0.5).rounded(.down)))
        let target = CGSize(width: pw, height: ph)
        let changed = target != lastDrawableSize || metalLayer.contentsScale != scale
        if changed {
            CATransaction.begin()
            CATransaction.setDisableActions(true)
            metalLayer.contentsScale = scale
            if pw > 0 && ph > 0 {
                metalLayer.drawableSize = target
            }
            CATransaction.commit()
            lastDrawableSize = target
        }
        return changed
    }

    private func makeJob(time: Double, waves: [Ground.Wave]) -> GroundRenderJob? {
        guard let metalLayer else { return nil }
        let scale = Double(min(max(metalLayer.contentsScale, 1.0), 3.0))
        let w = Double(bounds.width)
        let h = Double(bounds.height)
        let pw = Int(metalLayer.drawableSize.width)
        let ph = Int(metalLayer.drawableSize.height)
        guard w > 0, h > 0, pw > 0, ph > 0 else { return nil }
        let lw = fixedLogicalSize.map { Double($0.width) } ?? w
        let lh = fixedLogicalSize.map { Double($0.height) } ?? h
        return GroundRenderJob(
            ground: ground,
            pixelWidth: pw,
            pixelHeight: ph,
            screenScale: scale,
            drawScale: scale * groundZoom,
            logicalWidth: lw / groundZoom,
            logicalHeight: lh / groundZoom,
            time: time,
            waves: waves,
            baseR: baseR,
            baseG: baseG,
            baseB: baseB,
            clip: clip
        )
    }

    private func drawImmediate(synchronous: Bool) {
        guard window != nil, let metalLayer, let engine = GroundMetalEngine.shared else { return }
        syncLayerMetrics()
        let time: Double
        let waves: [Ground.Wave]
        if reduceMotion {
            time = Ground.still
            waves = []
        } else if paused {
            time = lastDrawnTime
            waves = []
        } else if let id = clockId {
            time = GroundHostClock.shared.currentTime
            waves = GroundHostClock.shared.waves(for: id)
        } else {
            time = lastDrawnTime
            waves = []
        }
        guard let job = makeJob(time: time, waves: waves) else { return }
        lastDrawnTime = time
        drawCount += 1
        if synchronous {
            metalLayer.presentsWithTransaction = true
            engine.render(to: metalLayer, job: job, synchronous: true)
            metalLayer.presentsWithTransaction = false
            hasDrawnFirstFrame = true
        } else {
            dispatchAsync(engine: engine, layer: metalLayer, job: job)
        }
    }

    func drawFromClock(time: Double, waves: [Ground.Wave]) {
        guard !paused, !reduceMotion, let metalLayer, let engine = GroundMetalEngine.shared else { return }
        guard let job = makeJob(time: time, waves: waves) else { return }
        lastDrawnTime = time
        drawCount += 1
        dispatchAsync(engine: engine, layer: metalLayer, job: job)
    }

    private func dispatchAsync(engine: GroundMetalEngine, layer: CAMetalLayer, job: GroundRenderJob) {
        inFlightLock.lock()
        if asyncInFlight {
            inFlightLock.unlock()
            return
        }
        asyncInFlight = true
        inFlightLock.unlock()

        hasDrawnFirstFrame = true
        engine.render(to: layer, job: job, synchronous: false) { [weak self] in
            guard let self else { return }
            self.inFlightLock.lock()
            self.asyncInFlight = false
            self.inFlightLock.unlock()
        }
    }
}
#endif
