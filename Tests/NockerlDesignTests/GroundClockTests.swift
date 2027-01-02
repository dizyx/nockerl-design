import Foundation
import XCTest
@testable import NockerlDesign

final class GroundClockTests: XCTestCase {
    func testCapsAt30FpsOn60HzAnd120HzDisplays() {
        for refreshHz in [60.0, 120.0] {
            let clock = GroundClockCore()
            var draws = 0
            var lastTime = 0.0
            let step = 1.0 / refreshHz
            clock.add(now: 0) { t, _ in
                draws += 1
                lastTime = t
            }
            XCTAssertTrue(clock.isRunning)
            XCTAssertEqual(clock.time, Ground.still, accuracy: 1e-9)

            // Simulate exactly 2 seconds of vsync ticks.
            let totalTicks = Int(refreshHz * 2.0)
            for i in 1...totalTicks {
                clock.tick(now: Double(i) * step)
            }
            XCTAssertEqual(draws, 60, "expected 30 fps (60 frames in 2 s) on \(refreshHz) Hz display, got \(draws)")
            XCTAssertEqual(lastTime, Ground.still + 2.0, accuracy: 0.05)
        }
    }

    func testStepIsClampedTo120ms() {
        let clock = GroundClockCore()
        var drawnTime = 0.0
        clock.add(now: 0) { t, _ in drawnTime = t }
        clock.tick(now: 5.0) // Large stall (e.g. sleep or window unhide)
        XCTAssertEqual(drawnTime, Ground.still + 0.12, accuracy: 1e-6)
    }

    func testRestsAfterTwoMinutesAndStopsDriverCompletely() {
        var runStates: [Bool] = []
        let clock = GroundClockCore { runStates.append($0) }
        var drawsAfterRest = 0
        clock.add(now: 0) { _, _ in
            if !clock.isRunning { drawsAfterRest += 1 }
        }
        XCTAssertEqual(runStates, [true])

        // Tick at 30 fps up to 119.9 s: still awake at speed ~1.
        var now = 0.0
        while now < 119.9 {
            now += 1.0 / 30.0
            clock.tick(now: now)
        }
        XCTAssertTrue(clock.isRunning)
        XCTAssertEqual(clock.speed, 1.0, accuracy: 1e-6)

        // Continue past 120 s: speed eases down with tau = 0.9 s and stops below 0.004 (~5 s later).
        while now < 130.0 && clock.isRunning {
            now += 1.0 / 30.0
            clock.tick(now: now)
        }
        XCTAssertFalse(clock.isRunning, "clock must stop its display link / timer once rested")
        XCTAssertEqual(clock.speed, 0.0)
        XCTAssertEqual(runStates, [true, false])
        XCTAssertLessThan(now, 127.0, "rest easing with tau=0.9s to 0.004 takes ~5s after 120s")
        XCTAssertGreaterThan(now, 123.0, "rest easing must be gradual, not abrupt")
        XCTAssertEqual(drawsAfterRest, 0)
    }

    func testEachActivityKindWakesFromRestAndDuplicateMouseMoveDoesNot() {
        let activities: [GroundActivity] = [
            .mouseMove(x: 100, y: 200),
            .mouseDown,
            .keyDown,
            .scrollWheel,
            .windowFocus,
        ]

        for activity in activities {
            let clock = GroundClockCore()
            clock.add(now: 0) { _, _ in }
            // Establish a known pointer position before resting.
            clock.note(.mouseMove(x: 10, y: 20), now: 1.0)
            var now = 1.0
            while clock.isRunning && now < 135.0 {
                now += 1.0 / 30.0
                clock.tick(now: now)
            }
            XCTAssertFalse(clock.isRunning, "failed to reach rest before testing \(activity)")

            // Duplicate mouse coordinate must NOT wake.
            clock.note(.mouseMove(x: 10, y: 20), now: now + 1.0)
            XCTAssertFalse(clock.isRunning, "identical mouse coordinate must not wake clock")

            // Real activity wakes immediately.
            clock.note(activity, now: now + 2.0)
            XCTAssertTrue(clock.isRunning, "\(activity) must wake resting clock")

            // Advancing ticks eases speed back toward 1.
            clock.tick(now: now + 2.05)
            XCTAssertGreaterThan(clock.speed, 0.0)
        }
    }

