package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.NavLineShape.SIDE
import com.dizyx.nockerl.design.components.NavLineShape.TOP
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.roundToInt

/** Where everything stands on a screen, and how much one sees of it in each moment. */
class NavLineMeasuresTest {
    private fun stops(vararg names: String) = names.map { NockerlNavStop(it.lowercase(), it) }

    private val garden =
        NavSigns(
            project = NockerlNavStop("greenhouse", "Greenhouse"),
            sessions = stops("Main", "PM", "Builder 1"),
            others = stops("Watering"),
            places = stops("Inbox", "Files"),
            groups = listOf(NockerlNavGroup("Garden", stops("Pond"))),
        )

    private fun roomOn(
        width: Int,
        height: Int,
    ) = garden.roomOn(NavLineScreen(width.toDouble(), height.toDouble()), open = setOf("main"))

    @Test
    fun `where the line stands, and where the page begins`() {
        /** At rest, the page, with the names, beside the page, with all projects. */
        fun NavLineRoom.look() = listOf(shape, base.toInt(), strip.toInt(), outBase.toInt(), isBeside, allBase.toInt())
        val table =
            mapOf(
                (1280 to 800) to listOf(SIDE, 44, 76, 256, true, 430),
                (1000 to 800) to listOf(SIDE, 44, 76, 256, true, 430),
                (999 to 800) to listOf(SIDE, 44, 76, 256, false, 430),
                (852 to 883) to listOf(SIDE, 44, 76, 256, false, 430),
                (600 to 900) to listOf(SIDE, 44, 76, 256, false, 430),
                // A list with six rows: 56 for its head, 48 for each row, 12 between the groups, and 60 for the places.
                (599 to 900) to listOf(TOP, 54, 54, 416, false, 852),
                (443 to 970) to listOf(TOP, 54, 54, 416, false, 922),
                // One always sees 96 of the page.
                (411 to 480) to listOf(TOP, 54, 54, 384, false, 432),
            )
        assertEquals(table, table.mapValues { (size, _) -> roomOn(size.first, size.second).look() })
    }

    @Test
    fun `nothing stands under the bars of the system`() {
        val screen = NavLineScreen(852.0, 883.0, start = 30.0, end = 10.0, top = 24.0, bottom = 48.0)
        val side = garden.roomOn(screen, setOf("main"))
        assertEquals(
            listOf(74, 106, 286, 460),
            listOf(side.base, side.strip, side.outBase, side.allBase).map { it.toInt() },
        )
        assertEquals(
            "the logo, the first session and the last place",
            listOf(
                58,
                156,
                801,
            ),
            listOf(NAV_LOGO.id, "main", "files").map {
                side.at.getValue(it).toInt()
            },
        )
        val top = garden.roomOn(screen.copy(width = 443.0), setOf("main"))
        assertEquals(listOf(78, 78, 440, 787), listOf(top.base, top.strip, top.outBase, top.allBase).map { it.toInt() })
        assertEquals(
            "the first and the last sign",
            listOf(60, 403),
            listOf("greenhouse", NAV_DOTS.id).map {
                top.at.getValue(it).toInt()
            },
        )
    }

    @Test
    fun `with large letters, everything that belongs to a sign is larger`() {
        val large = garden.roomOn(NavLineScreen(1280.0, 800.0, grown = 1.3), setOf("main"))
        assertEquals(
            "the line stays where it is",
            listOf(
                44,
                86,
                308,
                430,
            ),
            listOf(large.base, large.strip, large.outBase, large.allBase).map {
                it.roundToInt()
            },
        )
        assertEquals(62.4, large.at.getValue("pm") - large.at.getValue("main"), 0.01)
    }

    @Test
    fun `the dots only stand there when there is something behind them`() {
        val screen = NavLineScreen(1280.0, 800.0)
        val few = NavSigns(NockerlNavStop("pond", "Pond"), emptyList(), emptyList(), emptyList(), emptyList())
        assertEquals(setOf("pond", NAV_LOGO.id), few.roomOn(screen, setOf("pond")).at.keys)
        val many =
            NavSigns(
                NockerlNavStop("pond", "Pond"),
                stops(*Array(40) { "Builder $it" }),
                emptyList(),
                emptyList(),
                emptyList(),
            )
        assertTrue(NAV_DOTS.id in many.roomOn(screen, setOf("pond")).at)
        assertEquals(
            "a page without a sign is behind them",
            many.roomOn(screen, setOf("x")).at[NAV_DOTS.id],
            many.roomOn(screen, setOf("x")).placeOf("x"),
        )
    }

    @Test
    fun `a second page is a card, and the first one keeps enough room`() {
        val table = listOf(1204 to 560, 1072 to 560, 992 to 480, 900 to 388, 800 to 360)
        assertEquals(table, table.map { (room, _) -> room to secondWidth(room.toDouble()).toInt() })
    }

    @Test
    fun `what was there before goes first`() {
        fun NavLineNow.seen() =
            listOf(acrossSeen, besideSeen, namesSeen, allSeen, solid).map { (it * 100).roundToInt() }
        // For each moment: the signs across the top, the names beside the signs, what else comes with them, all projects, and the ground.
        val out =
            listOf(
                0.0 to listOf(100, 0, 0, 0, 0),
                0.2 to listOf(21, 100, 0, 0, 50),
                0.5 to listOf(0, 100, 13, 0, 100),
                1.0 to listOf(0, 100, 100, 0, 100),
            )
        assertEquals(out, out.map { (part, _) -> part to NavLineNow(44.0, 132.0, out = part).seen() })
        val all =
            listOf(
                0.0 to listOf(0, 100, 100, 0, 100),
                0.2 to listOf(0, 39, 39, 0, 100),
                0.5 to listOf(0, 0, 0, 13, 100),
                1.0 to listOf(0, 0, 0, 100, 100),
            )
        assertEquals(all, all.map { (part, _) -> part to NavLineNow(256.0, 132.0, out = 1.0, all = part).seen() })
    }

    @Test
    fun `beside the page one sees through it, and never across the top`() {
        fun solid(change: NavLineNow.() -> NavLineNow) = (NavLineNow(44.0, 132.0).change().solid * 100).roundToInt()
        assertEquals("at rest there is nothing", 0, solid { this })
        assertEquals(
            "a finger that pulls it",
            listOf(0, 50, 100, 100),
            listOf(0.0, 65.0, 130.0, 300.0).map {
                solid { copy(pulled = it) }
            },
        )
        assertEquals("names beside the page", 0, solid { copy(out = 1.0, isBeside = true) })
        assertEquals(
            "all projects lie above it, also there",
            100,
            solid { copy(out = 1.0, all = 1.0, isBeside = true) },
        )
        assertEquals(100, solid { copy(shape = TOP) })
    }
}
