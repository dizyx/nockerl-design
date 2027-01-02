package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Rect
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.atan

/**
 * Pure-JVM tests for [CutCardMotion], [cutCardHeadPose], [cutCardStripSizes], [CutCardClock], and
 * RTL/LTR [hitTestSlantedStrip].
 */
class CutCardMotionTest {
    @Test
    fun `slantedCutPx holds one 3-degree angle across widths and beside mode`() {
        assertEquals(22f, slantedCutPx(CUT_ANGLE_RAD, 419f), 0.01f)
        assertEquals(39f, slantedCutPx(CUT_ANGLE_RAD, 752f), 0.01f)
        assertEquals(26f, slantedCutPx(CUT_ANGLE_RAD, 500f), 0.01f)
    }

    @Test
    fun `cutCardHeadPose places stacked closed names and signs along the slant with quarter-cut end shift`() {
        val cut = 22f
        val first = cutCardHeadPose(0, 5, false, false, false, 419f, 886f, 192f, cut, 96f, 1f)
        val mid = cutCardHeadPose(2, 5, false, false, false, 419f, 886f, 192f, cut, 96f, 1f)
        val last = cutCardHeadPose(4, 5, false, false, false, 419f, 886f, 192f, cut, 96f, 1f)

        assertEquals(cut / 4.0, mid.wy - first.wy, 0.01)
        assertEquals(cut / 4.0, last.wy - mid.wy, 0.01)
        assertEquals(20.0, mid.wx, 0.01)
        assertEquals(419.0 - 44.0, mid.sx, 0.01)
        val expectedDeg = -atan(22.0 / 419.0) * 180.0 / PI
        assertEquals(expectedDeg, mid.wrDeg, 0.001)
        assertEquals(expectedDeg, mid.srDeg, 0.001)
        val slope = (mid.sy - mid.wy) / (mid.sx - mid.wx)
        assertEquals(-22.0 / 419.0, slope, 0.0001)
    }

    @Test
    fun `the name of an open part has the same distance to the line above it and to its rows at every width`() {
        for (density in listOf(1f, 2.625f)) {
            fun openAt(
                wideDp: Float,
                index: Int,
            ): Triple<Double, Double, Double> {
                val wide = wideDp * density
                val cut = slantedCutPx(CUT_ANGLE_RAD, wide)
                val head = 96f * density + cutCardHeadLowerPx(index, cut, isBeside = false, density)
                val pose =
                    cutCardHeadPose(
                        index,
                        5,
                        false,
                        true,
                        false,
                        wide,
                        886f * density,
                        400f * density,
                        cut,
                        head,
                        density,
                    )
                // The line, where the name begins. The first part has a straight edge above it.
                val line = if (index == 0) 0.0 else cut * (1.0 - 20.0 / wideDp)
                return Triple((pose.wy - line) / density, (head - pose.wy) / density, pose.sy - pose.wy)
            }
            for (index in listOf(0, 1, 2, 4)) {
                val (air, rows, sign) = openAt(419f, index)
                assertEquals(if (index == 0) 51.0 else 51.0 - 21.0, air, 0.5)
                assertEquals(45.0, rows, 0.01)
                assertEquals(0.0, sign, 0.01)
                for (wide in listOf(420f, 600f, 717f, 829f, 940f, 979f)) {
                    val (airThere, rowsThere, signThere) = openAt(wide, index)
                    assertEquals(air, airThere, 0.5)
                    assertEquals(45.0, rowsThere, 0.01)
                    assertEquals(0.0, signThere, 0.01)
                }
            }
        }
        // A narrower phone, and parts beside each other, stay as they are.
        assertEquals(0f, cutCardHeadLowerPx(2, slantedCutPx(CUT_ANGLE_RAD, 366f), isBeside = false, density = 1f), 0f)
        assertEquals(0f, cutCardHeadLowerPx(2, slantedCutPx(CUT_ANGLE_RAD, 500f), isBeside = true, density = 1f), 0f)
    }

    @Test
    fun `cutCardHeadPose mirrors stacked and beside poses in RTL`() {
        val stackRtl = cutCardHeadPose(2, 5, false, false, true, 419f, 886f, 192f, 22f, 96f, 1f)
        assertEquals(419.0 - 20.0, stackRtl.wx, 0.01)
        assertEquals(44.0, stackRtl.sx, 0.01)
        assertTrue(stackRtl.wrDeg > 0.0)

        val besideLtr = cutCardHeadPose(1, 5, true, false, false, 1280f, 500f, 104f, 26f, 108f, 1f)
        val besideRtl = cutCardHeadPose(1, 5, true, false, true, 1280f, 500f, 104f, 26f, 108f, 1f)
        assertEquals(104.0 - besideLtr.sx, besideRtl.sx, 0.01)
        assertEquals(-besideLtr.srDeg, besideRtl.srDeg, 0.001)
        assertEquals(-besideLtr.wrDeg, besideRtl.wrDeg, 0.001)
    }

