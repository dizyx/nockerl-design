package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Rect
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Pure-JVM geometry tests for [hitTestGroundStrip] covering slanted boundaries and the 3 px gap in
 * both row and stacked strip layouts.
 */
class GroundChoiceGeometryTest {
    @Test
    fun `hitTestGroundStrip handles row slanted boundaries and gaps accurately`() {
        // Two strips in row mode: height = 220, cut = 30, gap = 3 (overlap = 27).
        // Strip 0: x = 0..200; right cut goes from (200, 0) to (170, 220).
        // Strip 1: x = 173..373; left cut goes from (203, 0) to (173, 220).
        val rects = arrayOf(Rect(0f, 0f, 200f, 220f), Rect(173f, 0f, 373f, 220f))
        // Top-right corner of Strip 0 at (195, 10): inside Strip 1's rect (x >= 173), belongs to Strip 0.
        assertEquals(0, hitTestGroundStrip(195f, 10f, rects, cutPx = 30f, isRow = true))
        // Bottom-left corner of Strip 1 at (178, 210): inside Strip 0's rect (x <= 200), belongs to Strip 1.
        assertEquals(1, hitTestGroundStrip(178f, 210f, rects, cutPx = 30f, isRow = true))
        // Middle of the 3px gap at y = 110 (Strip 0 right edge = 185, Strip 1 left edge = 188):
        assertEquals(-1, hitTestGroundStrip(186.5f, 110f, rects, cutPx = 30f, isRow = true))
        assertTrue(hitTestGroundStrip(100f, 110f, rects, cutPx = 30f, isRow = true) == 0)
    }

    @Test
    fun `hitTestGroundStrip handles stacked slanted boundaries and gaps accurately`() {
        // Two strips in stacked mode: width = 400, cut = 22, gap = 3 (overlap = 19).
        // Strip 0: y = 0..190; bottom cut goes from (0, 190) to (400, 168).
        // Strip 1: y = 171..251; top cut goes from (0, 193) to (400, 171).
        val rects = arrayOf(Rect(0f, 0f, 400f, 190f), Rect(0f, 171f, 400f, 251f))
        assertEquals(0, hitTestGroundStrip(10f, 185f, rects, cutPx = 22f, isRow = false))
        assertEquals(1, hitTestGroundStrip(390f, 180f, rects, cutPx = 22f, isRow = false))
        assertEquals(-1, hitTestGroundStrip(200f, 180.5f, rects, cutPx = 22f, isRow = false))
    }
}