    func testWaveWakesRestingGroundOnlyForWaveDuration() {
        var runStates: [Bool] = []
        let clock = GroundClockCore { runStates.append($0) }
        var receivedWaves = 0
        var finalWaveCount = -1
        let id = clock.add(now: 0) { _, waves in
            if !waves.isEmpty { receivedWaves += 1 }
            finalWaveCount = waves.count
        }

        // Let the ground come to rest.
        var now = 0.0
        while clock.isRunning && now < 135.0 {
            now += 1.0 / 30.0
            clock.tick(now: now)
        }
        XCTAssertFalse(clock.isRunning)
        let restedTime = clock.time
        runStates.removeAll()

        // Trigger a wave while resting.
        let waveStart = now + 5.0
        clock.addWave(much: 1.0, now: waveStart) { entryId in
            entryId == id ? (x: 400, y: 600) : nil
        }
        XCTAssertTrue(clock.isRunning, "wave must wake resting clock")
        XCTAssertEqual(runStates, [true])

        // Tick through the wave duration (4.5 s).
        now = waveStart
        while clock.isRunning && now < waveStart + 6.0 {
            now += 1.0 / 30.0
            clock.tick(now: now)
        }
        XCTAssertFalse(clock.isRunning, "clock must return to rest after wave finishes")
        XCTAssertEqual(runStates, [true, false])
        XCTAssertGreaterThan(receivedWaves, 100)
        XCTAssertEqual(finalWaveCount, 0, "final frame after wave ends clears waves")
        XCTAssertEqual(clock.time, restedTime, accuracy: 1e-9, "background drift stays rested during a wave")
        XCTAssertGreaterThanOrEqual(now - waveStart, Ground.waveLasts)
        XCTAssertLessThan(now - waveStart, Ground.waveLasts + 0.1)
    }

    func testTwoGroundsShareTimeAndStopWhenLastLeavesOrHides() {
        var runStates: [Bool] = []
        let clock = GroundClockCore { runStates.append($0) }
        var timesA: [Double] = []
        var timesB: [Double] = []
        let a = clock.add(now: 0) { t, _ in timesA.append(t) }
        let b = clock.add(now: 0) { t, _ in timesB.append(t) }
        XCTAssertEqual(runStates, [true])

        clock.tick(now: 0.04)
        clock.tick(now: 0.08)
        XCTAssertEqual(timesA.count, 2)
        XCTAssertEqual(timesB.count, 2)
        XCTAssertEqual(timesA, timesB)

        // First ground leaves; second keeps running.
        clock.remove(a, now: 0.10)
        XCTAssertTrue(clock.isRunning)
        clock.tick(now: 0.12)
        XCTAssertEqual(timesA.count, 2)
        XCTAssertEqual(timesB.count, 3)

        // Second ground becomes hidden -> driver stops immediately.
        clock.setVisible(b, false, now: 0.14)
        XCTAssertFalse(clock.isRunning)
        XCTAssertEqual(runStates, [true, false])

        // Second ground becomes visible again -> resumes.
        clock.setVisible(b, true, now: 0.20)
        XCTAssertTrue(clock.isRunning)

        // Paused stops it again.
        clock.setPaused(b, true, now: 0.22)
        XCTAssertFalse(clock.isRunning)

        // Unpaused resumes, then removing last entry stops.
        clock.setPaused(b, false, now: 0.25)
        XCTAssertTrue(clock.isRunning)
        clock.remove(b, now: 0.26)
        XCTAssertFalse(clock.isRunning)
    }
}
