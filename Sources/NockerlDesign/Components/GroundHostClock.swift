// GroundHostClock & NockerlWaves: connects `GroundClockCore` to macOS display links, timers, and
// app-local input events, and exposes `NockerlWaves.shared` so any SwiftUI view can trigger waves.

import SwiftUI
#if os(macOS)
import AppKit
import QuartzCore
#endif

/// Sends waves across every visible moving ``NockerlFacetedBackground`` in the app.
@MainActor
public final class NockerlWaves {
    /// Shared wave dispatcher for the current app.
    public static let shared = NockerlWaves()

    private init() {}

    /// Starts a message wave (strength 1) across every visible moving ground.
    /// - Parameter point: Origin in SwiftUI's global coordinate space, or `nil` to start at the
    ///   lower edge of each ground at 80 % of its width.
    public func sent(from point: CGPoint? = nil) {
        #if os(macOS)
        GroundHostClock.shared.sendWave(much: 1.0, defaultFractionX: 0.8, globalPoint: point)
        #else
        _ = point
        #endif
    }

    /// Starts an answer wave (strength 0.7) across every visible moving ground.
    /// - Parameter point: Origin in SwiftUI's global coordinate space, or `nil` to start at the
    ///   lower edge of each ground at 10 % of its width.
    public func answer(from point: CGPoint? = nil) {
        #if os(macOS)
        GroundHostClock.shared.sendWave(much: 0.7, defaultFractionX: 0.1, globalPoint: point)
        #else
        _ = point
        #endif
    }
}

#if os(macOS)
/// One registered ground view driven by `GroundHostClock`.
@MainActor
protocol GroundClockTarget: AnyObject {
    var hostView: NSView { get }
    var groundZoom: Double { get }
    var swiftUIGlobalFrame: CGRect { get }
    func drawFromClock(time: Double, waves: [Ground.Wave])
}

/// App-wide 30 fps clock host on macOS. Uses one `CADisplayLink` from `NSView.displayLink` on
/// macOS 14+ (preferred rate 30) and a 30 Hz `Timer` on macOS 12 and 13. Both stop completely
/// when resting, covered, minimized, paused, or empty.
@MainActor
final class GroundHostClock: NSObject {
    static let shared = GroundHostClock()

    private let core = GroundClockCore()
    private var targets: [UInt64: WeakTarget] = [:]
    private var displayLink: AnyObject?
    private weak var displayLinkAnchor: NSView?
    private var fallbackTimer: Timer?
    private var localMonitor: Any?
    private var appObservers: [NSObjectProtocol] = []

    /// Monotonic time in seconds, overridable by tests.
    var nowProvider: () -> Double = { ProcessInfo.processInfo.systemUptime }

    private struct WeakTarget {
        weak var value: (any GroundClockTarget)?
    }

    private override init() {
        super.init()
        core.onRunChanged = { [weak self] shouldRun in
            MainActor.assumeIsolated {
                self?.applyDriverState(shouldRun)
            }
        }
    }

    var currentTime: Double { core.time }
    var isRunning: Bool { core.isRunning }

    func waves(for id: UInt64) -> [Ground.Wave] {
        core.waves(for: id, now: nowProvider())
    }

    @discardableResult
    func register(_ target: any GroundClockTarget, isVisible: Bool, isPaused: Bool) -> UInt64 {
        let wasEmpty = targets.isEmpty
        let id = core.add(isVisible: isVisible, isPaused: isPaused, now: nowProvider()) { [weak target] time, waves in
            target?.drawFromClock(time: time, waves: waves)
        }
        targets[id] = WeakTarget(value: target)
        if wasEmpty {
            installActivityMonitors()
        }
        if core.isRunning {
            ensureDriverAttached()
        }
        return id
    }

