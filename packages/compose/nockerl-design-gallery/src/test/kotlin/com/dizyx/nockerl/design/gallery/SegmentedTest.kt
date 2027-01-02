package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.Icon
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlSegmented
import com.dizyx.nockerl.design.components.NockerlSegmentedSize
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
 * A thin gray line goes around all segments, and a thin cyan edge around the chosen one, whose word is
 * cyan, too. Nothing is filled. Two segments of 99 dp are drawn on a card and their real pixels are
 * read, at 3 pixels per dp. Without words, the lines are all that the middle row has.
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
                val edge = colors.accentPrimary.copy(alpha = 0.45f).compositeOver(colors.cardSurface1)
                val track = colors.divider.compositeOver(colors.cardSurface1)
                assertEquals("$mode, the edge", LEFT_EDGE + RIGHT_EDGE, row.where { it.isNear(edge) })
                assertEquals("$mode, the track", TRACK, row.where { it.isNear(track) })
                val lines = (LEFT_EDGE + RIGHT_EDGE + TRACK).toSet()
                assertEquals("$mode, the rest", row.indices - lines, row.where { it.isNear(colors.cardSurface1) })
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
            val cyan = colors.accentPrimary.copy(alpha = 0.45f).compositeOver(colors.cardSurface1)

            fun edge() = screenshot().middleRow().where { it.isNear(cyan) }.first()
            mainClock.autoAdvance = false
            assertEquals(LEFT_EDGE.first(), edge())

            chosen = "Grid"
            waitForIdle()
            mainClock.advanceTimeBy(60)
            assertTrue("on its way: ${edge()}", edge() in LEFT_EDGE.first() + 1 until LEFT_EDGE.first() + HALF)

            mainClock.advanceTimeBy(1_000)
            assertEquals(LEFT_EDGE.first() + HALF, edge())
        }

    @Test
    fun `a screen reader hears which one is chosen, and a tap on another one chooses that`() =
        show(ThemeMode.DARK, words = true) {
            val segments = SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.RadioButton)

            fun heard() =
                onAllNodes(segments).fetchSemanticsNodes().map {
                    it.config[SemanticsProperties.Text].single().text to it.config[SemanticsProperties.Selected]
                }
            assertEquals(listOf("List" to true, "Grid" to false), heard())
            onNodeWithText("Grid").performClick()
            waitForIdle()
            assertEquals(listOf("List" to false, "Grid" to true), heard())
            val group = SemanticsMatcher.keyIsDefined(SemanticsProperties.SelectableGroup)
            assertEquals("how many there are", 1, onAllNodes(group).fetchSemanticsNodes().size)
        }

    @Test
    fun `without an end to the room, all are as wide as the widest one, and the chosen one has its edge`() =
        runComposeUiTest {
            lateinit var colors: NockerlColors
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    colors = LocalNockerlColors.current
                    Row(Modifier.background(colors.cardSurface1).horizontalScroll(rememberScrollState())) {
                        NockerlSegmented(listOf("a", "A much longer one"), "a", onSelect = {}, label = { it })
                    }
                }
            }
            waitForIdle()
            val (short, long) = listOf("a", "A much longer one").map { onNodeWithText(it).fetchSemanticsNode().place }
            assertEquals(long.width, short.width, 0f)
            assertEquals("one ends where the other one begins", short.right, long.left, 0f)
            val cyan = colors.accentPrimary.copy(alpha = 0.45f).compositeOver(colors.cardSurface1)
            val edge = screenshot().middleRow().where { it.isNear(cyan) }
            assertEquals("its left end", short.left, edge.first().toFloat(), 0f)
            assertEquals("its right end", short.right, edge.last() + 1f, 0f)
        }

    @Test
    fun `a sign keeps its colors, an icon takes those of the words, and words alone stand in the middle`() =
        runComposeUiTest {
            lateinit var colors: NockerlColors
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    colors = LocalNockerlColors.current
                    Box(Modifier.background(colors.cardSurface1)) {
                        NockerlSegmented(
                            options = listOf("Own", "Icon", "None"),
                            selected = "Icon",
                            onSelect = {},
                            label = { it },
                            modifier = Modifier.width(306.dp),
                            segmentSign = {
                                val sign = Modifier.testTag(it).size(12.dp)
                                if (it == "Own") Box(sign.background(Color.Magenta))
                                if (it == "Icon") Icon(Icons.Filled.Star, contentDescription = null, sign)
                            },
                        )
                    }
                }
            }
            waitForIdle()
            val picture = screenshot()

            fun sign(of: String) = onNodeWithTag(of, useUnmergedTree = true).fetchSemanticsNode().place

            fun words(of: String) = onNodeWithText(of, useUnmergedTree = true).fetchSemanticsNode().place
            val middles = listOf("Own", "Icon").map { sign(it).center }
            val inks = middles.map { picture.getPixel(it.x.toInt(), it.y.toInt()) }
            assertEquals(listOf(Color.Magenta.toArgb(), colors.accentPrimary.toArgb()), inks)
            assertEquals("8 dp between them", sign("Own").right + 24, words("Own").left, 1f)
            assertEquals(
                onNodeWithText("None")
                    .fetchSemanticsNode()
                    .place.center.x,
                words("None").center.x,
                1f,
            )
        }

    @Test
    fun `both sizes are as high as the browser has them, with their letters and their signs`() =
        runComposeUiTest {
            var size by mutableStateOf(NockerlSegmentedSize.MD)
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    NockerlSegmented(
                        options = listOf("Today", "Week", "Month"),
                        selected = "Today",
                        onSelect = {},
                        label = { it },
                        size = size,
                        segmentSign = { Box(Modifier.testTag(it).size(size.signOf())) },
                        modifier = Modifier.width(328.dp).testTag("track"),
                    )
                }
            }
            for (tier in NockerlSegmentedSize.entries) {
                size = tier
                waitForIdle()
                val high =
                    when (tier) {
                        NockerlSegmentedSize.MD -> 38f
                        NockerlSegmentedSize.SM -> 28f
                    }
                val letters =
                    when (tier) {
                        NockerlSegmentedSize.MD -> 14f to 20f
                        NockerlSegmentedSize.SM -> 12f to 16f
                    }
                val track = onNodeWithTag("track").fetchSemanticsNode().place
                assertEquals("$tier high", high * 3, track.height, 0.1f)
                val words = onNodeWithText("Today", useUnmergedTree = true).fetchSemanticsNode()
                val style = words.lines.layoutInput.style
                assertEquals("$tier letters", letters.first, style.fontSize.value, 0.1f)
                assertEquals("$tier line", letters.second, style.lineHeight.value, 0.1f)
                assertEquals("$tier, one line", 1, words.lines.lineCount)
                assertEquals(
                    "$tier sign",
                    tier.signOf().value * 3,
                    onNodeWithTag("Today", useUnmergedTree = true).fetchSemanticsNode().place.width,
                    0.1f,
                )
            }
        }

    @Test
    fun `three small options with a sign each fit at 328 dp, and no word is cut`() =
        runComposeUiTest {
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    NockerlSegmented(
                        options = WORDS,
                        selected = WORDS[0],
                        onSelect = {},
                        label = { it },
                        size = NockerlSegmentedSize.SM,
                        segmentSign = { Box(Modifier.testTag(it).size(NockerlSegmentedSize.SM.signOf())) },
                        modifier = Modifier.width(328.dp).testTag("track"),
                    )
                }
            }
            waitForIdle()
            val track = onNodeWithTag("track").fetchSemanticsNode().place
            assertEquals("as high as the small switch", 28f * 3, track.height, 0.1f)
            assertEquals(emptyList<String>(), cutOff())
            for (word in WORDS) {
                val text = onNodeWithText(word, useUnmergedTree = true).fetchSemanticsNode()
                assertEquals("$word, one line", 1, text.lines.lineCount)
                assertTrue("$word in the track", text.place.left >= track.left && text.place.right <= track.right)
                val sign = onNodeWithTag(word, useUnmergedTree = true).fetchSemanticsNode().place
                assertEquals("$word, its sign beside it", 24f, text.place.left - sign.right, 1f)
            }
        }

    @Test
    fun `both sizes draw their icon as large as the browser has it`() =
        runComposeUiTest {
            var size by mutableStateOf(NockerlSegmentedSize.MD)
            lateinit var colors: NockerlColors
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    colors = LocalNockerlColors.current
                    NockerlSegmented(
                        options = listOf("Today", "Week"),
                        selected = "Today",
                        onSelect = {},
                        label = { "" },
                        size = size,
                        segmentIcon = { fullSquare },
                        modifier = Modifier.width(328.dp).testTag("icons"),
                    )
                }
            }
            for (tier in NockerlSegmentedSize.entries) {
                size = tier
                waitForIdle()
                val place = onNodeWithTag("icons").fetchSemanticsNode().place
                val ink = colors.accentPrimary.toArgb()
                val picture = screenshot()
                var left = place.right.toInt()
                var right = place.left.toInt()
                var top = place.bottom.toInt()
                var bottom = place.top.toInt()
                for (y in place.top.toInt() until place.bottom.toInt()) {
                    for (x in place.left.toInt() until place.left.toInt() + place.width.toInt() / 2) {
                        if (!picture.getPixel(x, y).isNear(ink)) continue
                        left = minOf(left, x)
                        right = maxOf(right, x)
                        top = minOf(top, y)
                        bottom = maxOf(bottom, y)
                    }
                }
                val wide = right - left + 1
                val tall = bottom - top + 1
                assertEquals("$tier, the icon is square", wide.toFloat(), tall.toFloat(), 1f)
                assertEquals("$tier, the icon", tier.signOf().value * 3, tall.toFloat(), 2f)
            }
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
                Box(modifier = Modifier.background(colors.cardSurface1)) {
                    NockerlSegmented(
                        options = listOf("List", "Grid"),
                        selected = chosen,
                        onSelect = { chosen = it },
                        label = { if (words) it else "" },
                        // Two segments of 99 dp, and 3 dp around them.
                        modifier = Modifier.width(204.dp),
                    )
                }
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

    /** A filled square in the whole 24 box, so the picture shows the size that the control gives its icon. */
    private val fullSquare: ImageVector =
        ImageVector
            .Builder(
                name = "FullSquare",
                defaultWidth = 24.dp,
                defaultHeight = 24.dp,
                viewportWidth = 24f,
                viewportHeight = 24f,
            ).addPath(
                pathData = PathParser().parsePathString("M0 0h24v24H0z").toNodes(),
                fill = SolidColor(Color.Black),
            ).build()

    private fun Int.isNear(color: Int): Boolean =
        listOf(16, 8, 0).all {
            abs(
                (this shr it and 0xFF) - (color shr it and 0xFF),
            ) <=
                2
        }

    /** How large a sign before the words is, as the browser has it: 17 for the default and 15 for the small one. */
    private fun NockerlSegmentedSize.signOf(): Dp =
        when (this) {
            NockerlSegmentedSize.MD -> 17.dp
            NockerlSegmentedSize.SM -> 15.dp
        }

    private companion object {
        /** Two segments share 204 dp less the 3 dp of track on each side: 99 dp each. */
        const val HALF = 99 * 3

        /** 1 dp wide each, at the two ends of the first segment. */
        val LEFT_EDGE = listOf(9, 10, 11)
        val RIGHT_EDGE = listOf(303, 304, 305)

        /** 1 dp wide as well, at the two ends of the control. */
        val TRACK = listOf(0, 1, 2, 609, 610, 611)

        /** Three options with a sign each, as a row of models has them. */
        val WORDS = listOf("Claude Code", "Antigravity", "Codex")
    }
}
