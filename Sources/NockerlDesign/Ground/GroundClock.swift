// GroundClock: one shared 30 fps clock for all moving grounds, plus inactivity rest and waves.
// Kept free of AppKit and SwiftUI so every clock rule is unit-tested on Linux as well as macOS.

import Foundation

/// User activity inside the app that keeps the shared ground clock awake or wakes it from rest.
enum GroundActivity: Equatable {
    case mouseMove(x: Double, y: Double)
    case mouseDown
    case keyDown
    case scrollWheel
    case windowFocus
}

/// Pure state machine for the shared 30 fps ground clock. Platform code drives `tick(now:)` from
/// a display link (macOS 14+) or a timer (macOS 12 and 13) only while `isRunning` is true.
final class GroundClockCore {
    /// Minimum interval between drawn pictures in seconds, capping 60 Hz and 120 Hz screens at 30 fps.
    static let stepInterval = 0.0318
    /// Largest time step accepted in one tick, in seconds.
    static let maxStep = 0.12
    /// Time constant for speed easing between 0 and 1, in seconds.
    static let speedTau = 0.9
    /// Inactivity duration before the ground slows to rest, in seconds.
    static let restAfter = 120.0
    /// Speed below which a slowing ground stops completely.
    static let stopSpeed = 0.004

    private struct LiveWave {
        var x: Double
        var y: Double
        var at: Double
        var much: Double
    }

    private final class Entry {
        let id: UInt64
        var isVisible: Bool
        var isPaused: Bool
        var waves: [LiveWave] = []
        var active: [Ground.Wave] = []
        var hadWaves = false
        let draw: (Double, [Ground.Wave]) -> Void

        var isActive: Bool { isVisible && !isPaused }

        init(id: UInt64, isVisible: Bool, isPaused: Bool, draw: @escaping (Double, [Ground.Wave]) -> Void) {
            self.id = id
            self.isVisible = isVisible
            self.isPaused = isPaused
            self.draw = draw
        }
    }

    private var entries: [Entry] = []
    private var nextId: UInt64 = 1
    private(set) var time: Double = Ground.still
    private(set) var speed: Double = 1.0
    private(set) var isRunning = false
    private var lastDraw: Double = -Double.infinity
    private var lastStep: Double = 0
    private var lastActivity: Double = 0
    private var lastPointerX: Double = .nan
    private var lastPointerY: Double = .nan

    /// Invoked whenever the clock starts (`true`) or stops (`false`) needing periodic ticks.
    var onRunChanged: ((Bool) -> Void)?

    init(onRunChanged: ((Bool) -> Void)? = nil) {
        self.onRunChanged = onRunChanged
    }

    /// Registers one ground view on the shared clock and returns its token.
    @discardableResult
    func add(
        isVisible: Bool = true,
        isPaused: Bool = false,
        now: Double,
        draw: @escaping (Double, [Ground.Wave]) -> Void
    ) -> UInt64 {
        let first = entries.isEmpty
        let id = nextId
        nextId += 1
        entries.append(Entry(id: id, isVisible: isVisible, isPaused: isPaused, draw: draw))
        if first {
            lastActivity = now
            lastStep = now
            lastDraw = now
            speed = 1.0
            lastPointerX = .nan
            lastPointerY = .nan
        }
        sync(now: now)
        return id
    }

    /// Removes a ground view from the shared clock.
    func remove(_ id: UInt64, now: Double) {
        guard let idx = entries.firstIndex(where: { $0.id == id }) else { return }
        entries.remove(at: idx)
        if entries.isEmpty {
            stopDriver()
        } else {
            sync(now: now)
        }
    }

    /// Updates whether the entry's view is visible on screen (not covered, minimized, hidden, or off-space).
    func setVisible(_ id: UInt64, _ visible: Bool, now: Double) {
        guard let entry = entries.first(where: { $0.id == id }), entry.isVisible != visible else { return }
        entry.isVisible = visible
        if !visible {
            entry.waves.removeAll(keepingCapacity: true)
            entry.active.removeAll(keepingCapacity: true)
            entry.hadWaves = false
        }
        sync(now: now)
    }

    /// Updates whether the entry is explicitly paused.
    func setPaused(_ id: UInt64, _ paused: Bool, now: Double) {
        guard let entry = entries.first(where: { $0.id == id }), entry.isPaused != paused else { return }
        entry.isPaused = paused
        sync(now: now)
    }

