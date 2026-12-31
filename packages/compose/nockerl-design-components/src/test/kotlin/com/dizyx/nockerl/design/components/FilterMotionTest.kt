package com.dizyx.nockerl.design.components

import androidx.compose.runtime.BroadcastFrameClock
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.layout.AlignmentLine
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.toSize
import com.dizyx.nockerl.design.components.FilterWhat.GROUP
import com.dizyx.nockerl.design.components.FilterWhat.KIND
import com.dizyx.nockerl.design.components.FilterWhat.PROJECT
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.yield
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.max
import kotlin.math.min

/** Everything in the filter of a page in each moment of its way, with a card like the one on a phone. */
class FilterMotionTest {
    @Test
    fun `while it opens, changes and closes, nothing lies on something else`() {
        val card = Card(high = 287f, tiles = 6)
        card.shows { faults ->
            goes(isOpen = true)
            assertEquals("opens", emptySet<String>(), faults(900))
            goes(isOpen = true, whose = "group 3")
            assertEquals("the outline goes to another one", emptySet<String>(), faults(500))
            // Twelve projects instead of six: the edge of the card rises, and the names go up right below it.
            keepsNames = true
            card.has(tiles = 12, high = 363f)
            assertEquals("gets higher", emptySet<String>(), faults(600))
            card.has(tiles = 3, high = 287f)
            assertEquals("gets lower", emptySet<String>(), faults(600))
            keepsNames = false
            goes(isOpen = false)
            assertEquals("closes", emptySet<String>(), faults(900))
            for (moment in listOf(40, 90, 150, 220, 60, 300)) {
                goes(isOpen = moment != 90 && moment != 220 && moment != 300)
                assertEquals("quickly, after $moment", emptySet<String>(), faults(moment))
            }
        }
    }

    @Test
    fun `an outline ends exactly around what is chosen, whoever comes in between`() {
        val card = Card(high = 287f, tiles = 6)
        card.shows { faults ->
            goes(isOpen = true)
            faults(120)
            // While it opens, somebody takes a kind, and changes his mind twice.
            for (kind in listOf("kind 2", "kind 5", "kind 3")) {
                goes(isOpen = true, kind = kind)
                assertEquals(kind, emptySet<String>(), faults(90))
            }
            goes(isOpen = true, kind = "kind 3", whose = "tile 4")
            faults(1200)
            for ((outline, item) in listOf(card.motion.kind to "kind 3", card.motion.whose to "tile 4")) {
                val (box, seen) = card.motion.boxOf(outline)!!
                assertEquals(item, card.items.getValue(item).box, box)
                assertEquals(item, 1.0, seen, 0.0)
            }
            // With several projects each of them has its own, and this one is gone.
            goes(isOpen = true, kind = "kind 3", whose = null)
            faults(500)
            assertEquals(0.0, card.motion.boxOf(card.motion.whose)!!.second, 0.0)
        }
    }

    @Test
    fun `it falls off the page, and turns around where it is`() {
        val card = Card(high = 287f, tiles = 6)
        card.shows { faults ->
            card.motion.fall(true)
            faults(1200)
            assertEquals("its shadow, too", 126.0, card.motion.look().fallen, 0.0)
            card.motion.fall(false)
            faults(60)
            val half = card.motion.look().fallen
            assertTrue("$half", half in 60.0..125.0)
            card.motion.fall(true)
            faults(30)
            assertTrue("${card.motion.look().fallen}", card.motion.look().fallen in 40.0..125.0)
        }
    }

