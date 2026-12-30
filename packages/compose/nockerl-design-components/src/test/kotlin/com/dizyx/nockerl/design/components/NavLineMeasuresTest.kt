package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.NavLineShape.SIDE
import com.dizyx.nockerl.design.components.NavLineShape.TOP
import org.junit.Assert.assertEquals
import org.junit.Test
import kotlin.math.roundToInt

/** Where everything stands on a screen, and how much one sees of it in each moment. */
class NavLineMeasuresTest {
    private fun stops(vararg names: String) = names.map { NockerlNavStop(it.lowercase(), it) }

    private val groups = listOf(NockerlNavGroup("Garden", stops("Pond")))
    private val garden =
        NavSigns(stops("Greenhouse", "Watering", "Weather"), stops("Inbox", "Files"), groups, canAdd = true)

    private fun roomOn(
        width: Int,
        height: Int,
    ) = garden.roomOn(NavLineScreen(width.toDouble(), height.toDouble()), open = setOf("greenhouse"))

    private fun NavLineRoom.numbers() = listOf(base, strip, outBase, allBase).map { it.roundToInt() }

    private fun NavLineRoom.at(vararg ids: String) = ids.map { at.getValue(it).roundToInt() }

    @Test
    fun `where the line stands, and where the page begins`() {
        // For each screen: the line, the page, the line with the names and with all projects, and whether the page has room
        // beside the names.
        val table =
            mapOf(
                (1280 to 800) to Triple(SIDE, listOf(44, 76, 368, 442), true),
                (1000 to 800) to Triple(SIDE, listOf(44, 76, 368, 442), true),
                (999 to 800) to Triple(SIDE, listOf(44, 76, 368, 442), false),
                (852 to 883) to Triple(SIDE, listOf(44, 76, 368, 442), false),
                (600 to 900) to Triple(SIDE, listOf(44, 76, 368, 442), false),
                // A list with four rows: 60 for its head, 48 for each project and for the plus, and 64 for the places.
                (599 to 900) to Triple(TOP, listOf(54, 54, 316, 852), false),
                (443 to 970) to Triple(TOP, listOf(54, 54, 316, 922), false),
                // One always sees 96 of the page.
                (411 to 400) to Triple(TOP, listOf(54, 54, 304, 352), false),
            )
        val found =
            table.mapValues { (it, _) ->
                roomOn(it.first, it.second).run { Triple(shape, numbers(), isBeside) }
            }
        assertEquals(table, found)
    }

    @Test
    fun `nothing stands under the bars of the system`() {
        val screen = NavLineScreen(852.0, 883.0, start = 30.0, end = 10.0, top = 24.0, bottom = 48.0)
        val side = garden.roomOn(screen, setOf("greenhouse"))
        assertEquals(listOf(74, 106, 398, 472), side.numbers())
        assertEquals("the logo, a project, a place", listOf(58, 108, 801), side.at(NAV_LOGO.id, "greenhouse", "files"))
        val top = garden.roomOn(screen.copy(width = 443.0), setOf("greenhouse"))
        assertEquals(listOf(78, 78, 340, 787), top.numbers())
        assertEquals("the first and the last sign", listOf(60, 403), top.at("greenhouse", NAV_DOTS.id))
    }

    @Test
    fun `with large letters, everything that belongs to a sign is larger`() {
        val large = garden.roomOn(NavLineScreen(1280.0, 800.0, grown = 1.3), setOf("greenhouse"))
        assertEquals("the line stays where it is", listOf(44, 86, 453, 453), large.numbers())
        assertEquals(62.4, large.at.getValue("watering") - large.at.getValue("greenhouse"), 0.01)
    }

    @Test
    fun `the dots only stand there when there is something behind them`() {
        val screen = NavLineScreen(1280.0, 800.0)
        assertEquals(setOf("pond", NAV_LOGO.id), NavSigns(stops("Pond")).roomOn(screen, setOf("pond")).at.keys)
        val beds = NavSigns(stops(*Array(40) { "Bed $it" }), groups = groups, canAdd = true)
        val many = beds.roomOn(screen, setOf("bed 0"))
        assertEquals("the list of all projects is behind the plus", NAV_PLUS.id, many.leadsToAll)
        assertEquals("a project without a sign is behind the dots", many.at[NAV_DOTS.id], many.placeOf("bed 39"))
        val few = garden.roomOn(screen, setOf("pond"))
        assertEquals("and without them behind the plus", few.at[NAV_PLUS.id], few.placeOf("pond"))
    }

    @Test
    fun `a second page is a card that comes from the other side, and the first one makes room for it`() {
        // How wide the screen is and what it needs at its end, where the first page begins, and how much of the card is there.
        // Then where the first one ends, where the card begins, and how wide that is.
        val table =
            listOf(
                listOf(1280, 0, 76, 0) to listOf(1280, 1280, 560),
                listOf(1280, 0, 76, 50) to listOf(984, 992, 560),
                listOf(1280, 0, 76, 100) to listOf(688, 704, 560),
                // Beside the names, both of them get narrower.
                listOf(1280, 0, 400, 100) to listOf(880, 896, 368),
                listOf(1000, 0, 76, 100) to listOf(556, 572, 412),
                listOf(1280, 48, 76, 0) to listOf(1280, 1280, 560),
                listOf(1280, 48, 76, 100) to listOf(640, 656, 560),
            )
        for ((moment, expected) in table) {
            val (width, end, from, part) = moment.map { it.toDouble() }
            val two = NavLineScreen(width, height = 800.0, end = end).twoPages(from, part / 100)
            assertEquals("$moment", expected, listOf(two.firstEnds, two.secondAt, two.secondWide).map { it.toInt() })
        }
    }

    @Test
    fun `what was there before goes first`() {
        fun NavLineNow.seen() =
            listOf(acrossSeen, besideSeen, namesSeen, allSeen, solid).map { (it * 100).roundToInt() }
        // For each moment: the signs across the top, the names beside the signs, what comes with them, all projects, and the
        // ground.
        val out =
            listOf(
                0.0 to listOf(100, 0, 0, 0, 0),
                0.2 to listOf(39, 100, 0, 0, 50),
                0.5 to listOf(0, 100, 14, 0, 100),
                1.0 to listOf(0, 100, 100, 0, 100),
            )
        assertEquals(out, out.map { (part, _) -> part to NavLineNow(44.0, 132.0, out = part).seen() })
        val all =
            listOf(
                0.0 to listOf(0, 100, 100, 0, 100),
                0.2 to listOf(0, 39, 39, 0, 100),
                0.5 to listOf(0, 0, 0, 14, 100),
                1.0 to listOf(0, 0, 0, 100, 100),
            )
        assertEquals(all, all.map { (part, _) -> part to NavLineNow(256.0, 132.0, out = 1.0, all = part).seen() })
    }

    @Test
    fun `beside the page one sees through it, and never across the top`() {
        fun solid(change: NavLineNow.() -> NavLineNow) = (NavLineNow(44.0, 132.0).change().solid * 100).roundToInt()
        assertEquals("at rest there is nothing", 0, solid { this })
        val pulled = listOf(0.0, 65.0, 130.0, 300.0).map { solid { copy(pulled = it) } }
        assertEquals("a finger that pulls it", listOf(0, 50, 100, 100), pulled)
        assertEquals("names beside the page", 0, solid { copy(out = 1.0, isBeside = true) })
        val all = solid { copy(out = 1.0, all = 1.0, isBeside = true) }
        assertEquals("all projects lie above it, also there", 100, all)
        assertEquals(100, solid { copy(shape = TOP) })
    }
}