    /// Records app-local user input, waking a resting ground.
    func note(_ activity: GroundActivity, now: Double) {
        if case let .mouseMove(x, y) = activity {
            if x == lastPointerX && y == lastPointerY { return }
            lastPointerX = x
            lastPointerY = y
        }
        lastActivity = now
        sync(now: now)
    }

    /// Adds a wave to every active ground whose `origin` closure returns a local coordinate.
    /// Does not reset inactivity, so a resting ground runs only for the duration of the wave.
    func addWave(much: Double, now: Double, origin: (UInt64) -> (x: Double, y: Double)?) {
        var added = false
        for entry in entries where entry.isActive {
            guard let pt = origin(entry.id) else { continue }
            entry.waves.append(LiveWave(x: pt.x, y: pt.y, at: now, much: much))
            added = true
        }
        if added {
            sync(now: now)
        }
    }

    /// Returns currently active waves for one registered ground at `now`.
    func waves(for id: UInt64, now: Double) -> [Ground.Wave] {
        guard let entry = entries.first(where: { $0.id == id }), entry.isActive else { return [] }
        return collectWaves(entry, now: now)
    }

    /// Advances the clock by one display tick at `now` (monotonic seconds).
    func tick(now: Double) {
        guard hasActiveEntry else {
            stopDriver()
            return
        }
        if now - lastDraw < Self.stepInterval {
            return
        }
        let past = min(max(0.0, now - lastStep), Self.maxStep)
        lastStep = now
        lastDraw = now

        let awake = (now - lastActivity) < Self.restAfter
        let goal = awake ? 1.0 : 0.0
        speed += (goal - speed) * (1.0 - exp(-past / Self.speedTau))
        if !awake && speed < Self.stopSpeed {
            speed = 0.0
        }
        time += past * speed

        var anyWaves = false
        for entry in entries where entry.isActive {
            let active = collectWaves(entry, now: now)
            if !active.isEmpty { anyWaves = true }
            if speed > 0 || !active.isEmpty || entry.hadWaves {
                entry.hadWaves = !active.isEmpty
                entry.draw(time, active)
            }
        }

        if !awake && speed == 0 && !anyWaves {
            stopDriver()
        }
    }

    /// Resets clock state cleanly.
    func reset() {
        stopDriver()
        entries.removeAll(keepingCapacity: false)
        time = Ground.still
        speed = 1.0
        lastDraw = -Double.infinity
        lastStep = 0
        lastActivity = 0
        lastPointerX = .nan
        lastPointerY = .nan
    }

    private var hasActiveEntry: Bool {
        entries.contains(where: \.isActive)
    }

    private func hasPendingWaves(now: Double) -> Bool {
        for entry in entries where entry.isActive {
            if entry.hadWaves { return true }
            for w in entry.waves where (now - w.at) < Ground.waveLasts {
                return true
            }
        }
        return false
    }

    private func shouldRun(now: Double) -> Bool {
        guard hasActiveEntry else { return false }
        return (now - lastActivity) < Self.restAfter || speed >= Self.stopSpeed || hasPendingWaves(now: now)
    }

    private func sync(now: Double) {
        if shouldRun(now: now) {
            if !isRunning {
                lastStep = now
                isRunning = true
                onRunChanged?(true)
            }
        } else {
            stopDriver()
        }
    }

    private func stopDriver() {
        guard isRunning else { return }
        isRunning = false
        onRunChanged?(false)
    }

    private func collectWaves(_ entry: Entry, now: Double) -> [Ground.Wave] {
        if entry.waves.isEmpty {
            entry.active.removeAll(keepingCapacity: true)
            return []
        }
        var keep = 0
        entry.active.removeAll(keepingCapacity: true)
        for i in 0..<entry.waves.count {
            let w = entry.waves[i]
            let age = max(0.0, now - w.at)
            if age >= Ground.waveLasts { continue }
            entry.waves[keep] = w
            entry.active.append(Ground.Wave(x: w.x, y: w.y, age: age, much: w.much))
            keep += 1
        }
        if keep < entry.waves.count {
            entry.waves.removeSubrange(keep..<entry.waves.count)
        }
        return entry.active
    }
}
