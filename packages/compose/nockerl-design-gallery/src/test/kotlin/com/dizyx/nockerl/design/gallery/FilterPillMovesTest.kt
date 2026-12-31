package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.test.click
import androidx.compose.ui.unit.LayoutDirection
import androidx.core.graphics.blue
import androidx.core.graphics.green
import androidx.core.graphics.red
import com.dizyx.nockerl.design.components.NockerlFilterValue
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.max
import kotlin.math.min

/** The pixels of the filter while it moves: it is one mountain, and nothing is ever seen beside it. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w1280dp-h1280dp-mdpi")
class FilterPillMovesTest {
    @Before
    fun host() = declareHostActivity()

    private val pages = FilterPages().apply { isEmpty = true }

    @Test
    fun `while it opens, changes and closes, nothing leaves the mountain`() {
        for ((wide, high, direction) in PAGES) {
            pages.size = wide to high
            pages.direction = direction
            pages.value = NockerlFilterValue(kind = "code")
            pages.show {
                clock.autoAdvance = false
                val pill = pillPlace().center
                val at = "$wide $direction"
                assertEquals("$at opens", emptyList<String>(), faults(480) { finger { click(pill) } })
                assertTrue(isOpen())
                assertEquals("$at gets higher", emptyList<String>(), faults(160) { tapNow("Boat") })
                assertEquals("$at is empty", emptyList<String>(), faults(160) { tapNow("Clear the filter") })
                assertEquals("$at closes", emptyList<String>(), faults(320) { finger { click(pill) } })
                // Quickly open and closed again.
                for (moment in listOf(48, 96, 160)) {
                    val quick = faults(moment) { finger { click(pill) } }
                    assertEquals("$at after $moment", emptyList<String>(), quick)
                }
            }
        }
    }

    @Test
    fun `the number rolls in its place, also when it gets longer, shorter or nothing`() {
        pages.value = NockerlFilterValue(kind = "code")
        pages.count = 9
        pages.show {
            clock.autoAdvance = false
            for (next in listOf(10, 24, 3, 0, 1)) {
                // One sees the old number for a tenth of a second, so no picture is left out.
                assertEquals("$next", emptyList<String>(), faults(320, each = 16) { runOnIdle { pages.count = next } })
            }
        }
    }

    @Test
    fun `without motion it is there at once and gone at once`() {
        pages.speed.change(to = 0f)
        pages.show {
            clock.autoAdvance = false
            val (pill, closed) = pillPlace().center to edge()!!
            finger { click(pill) }
            passes(48)
            val open = edge()!!
            assertTrue("$open", open.height > 200)
            passes(48)
            assertEquals(open, edge())
            finger { click(pill) }
            passes(48)
            assertEquals(closed, edge())
        }
    }

    private fun FilterHand.tapNow(name: String) {
        val at = place(name).center
        finger { click(at) }
    }

    /** Looks at the pictures for so long, and says what is wrong in one of them. */
    private fun FilterHand.faults(
        time: Int,
        each: Int = 48,
        does: () -> Unit,
    ): List<String> {
        does()
        val all = mutableListOf<String>()
        var now = 0
        passes(time) {
            now += 16
            // Every third one is enough, and the first one, because something could jump there.
            if (now % each == 0 || now == 16) all += screenshot().faults().map { "$it after $now" }
        }
        return all
    }

    private fun Bitmap.faults(): List<String> {
        val pixels = colors()
        val edges =
            pixels.chunked(width).map { row ->
                row.indexOfFirst { it.isCyan() } to
                    row.indexOfLast { it.isCyan() }
            }
        val rows = edges.indices.filter { edges[it].first >= 0 }
        if (rows.isEmpty()) return listOf("nothing is there")
        val all = mutableListOf<String>()
        if (rows.last() - rows.first() != rows.lastIndex) all += "its edge is open"
        // Above its round lower corners, it gets narrower from row to row and never wider again.
        val sides = rows.dropLast(CORNER).map { edges[it] }
        for ((upper, lower) in sides.zipWithNext()) {
            if (lower.first > upper.first + 1 || lower.second < upper.second - 1) all += "more than one mountain"
        }
        // Beside it, there is only the page and its shadow. Both are gray, and the shadow is never lighter.
        val ground = GROUND.toArgb()
        for (y in 0 until height) {
            // Where the edge is nearly flat, a row can have only a part of it.
            val near = edges.subList(max(0, y - 2), min(height, y + 3)).filter { it.first >= 0 }
            val inside =
                if (near.isEmpty()) {
                    IntRange.EMPTY
                } else {
                    near.minOf { it.first } - 2..near.maxOf { it.second } + 2
                }
            val other =
                (0 until width).firstOrNull { x ->
                    val color = pixels[y * width + x]
                    x !in inside && color != ground && !color.isShadow(ground)
                }
            if (other != null) all += "something at $other, $y, beside $inside"
        }
        return all.distinct().take(3)
    }

    /** Darker than the page, and as gray as that. */
    private fun Int.isShadow(ground: Int): Boolean {
        val part = red / ground.red.toFloat()
        return part <= 1.01f &&
            listOf(green / ground.green.toFloat(), blue / ground.blue.toFloat()).all { it - part in -0.06f..0.06f }
    }

    private companion object {
        /** The round part at the lower end of its sides. */
        const val CORNER = 30
        val PAGES =
            listOf(
                Triple(443, 860, LayoutDirection.Ltr),
                Triple(1280, 800, LayoutDirection.Ltr),
                Triple(320, 640, LayoutDirection.Rtl),
            )
    }
}
