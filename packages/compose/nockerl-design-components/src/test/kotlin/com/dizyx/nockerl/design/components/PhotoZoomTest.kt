package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Test

/** One photo as large as the screen: where it stands there, and what goes on when somebody goes closer. */
class PhotoZoomTest {
    @Test
    fun `it is as large as the screen allows, and a small one is not blown up more than twice`() {
        val expected =
            mapOf(
                Extent(2000.0, 1000.0) to Frame(0.0, 50.0, 1000.0, 500.0),
                Extent(600.0, 1200.0) to Frame(350.0, 0.0, 300.0, 600.0),
                Extent(60.0, 40.0) to Frame(440.0, 260.0, 120.0, 80.0),
            )
        for ((size, frame) in expected) assertEquals("$size", frame, fitted(size, ROOM))
    }

    @Test
    fun `on its way it is in between`() {
        val (one, other) = Frame(0.0, 100.0, 50.0, 60.0) to Frame(100.0, 0.0, 150.0, 260.0)
        val seen = listOf(0.0, 0.5, 1.0).map { between(one, other, it) }
        assertEquals(listOf(one, Frame(50.0, 50.0, 100.0, 160.0), other), seen)
    }

    @Test
    fun `what lies below the finger stays there, however often somebody goes closer`() {
        var zoom = Zoom.FAR
        // 200 to the right of the middle, and 50 above it.
        for (scale in listOf(2.0, 3.5, 6.0)) {
            zoom = zoomed(zoom, scale, 700.0, 250.0, PHOTO, ROOM)
            assertEquals("$scale", 200.0, 200 * zoom.scale + zoom.x, 0.5)
            assertEquals("$scale", -50.0, -50 * zoom.scale + zoom.y, 0.5)
        }
    }

    @Test
    fun `it goes no closer than eight times, and never further away than the whole photo`() {
        assertEquals(8.0, zoomed(Zoom.FAR, 20.0, 500.0, 300.0, PHOTO, ROOM).scale, 0.0)
        assertEquals(Zoom.FAR, zoomed(Zoom(2.0, 100.0, 50.0), 0.2, 0.0, 0.0, PHOTO, ROOM))
    }

    @Test
    fun `no edge of it comes into the screen, and a side with room stays in the middle`() {
        // Twice as large, it is 2000 by 1000 on a screen of 1000 by 600.
        assertEquals(Zoom(2.0, 500.0, -200.0), held(Zoom(2.0, 9999.0, -9999.0), PHOTO, ROOM))
        assertEquals(Zoom(1.1, 30.0, 0.0), held(Zoom(1.1, 30.0, 40.0), PHOTO, ROOM))
    }

    @Test
    fun `a double tap goes as close as the photo has pixels, and back`() {
        val near = closer(Zoom.FAR, 500.0, 300.0, Extent(3000.0, 1500.0), PHOTO, ROOM)
        assertEquals(3.0, near.scale, 0.0)
        assertEquals(Zoom.FAR, closer(near, 100.0, 100.0, Extent(3000.0, 1500.0), PHOTO, ROOM))
        // One with few pixels, and one with very many.
        for ((width, scale) in listOf(800.0 to 2.0, 90_000.0 to 4.0)) {
            assertEquals(scale, closer(Zoom.FAR, 0.0, 0.0, Extent(width, width / 2), PHOTO, ROOM).scale, 0.0)
        }
    }

    private companion object {
        val ROOM = Extent(1000.0, 600.0)
        val PHOTO = Extent(1000.0, 500.0)
    }
}
