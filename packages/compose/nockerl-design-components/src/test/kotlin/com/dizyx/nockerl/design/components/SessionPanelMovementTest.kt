package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs

class SessionPanelMovementTest {
    @Test
    fun `one progress drives corner, opacities, and plus angle across 0 to 1`() {
        assertEquals(CORNER_CLOSED, panelCorner(0.0), 1e-6)
        assertEquals(CORNER_OPEN, panelCorner(1.0), 1e-6)
        assertEquals(29.5, panelCorner(0.5), 1e-6)

        assertEquals(0.0, panelOpacity(0.0), 1e-6)
        assertEquals(0.0, panelOpacity(0.3), 1e-6)
        assertTrue(panelOpacity(0.65) in 0.4..0.6)
        assertEquals(1.0, panelOpacity(1.0), 1e-6)

        assertEquals(0.0, lineOpacity(0.05), 1e-6)
        assertEquals(1.0, lineOpacity(0.35), 1e-6)

        assertEquals(1.0, runsOpacity(0.0), 1e-6)
        assertTrue(runsOpacity(0.15) in 0.4..0.7)
        assertEquals(0.0, runsOpacity(1.0 / 3.0), 1e-6)
        assertEquals(0.0, runsOpacity(0.8), 1e-6)

        assertEquals(0.0, plusAngle(0.0), 1e-6)
        assertEquals(22.5, plusAngle(0.5), 1e-6)
        assertEquals(45.0, plusAngle(1.0), 1e-6)
    }

    @Test
    fun `page opacities never show old and new pages at the same time`() {
        for (i in 0..1000) {
            val p = i / 1000.0
            val (oldOp, newOp) = pageOpacities(p)
            assertTrue("both visible at p=$p: old=$oldOp new=$newOp", oldOp == 0.0 || newOp == 0.0)
            if (p >= 1.0 / 3.0) assertEquals(0.0, oldOp, 1e-9)
            if (p <= 0.4) assertEquals(0.0, newOp, 1e-9)
        }
        assertEquals(1.0 to 0.0, pageOpacities(0.0))
        assertEquals(0.0 to 1.0, pageOpacities(1.0))
    }

    @Test
    fun `peak tip tracks target center and clamps cleanly when out of view`() {
        assertEquals(120f, clampedTipX(134f, 14f, 400f, 14f, 386f, 11f), 1e-3f)
        // Scrolled off left edge -> stops at start of line + peakHalfW.
        assertEquals(11f, clampedTipX(5f, 14f, 400f, 14f, 386f, 11f), 1e-3f)
        // Scrolled off right edge -> stops at end of line - peakHalfW.
        assertEquals(375f, clampedTipX(420f, 14f, 400f, 14f, 386f, 11f), 1e-3f)
        // Very narrow line -> centered.
        assertEquals(8f, clampedTipX(100f, 0f, 200f, 0f, 16f, 11f), 1e-3f)
    }

    @Test
    fun `open and close springs settle cleanly and reverse mid-flight without jumping`() {
        // Each 60fps frame is ~16ms; Moving.step advances by 1ms.
        val m = Moving(0.0)
        var frames = 0
        while (!isPanelStill(m, 1.0, 300.0) && frames < 120) {
            repeat(16) { m.step(1.0, PANEL_OPEN) }
            frames++
        }
        assertTrue("open spring settled in $frames frames", frames in 15..60)
        assertTrue(abs(m.at - 1.0) < 0.01)

        // Reverse mid-flight while opening: starts with positive velocity and turns around smoothly.
        val rev = Moving(0.0)
        repeat(6) { repeat(16) { rev.step(1.0, PANEL_OPEN) } }
        val beforeReverse = rev.at
        assertTrue(beforeReverse in 0.1..0.95)
        var maxJump = 0.0
        var prev = beforeReverse
        var closeFrames = 0
        while (!isPanelStill(rev, 0.0, 300.0) && closeFrames < 120) {
            repeat(16) { rev.step(0.0, PANEL_CLOSE) }
            maxJump = maxOf(maxJump, abs(rev.at - prev))
            prev = rev.at
            closeFrames++
        }
        assertTrue("reversed spring settled in $closeFrames frames", closeFrames in 10..60)
        assertTrue("no single-frame jump on reversal ($maxJump)", maxJump < 0.25)
        assertTrue(abs(rev.at) < 0.01)
    }
}
