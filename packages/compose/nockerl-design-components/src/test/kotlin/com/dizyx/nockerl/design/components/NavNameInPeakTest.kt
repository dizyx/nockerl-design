package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.NavLineShape.TOP
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** The peak across the top of a screen, and the one name in it. */
class NavNameInPeakTest {
    @Test
    fun `at an edge, the other half of the peak gets what is missing there`() {
        val table =
            listOf(
                listOf(30.0, 56.0, 118.6, 207.3),
                listOf(30.0, 86.0, 216.6, 403.2),
                listOf(30.0, 158.0, 560.0, 560.0),
                listOf(139.0, 56.0, 118.6, 118.6),
                listOf(139.0, 86.0, 216.6, 294.2),
                listOf(358.0, 56.0, 152.3, 118.6),
                listOf(358.0, 86.0, 348.2, 216.6),
                listOf(413.0, 56.0, 207.3, 118.6),
            )
        for ((at, away, before, after) in table) {
            val peak = peak(at, away)
            assertEquals("$at, $away", listOf(before, after), listOf(peak.before, peak.after).map { it.short() })
            assertEquals("the tip stays where the finger is", at to away, peak.run { this.at to deep })
        }
    }

    @Test
    fun `a name is as large as it has room, and stands above the finger as far as it can`() {
        // Where the finger is, how wide the name is in its full size, and then: its size, its middle, its upper edge.
        val table =
            listOf(
                listOf(30.0, 40.0, 90.0) to listOf(18.3, 39.8, 7.0, 1.0),
                listOf(30.0, 40.0, 305.0) to listOf(8.4, 54.2, 7.0, 0.0),
                listOf(30.0, 56.0, 305.0) to listOf(14.4, 82.5, 7.0, 1.0),
                listOf(30.0, 86.0, 305.0) to listOf(26.0, 137.8, 9.1, 1.0),
                listOf(30.0, 158.0, 305.0) to listOf(32.0, 166.5, 26.0, 1.0),
                listOf(221.0, 56.0, 90.0) to listOf(27.5, 221.0, 7.0, 1.0),
                listOf(221.0, 56.0, 305.0) to listOf(14.1, 221.0, 7.0, 1.0),
                listOf(221.0, 86.0, 305.0) to listOf(25.6, 221.0, 9.1, 1.0),
                listOf(358.0, 56.0, 90.0) to listOf(29.2, 352.0, 7.0, 1.0),
                listOf(358.0, 86.0, 305.0) to listOf(27.6, 297.3, 9.1, 1.0),
                listOf(358.0, 158.0, 305.0) to listOf(32.0, 276.5, 26.0, 1.0),
            )
        for ((where, goal) in table) {
            val (at, away, wide) = where
            val name = peak(at, away).nameIn(wide, 32.0, SCREEN)
            assertEquals("$where", goal, name.run { listOf(FULL * scale, middle, top, seen).map { it.short() } })
        }
    }

    @Test
    fun `it never sticks out of its peak, and neither does its organization`() {
        var seen = 0
        // With large letters, both of them are larger.
        for ((full, groupFull) in listOf(FULL to 14.0, 40.0 to 25.0)) {
            for (screen in listOf(360.0, SCREEN, 590.0)) {
                for (at in 0..screen.toInt() step 13) {
                    for (away in 28..240 step 6) {
                        val peak = peak(at.toDouble(), away.toDouble(), screen)
                        for (wide in 20..600 step 60) {
                            val group = groupFull * 4
                            val name = peak.nameIn(wide.toDouble(), group, screen, full, groupFull)
                            val where = "$wide wide, with the finger at $at, $away, on $screen"
                            val end = name.top + full * name.scale
                            if (name.seen > 0) peak.holds(name.middle, wide * name.scale, end, screen, where)
                            val below = name.groupTop + groupFull
                            if (name.groupSeen > 0) peak.holds(name.groupMiddle, group, below, screen, "below: $where")
                            if (name.seen == 1.0) seen++
                        }
                    }
                }
            }
        }
        assertTrue("most of them can be read: $seen", seen > 40_000)
    }

    @Test
    fun `nothing of it jumps while the finger moves`() {
        fun List<NavNameInPeak>.jump(of: NavNameInPeak.() -> Double) =
            map(of).zipWithNext { one, next -> next - one }.maxOf(Math::abs)
        val along = List(SCREEN.toInt()) { peak(it.toDouble(), 90.0).nameIn(160.0, 32.0, SCREEN) }
        val down = List(200) { peak(100.0, 28.0 + it).nameIn(160.0, 32.0, SCREEN) }
        assertTrue("its middle goes with the finger", along.jump { middle } < 1.6)
        assertTrue("its size, along the line", along.jump { FULL * scale } < 0.3)
        assertTrue("its size, on the way down", down.jump { FULL * scale } < 1.6)
        assertTrue("its place", down.jump { top } < 0.5 && down.jump { groupTop } < 2)
        assertTrue("how much one sees of it", down.jump { seen } < 0.4 && down.jump { groupSeen } < 0.7)
    }

    /** Both ends of something that ends so far [below] the line stand on the ground of the line, and on the screen. */
    private fun NavLinePeak.holds(
        middle: Double,
        wide: Double,
        below: Double,
        screen: Double,
        words: String,
    ) {
        val left = 1 - below / deep
        val (from, to) = middle - wide / 2 to middle + wide / 2
        assertTrue("$words: $from, $to", from >= at - before * left - 0.01 && to <= at + after * left + 0.01)
        assertTrue("$words, on the screen: $from, $to", from >= 0 && to <= screen)
    }

    private fun peak(
        at: Double,
        away: Double,
        screen: Double = SCREEN,
    ) = (away - NAV_PEAK_DEEP).let { peakAcross(at, it, TOP.feetAt(it), screen) }

    private fun Double.short(): Double = Math.round(this * 10) / 10.0

    private companion object {
        /** A phone that is folded, and the size of a name that has room. */
        const val SCREEN = 443.0
        const val FULL = 32.0
    }
}
