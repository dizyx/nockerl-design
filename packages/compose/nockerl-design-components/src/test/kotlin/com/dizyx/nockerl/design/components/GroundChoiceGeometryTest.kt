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

    @Test
    fun `rowOpenGrow holds the open strip at 230 below 637 and matches 2_7 from 640 on`() {
        val overlap = 27f
        val openMin = rowOpenMinDp(1f).value
        assertEquals(230f, openMin, 0.001f)

        // At 560: open strip is 230, closed strips are 74.14.
        val grow560 = rowOpenGrow(560f, overlap, openMin, count = 8)
        val span560 = 560f + 7f * overlap
        assertEquals(230f, span560 * grow560 / (7f + grow560), 0.01f)
        assertEquals(74.14f, span560 / (7f + grow560), 0.02f)

        // At 600: still 230.
        val grow600 = rowOpenGrow(600f, overlap, openMin, count = 8)
        val span600 = 600f + 7f * overlap
        assertEquals(230f, span600 * grow600 / (7f + grow600), 0.01f)

        // From 640 on: exact 2.7 share, unchanged from before.
        assertEquals(2.7f, rowOpenGrow(640f, overlap, openMin, count = 8), 0.0001f)
        assertEquals(2.7f, rowOpenGrow(720f, overlap, openMin, count = 8), 0.0001f)
    }

    @Test
    fun `font scale widens the row threshold and the open strip floor without shrinking below 560`() {
        // Below 1.0 never drops the row threshold below 560.
        assertEquals(560f, rowMinWidthDp(0.85f).value, 0.001f)
        assertEquals(560f, rowMinWidthDp(1.0f).value, 0.001f)

        // At 1.3 font scale: row threshold rises to 728 and open floor rises to 63 + 167 * 1.3 = 280.1.
        assertEquals(728f, rowMinWidthDp(1.3f).value, 0.01f)
        val openMin13 = rowOpenMinDp(1.3f).value
        assertEquals(280.1f, openMin13, 0.01f)

        // At 760 with 1.3 font scale, the open strip grows past the 2.7 share to reach 280.1.
        val grow760 = rowOpenGrow(760f, 27f, openMin13, count = 8)
        val span760 = 760f + 7f * 27f
        assertTrue(grow760 > 2.7f)
        assertEquals(280.1f, span760 * grow760 / (7f + grow760), 0.01f)
    }
}