    func unregister(_ id: UInt64) {
        let removedAnchor = targets[id]?.value?.hostView === displayLinkAnchor
        targets.removeValue(forKey: id)
        core.remove(id, now: nowProvider())
        if targets.isEmpty {
            removeActivityMonitors()
            stopDriver()
        } else if removedAnchor && core.isRunning {
            if #available(macOS 14.0, *) {
                restartDisplayLinkIfNeeded()
            }
        }
    }

    func setVisible(_ id: UInt64, _ visible: Bool) {
        core.setVisible(id, visible, now: nowProvider())
        if core.isRunning {
            ensureDriverAttached()
        }
    }

    func setPaused(_ id: UInt64, _ paused: Bool) {
        core.setPaused(id, paused, now: nowProvider())
        if core.isRunning {
            ensureDriverAttached()
        }
    }

    func noteActivity(_ activity: GroundActivity) {
        core.note(activity, now: nowProvider())
    }

    func sendWave(much: Double, defaultFractionX: Double, globalPoint: CGPoint?) {
        let now = nowProvider()
        core.addWave(much: much, now: now) { [weak self] id in
            guard let target = self?.targets[id]?.value else { return nil }
            let zoom = max(0.01, target.groundZoom)
            let frame = target.swiftUIGlobalFrame
            if let point = globalPoint {
                if frame.width > 0 && frame.height > 0 {
                    return (
                        x: Double(point.x - frame.minX) / zoom,
                        y: Double(point.y - frame.minY) / zoom
                    )
                }
                let view = target.hostView
                if let content = view.window?.contentView {
                    let rectInWindow = view.convert(view.bounds, to: content)
                    let topDownMinY = content.isFlipped
                        ? rectInWindow.minY
                        : content.bounds.height - rectInWindow.maxY
                    return (
                        x: Double(point.x - rectInWindow.minX) / zoom,
                        y: Double(point.y - topDownMinY) / zoom
                    )
                }
            }
            let size = frame.width > 0 && frame.height > 0 ? frame.size : target.hostView.bounds.size
            guard size.width > 0, size.height > 0 else { return nil }
            return (
                x: Double(size.width) * defaultFractionX / zoom,
                y: Double(size.height) / zoom
            )
        }
    }

    // MARK: - Driver (CADisplayLink on macOS 14+, Timer on macOS 12-13)

    private func applyDriverState(_ shouldRun: Bool) {
        if shouldRun {
            startDriver()
        } else {
            stopDriver()
        }
    }

    private func startDriver() {
        if #available(macOS 14.0, *) {
            ensureDisplayLink()
        } else {
            guard fallbackTimer == nil else { return }
            let timer = Timer(timeInterval: 1.0 / 30.0, repeats: true) { [weak self] _ in
                Task { @MainActor [weak self] in
                    self?.step()
                }
            }
            timer.tolerance = 0.004
            RunLoop.main.add(timer, forMode: .common)
            fallbackTimer = timer
        }
    }

    private func stopDriver() {
        if #available(macOS 14.0, *) {
            if let link = displayLink as? CADisplayLink {
                link.invalidate()
            }
            displayLink = nil
            displayLinkAnchor = nil
        }
        fallbackTimer?.invalidate()
        fallbackTimer = nil
    }

    private func ensureDriverAttached() {
        if #available(macOS 14.0, *) {
            if displayLink == nil || displayLinkAnchor?.window == nil {
                restartDisplayLinkIfNeeded()
            }
        } else if fallbackTimer == nil {
            startDriver()
        }
    }

    @available(macOS 14.0, *)
    private func restartDisplayLinkIfNeeded() {
        if let link = displayLink as? CADisplayLink {
            link.invalidate()
        }
        displayLink = nil
        displayLinkAnchor = nil
        ensureDisplayLink()
    }

    @available(macOS 14.0, *)
    private func ensureDisplayLink() {
        guard displayLink == nil else { return }
        // Prefer a visible view attached to a window so the link tracks its display.
        let anchor = targets.values
            .compactMap(\.value?.hostView)
            .first { $0.window != nil && !$0.isHiddenOrHasHiddenAncestor }
            ?? targets.values.compactMap(\.value?.hostView).first
        guard let anchor else { return }
        let link = anchor.displayLink(target: self, selector: #selector(handleDisplayLink(_:)))
        link.preferredFrameRateRange = CAFrameRateRange(minimum: 15, maximum: 30, preferred: 30)
        link.add(to: .main, forMode: .common)
        displayLink = link
        displayLinkAnchor = anchor
    }

    @available(macOS 14.0, *)
    @objc private func handleDisplayLink(_ sender: CADisplayLink) {
        step()
    }

    func step() {
        core.tick(now: nowProvider())
    }

    // MARK: - App-local input monitoring (never global)

    private func installActivityMonitors() {
        guard localMonitor == nil else { return }
        let mask: NSEvent.EventTypeMask = [
            .mouseMoved, .leftMouseDragged, .rightMouseDragged, .otherMouseDragged,
            .leftMouseDown, .rightMouseDown, .otherMouseDown,
            .keyDown, .scrollWheel,
        ]
        localMonitor = NSEvent.addLocalMonitorForEvents(matching: mask) { [weak self] event in
            guard let self else { return event }
            let now = self.nowProvider()
            switch event.type {
            case .mouseMoved, .leftMouseDragged, .rightMouseDragged, .otherMouseDragged:
                let loc = NSEvent.mouseLocation
                self.core.note(.mouseMove(x: Double(loc.x), y: Double(loc.y)), now: now)
            case .leftMouseDown, .rightMouseDown, .otherMouseDown:
                self.core.note(.mouseDown, now: now)
            case .keyDown:
                self.core.note(.keyDown, now: now)
            case .scrollWheel:
                self.core.note(.scrollWheel, now: now)
            default:
                break
            }
            return event
        }

        let nc = NotificationCenter.default
        let keyObs = nc.addObserver(forName: NSWindow.didBecomeKeyNotification, object: nil, queue: .main) { [weak self] _ in
            Task { @MainActor [weak self] in
                guard let self else { return }
                self.core.note(.windowFocus, now: self.nowProvider())
            }
        }
        let activeObs = nc.addObserver(forName: NSApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in
            Task { @MainActor [weak self] in
                guard let self else { return }
                self.core.note(.windowFocus, now: self.nowProvider())
            }
        }
        appObservers = [keyObs, activeObs]
    }

    private func removeActivityMonitors() {
        if let localMonitor {
            NSEvent.removeMonitor(localMonitor)
            self.localMonitor = nil
        }
        let nc = NotificationCenter.default
        for obs in appObservers {
            nc.removeObserver(obs)
        }
        appObservers.removeAll()
    }
}
#endif