    @Test
    fun `cutCardStripSizes fills page room when closed, floors closed parts at 74 plus cut, and sizes beside mode`() {
        val least = FloatArray(5) { 74f }
        val stackedClosed = cutCardStripSizes(5, -1, false, 419f, 886f, 0f, 96f, least, 1f)
        assertEquals(886f, stackedClosed.cardHigh, 1f)

        val stackedOverflow = cutCardStripSizes(5, 0, false, 419f, 886f, 800f, 96f, least, 1f)
        assertEquals(96f + 800f + 22f, stackedOverflow.sizes[0], 0.5f)
        assertEquals(74f + 22f, stackedOverflow.sizes[1], 0.5f)
        assertTrue(stackedOverflow.cardHigh > 886f)

        val besideClosed = cutCardStripSizes(5, -1, true, 1200f, 700f, 0f, 108f, least, 1f)
        assertEquals(500f, besideClosed.cardHigh, 0.5f)
        assertEquals(besideClosed.sizes[0], besideClosed.sizes[4], 0.5f)

        val besideOpen = cutCardStripSizes(5, 2, true, 1200f, 700f, 450f, 108f, least, 1f)
        assertEquals(108f + 450f + 34f, besideOpen.cardHigh, 0.5f)
        assertEquals(104f, besideOpen.sizes[0], 0.5f)
        assertTrue(besideOpen.sizes[2] > 800f)
    }

    @Test
    fun `CutStripMotion overshoots gently in stacked mode with 60ms sign delay and fades content cleanly`() {
        val start = CutHeadPose(20.0, 90.0, -3.0, 375.0, 70.0, -3.0)
        val end = CutHeadPose(20.0, 51.0, 0.0, 375.0, 51.0, 0.0)
        val m = CutStripMotion(180.0, start, isOpen = false)
        m.sizeTo = 420.0
        m.poseTo = end
        m.isOpen = true
        m.hasContent = true
        m.signWait = CUT_SIGN_DELAY_MS
        m.contentWait = CUT_COMES_WAIT_MS

        var maxWr = Double.NEGATIVE_INFINITY
        var srAt50 = 0.0
        var wrAt50 = 0.0
        var alphaAt100 = 0f
        var alphaAt500 = 0f
        for (ms in 1..900) {
            m.step(isBeside = false)
            if (m.wrDeg.at > maxWr) maxWr = m.wrDeg.at
            if (ms == 50) {
                wrAt50 = m.wrDeg.at
                srAt50 = m.srDeg.at
            }
            if (ms == 100) alphaAt100 = m.contentAlpha
            if (ms == 500) alphaAt500 = m.contentAlpha
        }
        assertEquals(-3.0, srAt50, 0.0001)
        assertTrue(wrAt50 > -2.5)
        assertTrue("stacked rotation must overshoot 0, max=$maxWr", maxWr > 0.2)
        assertTrue(abs(m.wrDeg.at) < 0.05)
        assertEquals(0f, alphaAt100, 0.001f)
        assertEquals(1f, alphaAt500, 0.001f)

        // Closing fades content out in 200ms.
        m.isOpen = false
        m.poseTo = start
        m.sizeTo = 180.0
        repeat(100) { m.step(isBeside = false) }
        assertEquals(0.5, m.content, 0.01)
        repeat(100) { m.step(isBeside = false) }
        assertEquals(0.0, m.content, 0.001)
    }

    @Test
    fun `hitTestSlantedStrip handles RTL stacked boundaries`() {
        val rects = arrayOf(Rect(0f, 0f, 400f, 190f), Rect(0f, 171f, 400f, 251f))
        // In RTL stacked, strip 0's bottom slopes down-right from (0, 168) to (400, 190).
        // Bottom-right corner (390, 185) belongs to strip 0; top-left corner (10, 180) belongs to strip 1.
        assertEquals(0, hitTestSlantedStrip(390f, 185f, rects, cutPx = 22f, isRow = false, isRtl = true))
        assertEquals(1, hitTestSlantedStrip(10f, 180f, rects, cutPx = 22f, isRow = false, isRtl = true))
        assertEquals(-1, hitTestSlantedStrip(200f, 180.5f, rects, cutPx = 22f, isRow = false, isRtl = true))
    }
}