    /** How the card stands there at rest, in dp and pixels at once. */
    private class Card(
        private var high: Float,
        tiles: Int,
    ) {
        val motion = FilterMotion()
        val items = mutableMapOf<String, FilterItem>()

        /** The names of the groups are there all the time now. */
        var keepsNames = false
        private val names = FilterRow(turn = 3.0, isAlong = true)
        private val kinds = FilterRow(turn = 0.0, apart = 30.0)
        private var projects = FilterRow(turn = 1.6)
        private val nameSizes = listOf(12f to 42f, 88f to 84f, 195f to 73f, 289f to 61f)

        init {
            nameSizes.forEachIndexed { i, _ -> enters("group $i", GROUP, names) }
            repeat(6) { enters("kind $it", KIND, kinds) }
            motion.enters(names)
            motion.enters(kinds)
            motion.fits(139.0, 52.0, 16.0)
            has(tiles, high)
        }

        private fun enters(
            id: String,
            what: FilterWhat,
            row: FilterRow,
        ) {
            items[id] = FilterItem(FilterPick(what, id), row).also { motion.enters(it) }
        }

        /** Other projects have come, and the card has another height. */
        fun has(
            tiles: Int,
            high: Float,
        ) {
            this.high = high
            motion.leaves(projects)
            items.filterKeys { it.startsWith("tile") }.forEach { (id, item) ->
                items -= id.also { motion.leaves(item) }
            }
            projects = FilterRow(turn = 1.6).also { motion.enters(it) }
            repeat(tiles) { enters("tile $it", PROJECT, projects) }
            measures()
        }

        private fun measures() {
            motion.inCard = At(0f, 0f, WIDE, high)
            motion.fitsCard(WIDE.toDouble(), high.toDouble())
            val below = high - 60 - 79
            val rows = listOf(names to (10f to 62f), projects to (62f to below), kinds to (below to high - 60))
            for ((row, place) in rows) {
                val (from, to) = place
                row.outside = At(12f, from, WIDE - 24, to - from)
                row.inside = row.outside
            }
            for ((id, item) in items) {
                val i = id.substringAfter(' ').toInt()
                item.touch =
                    when (item.pick.what) {
                        GROUP -> At(12 + nameSizes[i].first, 17f, nameSizes[i].second, 38f)
                        PROJECT -> At(12 + i % 6 * 66f, 64 + i / 6 * 76f, 64f, 76f)
                        KIND -> At(12 + i * 66f, below + 10, 65f, 60f)
                    }
            }
            motion.moved()
        }

        /** Lets it live, and looks at it four times as often as a screen does. */
        fun shows(does: suspend Card.(faults: suspend (Int) -> Set<String>) -> Unit) =
            runBlocking {
                val clock = BroadcastFrameClock()
                val lives = launch(clock) { motion.live() }
                var now = 0L

                suspend fun passes(time: Int): Set<String> {
                    val all = mutableSetOf<String>()
                    repeat(time / 4) {
                        Snapshot.sendApplyNotifications()
                        yield()
                        now += 4_000_000
                        clock.sendFrame(now)
                        yield()
                        all += faults()
                    }
                    return all
                }
                // At first it is closed. Without a moment for that, it would be open from the beginning.
                passes(40)
                does(::passes)
                lives.cancel()
            }

        fun goes(
            isOpen: Boolean,
            kind: String? = "kind 0",
            whose: String? = "group 0",
        ) = motion.show(
            FilterWanted(isOpen, kind?.let { FilterPick(KIND, it) }, whose?.let { items.getValue(it).pick }),
        )

        /** Where it is now, from its left to its right and from its top down to its bottom, beside the middle of the pill. */
        private fun now(id: String): Rect {
            val item = items.getValue(id)
            val x = (item.box.x + motion.aside(item)).toFloat()
            val y = (item.box.y - motion.down(item.row)).toFloat()
            return Rect(
                x - item.box.wide.toFloat() / 2,
                y + item.box.high.toFloat(),
                x + item.box.wide.toFloat() / 2,
                y,
            )
        }

        private fun faults(): Set<String> {
            val all = mutableSetOf<String>()
            val corners = motion.look().corners

            fun highAt(x: Double) =
                (corners + corners.first()).zipWithNext().maxOf { (from, to) ->
                    val isThere = x in min(from.x, to.x) - 0.01..max(from.x, to.x) + 0.01 && from.x != to.x
                    if (isThere) -from.y - (to.y - from.y) * (x - from.x) / (to.x - from.x) else 0.0
                }

            fun edgeOver(
                it: Rect,
                inset: Float,
            ) = min(highAt((it.left + inset).toDouble()), highAt((it.right - inset).toDouble()))
            val seen = items.keys.filter { motion.seen(items.getValue(it)) > 0.05 }
            for (id in seen) {
                // Nothing of a thing reaches into its corners.
                val at = now(id)
                if (edgeOver(at, 12f) < at.top - 11) all += "$id is seen beside the mountain"
            }
            if (keepsNames && seen.count { it.startsWith("group") } < nameSizes.size) all += "a name is gone"
            // Words of the first row, and signs below them.
            for (name in seen.filter { it.startsWith("group") }) {
                for (tile in seen.filter { it.startsWith("tile") && motion.seen(items.getValue(it)) >= 0.3 }) {
                    val (one, other) = now(name) to now(tile)
                    val isAcross = one.left < other.right - 18 && one.right > other.left + 18
                    if (isAcross && one.bottom + 9 < other.top - 11) all += "$name lies on the sign of $tile"
                }
            }
            // The words of two kinds beside each other, as wide as they are at most.
            if (motion.wordsSeen(kinds) > 0.1) {
                val apart = (0..5).map { now("kind $it").center.x }.zipWithNext { one, next -> next - one }
                if (apart.min() < WORD) all += "two kinds lie on each other, ${apart.min()} apart"
            }
            for (outline in listOf(motion.kind, motion.whose)) {
                val (box, isThere) = motion.boxOf(outline) ?: continue
                if (isThere <= 0.05) continue
                if (box.y < 52) all += "an outline lies on the pill"
                val at = Rect((box.x - box.wide / 2).toFloat(), 0f, (box.x + box.wide / 2).toFloat(), 0f)
                if (edgeOver(at, 12f) < box.y + box.high - 2) all += "an outline lies beside the mountain"
            }
            return all
        }
    }

    /** Something in the card. All of them are measured from its upper left corner. */
    private class At(
        val x: Float,
        val y: Float,
        wide: Float,
        high: Float,
    ) : LayoutCoordinates {
        override val size = IntSize(wide.toInt(), high.toInt())
        override val providedAlignmentLines = emptySet<AlignmentLine>()
        override val parentLayoutCoordinates: LayoutCoordinates? = null
        override val parentCoordinates: LayoutCoordinates? = null
        override val isAttached = true

        override fun windowToLocal(relativeToWindow: Offset) = relativeToWindow - Offset(x, y)

        override fun localToWindow(relativeToLocal: Offset) = relativeToLocal + Offset(x, y)

        override fun localToRoot(relativeToLocal: Offset) = localToWindow(relativeToLocal)

        override fun localPositionOf(
            sourceCoordinates: LayoutCoordinates,
            relativeToSource: Offset,
        ) = windowToLocal(sourceCoordinates.localToWindow(relativeToSource))

        override fun localBoundingBoxOf(
            sourceCoordinates: LayoutCoordinates,
            clipBounds: Boolean,
        ) = Rect(localPositionOf(sourceCoordinates, Offset.Zero), sourceCoordinates.size.toSize())

        override fun get(alignmentLine: AlignmentLine) = AlignmentLine.Unspecified
    }

    private companion object {
        const val WIDE = 419f

        /** "Security" and "Infra", or two others, need so much from middle to middle. */
        const val WORD = 40f
    }
}
