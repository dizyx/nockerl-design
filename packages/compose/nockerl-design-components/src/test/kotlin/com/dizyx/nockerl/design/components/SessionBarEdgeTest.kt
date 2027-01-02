package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Test

/** Pure width math for widening the closed session pill to fit its widest visible edge label. */
class SessionBarEdgeTest {
    @Test
    fun `widens to label plus 35 on each side, leaves wide pills unchanged, and caps at available room`() {
        // label 200 and chips 130 -> 200 + 2 * 35 = 270
        assertEquals(270, pillWidthForEdge(chipsWidth = 130, labelWidth = 200, maxWidth = 680, shoulder = 35))
        // chips already wide enough -> stays at chips width
        assertEquals(260, pillWidthForEdge(chipsWidth = 260, labelWidth = 120, maxWidth = 680, shoulder = 35))
        // label + 70 exceeds available room -> caps at room
        assertEquals(400, pillWidthForEdge(chipsWidth = 130, labelWidth = 380, maxWidth = 400, shoulder = 35))
        // no edge label -> stays at chips width
        assertEquals(130, pillWidthForEdge(chipsWidth = 130, labelWidth = 0, maxWidth = 680, shoulder = 35))
        // capped by 680 max closed width
        assertEquals(680, pillWidthForEdge(chipsWidth = 130, labelWidth = 650, maxWidth = 680, shoulder = 35))
        // tight container cap
        assertEquals(250, pillWidthForEdge(chipsWidth = 130, labelWidth = 200, maxWidth = 250, shoulder = 35))
    }
}
