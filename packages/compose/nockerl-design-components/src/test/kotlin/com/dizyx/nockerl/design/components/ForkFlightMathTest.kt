package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs

class ForkFlightMathTest {
    @Test
    fun `spring uses 95 and 0_95 and settles cleanly from 0 to 1`() {
        assertEquals(95.0, FORK_FLIGHT.stiffness, 1e-9)
        assertEquals(0.95, FORK_FLIGHT.damping, 1e-9)
        val m = Moving(0.0)
        var ms = 0
        while (!isPanelStill(m, 1.0, 300.0) && ms < 3000) {
            m.step(1.0, FORK_FLIGHT)
            ms++
        }
        assertTrue("settled in $ms ms (expected 400..1200)", ms in 401..1199)
        assertTrue("ended close to 1.0: ${m.at}", abs(m.at - 1.0) < 0.002)
    }

    @Test
    fun `row words fade with 1_5 - 2_6x and are gone by 58 percent`() {
        assertEquals(1.0, rowContentOpacity(0.0), 1e-9)
        assertEquals(1.0, rowContentOpacity(0.15), 1e-9)
        assertEquals(1.5 - 2.6 * 0.35, rowContentOpacity(0.35), 1e-5)
        assertTrue(rowContentOpacity(0.57) > 0.0)
        assertEquals(0.0, rowContentOpacity(0.58), 1e-9)
        assertEquals(0.0, rowContentOpacity(1.0), 1e-9)
    }

    @Test
    fun `chip content comes with 2_6x - 0_9 from 35 percent on`() {
        assertEquals(0.0, chipContentOpacity(0.0), 1e-9)
        assertEquals(0.0, chipContentOpacity(0.34), 1e-9)
        assertTrue(chipContentOpacity(0.35) > 0.0)
        assertEquals(2.6 * 0.5 - 0.9, chipContentOpacity(0.5), 1e-5)
        assertEquals(1.0, chipContentOpacity(0.74), 1e-9)
        assertEquals(1.0, chipContentOpacity(1.0), 1e-9)
    }

    @Test
    fun `panel rest is gone after a fifth (1 - 5x) and divider line fades with it`() {
        assertEquals(1.0, panelRestOpacity(0.0), 1e-9)
        assertEquals(0.5, panelRestOpacity(0.1), 1e-5)
        assertEquals(0.0, panelRestOpacity(0.2), 1e-9)
        assertEquals(1.0, forkLineOpacity(0.0), 1e-9)
        assertEquals(0.0, forkLineOpacity(0.25), 1e-9)
    }

    @Test
    fun `visiblePortion returns full box, null when scrolled out, and visible half when half scrolled`() {
        val clip = FlightRect(20f, 100f, 380f, 200f)
        val full = FlightRect(30f, 120f, 360f, 88f)
        assertEquals(full, visiblePortion(full, clip))
        assertNull(visiblePortion(FlightRect(30f, 10f, 360f, 88f), clip))
        assertNull(visiblePortion(FlightRect(30f, 305f, 360f, 88f), clip))
        assertEquals(
            FlightRect(30f, 100f, 360f, 44f),
            visiblePortion(FlightRect(30f, 56f, 360f, 88f), clip),
        )
        assertEquals(
            FlightRect(30f, 256f, 360f, 44f),
            visiblePortion(FlightRect(30f, 256f, 360f, 88f), clip),
        )
    }

    @Test
    fun `resolveFlightTarget and interpolateFlightBox handle in-view, past-right, and past-left chips`() {
        val edges = VisibleEdges(20f, 320f)
        val from = FlightRect(24f, 220f, 380f, 88f)

        val inView = FlightRect(110f, 20f, 100f, 40f)
        val target = resolveFlightTarget(inView, edges)
        assertNull(target.outOfView)
        assertNull(target.clipLeft)
        assertNull(target.clipRight)

        assertEquals(
            FlightFrame(from.left, from.top, from.width, from.height, 0f, 0f, false),
            interpolateFlightBox(from, target, 0f),
        )
        val mid = interpolateFlightBox(from, target, 0.5f)
        assertEquals(mix(from.left, inView.left, 0.5f), mid.left, 1e-4f)
        assertEquals(mix(from.top, inView.top, 0.5f), mid.top, 1e-4f)
        assertEquals(mix(from.width, inView.width, 0.5f), mid.width, 1e-4f)
        assertEquals(mix(from.height, inView.height, 0.5f), mid.height, 1e-4f)
        assertEquals(
            FlightFrame(inView.left, inView.top, inView.width, inView.height, 0f, 0f, false),
            interpolateFlightBox(from, target, 1f),
        )

        val pastRight = FlightRect(480f, 20f, 100f, 40f)
        val rightTarget = resolveFlightTarget(pastRight, edges)
        assertEquals(FlightOutSide.RIGHT, rightTarget.outOfView)
        assertEquals(edges.right, rightTarget.to.left, 1e-4f)
        val rightStart = interpolateFlightBox(from, rightTarget, 0f)
        assertFalse(rightStart.hidden)
        assertEquals(0f, rightStart.cutRight, 1e-4f)
        val rightEnd = interpolateFlightBox(from, rightTarget, 1f)
        assertTrue(rightEnd.hidden)
        assertEquals(edges.right, rightEnd.left, 1e-4f)

        val pastLeft = FlightRect(-180f, 20f, 100f, 40f)
        val leftTarget = resolveFlightTarget(pastLeft, edges)
        assertEquals(FlightOutSide.LEFT, leftTarget.outOfView)
        assertEquals(edges.left - pastLeft.width, leftTarget.to.left, 1e-4f)
        assertTrue(interpolateFlightBox(from, leftTarget, 1f).hidden)
    }

    @Test
    fun `scrollTargetForNew stays put when in view, scrolls for group, and keeps first when all exceed view`() {
        val places =
            listOf(
                RowPiece(0, 80),
                RowPiece(88, 188),
                RowPiece(196, 296),
                RowPiece(304, 404),
                RowPiece(412, 512),
            )

        assertEquals(0, places.scrollsTo(listOf(1, 2), openIndex = 0, viewWidth = 360))

        val scrollGroup = places.scrollsTo(listOf(2, 3), openIndex = 1, viewWidth = 340)
        assertTrue("scrollGroup=$scrollGroup >= 64", scrollGroup >= 64)
        assertTrue(scrollGroup + 340 >= places[3].to)
        assertTrue(places[2].from >= scrollGroup + 100)

        val scrollFirst = places.scrollsTo(listOf(2, 3, 4), openIndex = 1, viewWidth = 220)
        assertTrue(places[2].from >= scrollFirst)
        assertTrue(places[2].to <= scrollFirst + 220)
    }

    @Test
    fun `a long open chip gets narrower at the edge, so the new one behind it has room`() {
        // 40 percent of 360 are 144. With all of its 300 the open one would push the new one out of view.
        val long = listOf(RowPiece(0, 80), RowPiece(88, 388), RowPiece(396, 496))
        for (from in listOf(0, 200)) {
            val scroll = long.scrollsTo(listOf(2), openIndex = 1, viewWidth = 360, from = from)
            assertTrue("from $from it goes to $scroll", long[2].from >= scroll + 144)
            assertTrue("from $from it goes to $scroll", long[2].to + 30 <= scroll + 360)
        }
    }

    private fun List<RowPiece>.scrollsTo(
        new: List<Int>,
        openIndex: Int,
        viewWidth: Int,
        from: Int = 0,
    ): Int = scrollTargetForNew(this, new, openIndex, viewWidth, currentScroll = from, fade = 30, leastHeld = 72)
}
