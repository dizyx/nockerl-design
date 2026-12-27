package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlSegmented
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/**
 * The chosen segment has a thin cyan edge and a cyan word, and nothing is filled. Two segments of
 * 100 dp are drawn and their real pixels are read, at 3 pixels per dp. Without words the edge is
 * all that differs from the track in the middle row.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xxhdpi")
class SegmentedTest {
    private var chosen by mutableStateOf("List")

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `the chosen segment has an edge and no fill`() {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            show(mode, words = false) { colors ->
                val row = screenshot().middleRow()
                val edge = colors.accentPrimary.copy(alpha = 0.45f).compositeOver(colors.canvasAlt)
                assertEquals("$mode", LEFT_EDGE + RIGHT_EDGE, row.where { !it.isNear(colors.canvasAlt) })
                assertTrue("$mode, the edge", (LEFT_EDGE + RIGHT_EDGE).all { row[it].isNear(edge) })
            }
        }
    }

    @Test
    fun `the chosen word is cyan, the other one is muted`() {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            show(mode, words = true) { colors ->
                val picture = screenshot()
                val (first, second) = listOf(0, HALF).map { picture.colors(it, it + HALF) }
                assertTrue("$mode, chosen", colors.accentPrimary.toArgb() in first)
                assertTrue("$mode, other", colors.onCanvasMuted.toArgb() in second)
                assertTrue("$mode, other", colors.accentPrimary.toArgb() !in second)
            }
        }
    }

    @Test
    fun `the edge slides to the new place`() =
        show(ThemeMode.DARK, words = false) { colors ->
            fun edge() = screenshot().middleRow().where { !it.isNear(colors.canvasAlt) }.first()
            mainClock.autoAdvance = false
            assertEquals(LEFT_EDGE.first(), edge())

            chosen = "Grid"
            waitForIdle()
            mainClock.advanceTimeBy(60)
            assertTrue("on its way: ${edge()}", edge() in LEFT_EDGE.first() + 1 until LEFT_EDGE.first() + HALF)

            mainClock.advanceTimeBy(1_000)
            assertEquals(LEFT_EDGE.first() + HALF, edge())
        }

    private fun show(
        mode: ThemeMode,
        words: Boolean,
        then: ComposeUiTest.(NockerlColors) -> Unit,
    ) = runComposeUiTest {
        lateinit var colors: NockerlColors
        setContent {
            NockerlTheme(mode = mode) {
                colors = LocalNockerlColors.current
                NockerlSegmented(
                    options = listOf("List", "Grid"),
                    selected = chosen,
                    onSelect = { chosen = it },
                    label = { if (words) it else "" },
                    // Two segments of 100 dp, and 2 dp of track around them.
                    modifier = Modifier.width(204.dp),
                )
            }
        }
        waitForIdle()
        then(colors)
    }

    private fun Bitmap.middleRow(): IntArray = IntArray(width).also { getPixels(it, 0, width, 0, height / 2, width, 1) }

    private fun Bitmap.colors(
        from: Int,
        until: Int,
    ): Set<Int> {
        val pixels = IntArray((until - from) * height)
        getPixels(pixels, 0, until - from, from, 0, until - from, height)
        return pixels.toSet()
    }

    private fun IntArray.where(matches: (Int) -> Boolean): List<Int> = indices.filter { matches(this[it]) }

    /** Drawing one color over another rounds, by one step at most. */
    private fun Int.isNear(color: Color): Boolean {
        val other = color.toArgb()
        return listOf(16, 8, 0).all { abs((this shr it and 0xFF) - (other shr it and 0xFF)) <= 1 }
    }

    private companion object {
        /** A segment is 100 dp wide. */
        const val HALF = 100 * 3

        /** 1 dp wide each, at the two ends of the first segment. */
        val LEFT_EDGE = listOf(6, 7, 8)
        val RIGHT_EDGE = listOf(303, 304, 305)
    }
}
