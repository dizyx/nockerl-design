package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.requiredWidth
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CloseFullscreen
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlSystemLine
import com.dizyx.nockerl.design.tokens.NockerlTheme
import kotlinx.coroutines.runBlocking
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
 * A line from the system that has more to say: what stands in it, when it opens, and how it becomes the edge of its box.
 * One dp is one pixel here.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class SystemLineOpensTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `the line has a piece at both ends, and one between the words and the time`() {
        // Every number is counted from the edges of the column, which is 411 wide.
        showInChat(
            content = { NockerlSystemLine("Check-in", line = "Two", time = "3:30 PM", fullText = FULL) },
        ) {
            val pieces = pieces()
            assertEquals("three pieces: $pieces", 3, pieces.size)
            assertEquals("at the start", 0..21, pieces.first())
            assertEquals("at the end, behind the arrow", 396..410, pieces.last())
            assertTrue("between: ${pieces[1]}", pieces[1].last - pieces[1].first > 150)
        }
        showInChat(content = { NockerlSystemLine("Check-in", line = "Two", time = "3:30 PM") }) {
            assertEquals("without an arrow the line has its room, too", 376..410, pieces().last())
        }
        showInChat(content = { NockerlSystemLine("Check-in", line = "Two") }) {
            assertEquals(
                "without a time as well, there are two",
                listOf(0, 410),
                pieces().run {
                    listOf(size - 2, last().last)
                },
            )
        }
        showInChat(
            content = { NockerlSystemLine("Check-in", line = LINE, time = "3:30 PM", fullText = FULL) },
        ) {
            assertEquals("and no room for one in the middle", listOf(0..21, 396..410), pieces())
        }
    }

    @Test
    fun `a piece behind the words is never so short that it looks like a dash`() {
        val widths = (204..250 step 2).toList()
        showInChat(content = {
            for (width in widths) {
                Box(Modifier.width(width.dp)) { NockerlSystemLine("Check-in", line = "Two", time = "3:30 PM") }
            }
        }) {
            val picture = screenshot()
            val long =
                widths.mapIndexed { i, width ->
                    val y = i * 32 + LINE_AT
                    (84 until width - 80).count { picture.hasLine(it, y, lineAt = y) }
                }
            // A pixel of a letter can have the same color by chance.
            assertTrue("some have none: $long", long.count { it <= 2 } > 3)
            assertTrue("none is shorter than 12: $long", long.all { it <= 2 || it >= 12 })
        }
    }

    @Test
    fun `open, it is the edge of a box around what is inside`() {
        showInChat(content = {
            NockerlSystemLine("Check-in", Modifier.testTag(IT), fullText = FULL, defaultExpanded = true)
        }) {
            val box = onNodeWithTag(IT).fetchSemanticsNode().place
            val picture = screenshot()
            val (top, bottom) = LINE_AT + 13 to box.bottom.toInt() - 14
            for (x in listOf(0, 410)) {
                val side = (top..bottom).filter { picture.hasLine(x, it) }
                assertEquals("the side at $x", (top..bottom).toList(), side)
            }
            val below = (13..397).filter { picture.hasLine(it, box.bottom.toInt() - 1) }
            assertEquals("the bottom", (13..397).toList(), below)
            assertEquals("nothing below it", 1, picture.colors(Rect(0f, box.bottom, 411f, 400f)).toSet().size)
        }
    }

    @Test
    fun `there is no seam in its edge, on no screen`() {
        for (density in listOf(1f, 1.25f, 1.75f, 2.2f, 2.625f, 3f)) {
            showInChat(density = density, content = {
                NockerlSystemLine("Check-in", Modifier.testTag(IT), fullText = FULL, defaultExpanded = true)
            }) {
                val bottom = onNodeWithTag(IT).fetchSemanticsNode().place.bottom
                val picture = screenshot()
                // From below the upper corner to above the lower one: the bend itself is 12 high.
                val (from, to) = (LINE_AT + 14) * density to bottom - 14 * density
                for (x in listOf(0, (411 * density).toInt().coerceAtMost(picture.width) - 1)) {
                    val side = picture.colors(Rect(x.toFloat(), from, x + 1f, to)).toSet()
                    assertEquals("$density times as large, at $x", 1, side.size)
                }
                // At the start, the whole way around the corner is no paler than the side of it.
                val ground = Color(picture.getPixel((60 * density).toInt(), (from + 4 * density).toInt()))
                val column =
                    (0..(13 * density).toInt()).map { row ->
                        val y = (LINE_AT * density).toInt() + row
                        (0..(13 * density).toInt()).maxOf { contrast(Color(picture.getPixel(it, y)), ground) }
                    }
                assertTrue("$density times as large: $column", column.drop(1).min() > 1.2f)
            }
        }
    }

    @Test
    fun `with room for hardly more than one letter, nobody sees any of them`() =
        showInChat(content = {
            Box(Modifier.requiredWidth(300.dp)) {
                val icon = Icons.Filled.CloseFullscreen
                NockerlSystemLine("From another session", icon = icon, line = LINE, time = "3:30 PM", fullText = FULL)
            }
        }) {
            // Between the words and the time there is only a piece of the line, and no letter stands out above it.
            val above = Rect(170f, 18f, 203f, LINE_AT - 1f)
            assertEquals(1, screenshot().colors(above).toSet().size)
            assertTrue(onAllNodes(hasContentDescription(LINE, substring = true))[0].hasButton())
        }

    @Test
    fun `whatever has no room opens in full, and with more room there is nothing to open`() {
        var wide by mutableStateOf(false)
        val both = listOf(Triple("Check-in", LINE, LINE), Triple(LINE, "Two", LINE))
        for ((text, line, whole) in both) {
            wide = false
            showInChat(content = {
                Box(
                    Modifier.requiredWidth(if (wide) 1_040.dp else 300.dp),
                ) { NockerlSystemLine(text, Modifier.testTag(IT), line = line, time = "3:30 PM") }
            }) {
                assertEquals(listOf(true, 0), listOf(row().hasButton(), count(whole)))
                row().performClick()
                waitForIdle()
                assertEquals("open", listOf("Expanded", 1), listOf(row().state(), count(whole)))
                wide = true
                waitForIdle()
                assertEquals("with more room", listOf(false, 0), listOf(row().hasButton(), count(whole)))
                assertEquals("only the row", 16 + 16, height())
                wide = false
                waitForIdle()
                assertEquals("with less room again", listOf("Expanded", 1), listOf(row().state(), count(whole)))
            }
        }
    }

    @Test
    fun `without anything to open, there is no arrow and a tap does nothing`() {
        val lines: List<@Composable () -> Unit> =
            listOf(
                { NockerlSystemLine("Check-in", line = "Two") },
                { NockerlSystemLine("Check-in", time = "3:30 PM", fullText = " \n") },
                { NockerlSystemLine("Check-in", line = "Two", fullText = "Two\n") },
                { NockerlSystemLine("Check-in", line = "Two", expanded = true) },
            )
        for ((place, line) in lines.withIndex()) {
            showInChat(content = line) {
                assertEquals("$place", listOf(false, null), listOf(row().hasButton(), row().state()))
                val arrow = Rect(376f, 16f, 389f, LINE_AT - 1f)
                assertEquals("$place, where the arrow would be", 1, screenshot().colors(arrow).toSet().size)
            }
        }
    }

    @Test
    fun `the words only leave the line when the box begins with them`() {
        for ((fullText, leave) in listOf("$SHORT\nThen go on." to true, "Something else" to false)) {
            showInChat(
                content = { NockerlSystemLine("Check-in", line = "$SHORT…", time = "3:30 PM", fullText = fullText) },
            ) {
                // The row, without the line in it. The words of the line stand behind "Check-in".
                val words = Rect(90f, 16f, 200f, LINE_AT.toFloat())
                val ink = { screenshot().colors(words).toSet().size > 1 }
                assertTrue("$fullText, closed", ink())
                row().performClick()
                waitForIdle()
                assertEquals("$fullText, open", !leave, ink())
                assertEquals("$fullText, once in the box", listOf(1, 0), listOf(count(fullText), count("$SHORT…")))
            }
        }
    }

    @Test
    fun `the box has what the row does not show, then the text, then whatever the app has`() {
        turnScreenReaderOn()
        showInChat(content = {
            NockerlSystemLine(
                "Check-in",
                line = "First\nSecond",
                time = "2m ago",
                fullText = "Text",
                defaultExpanded = true,
            ) {
                Text("Of the app")
            }
        }) {
            assertEquals(
                listOf("Check-in, First …, 2 minutes ago", "First\nSecond", "Text", "Of the app"),
                readingOrder(),
            )
            assertEquals(Role.Button, row().fetchSemanticsNode().config[SemanticsProperties.Role])
        }
    }

    @Test
    fun `letters that nobody sees are said, and have their label in the box`() {
        turnScreenReaderOn()
        showInChat(content = {
            NockerlSystemLine("a\u202E")
            NockerlSystemLine("a\u202E", line = "b\u202E", fullText = "b\u202Ec", defaultExpanded = true)
        }) {
            val said = { letter: String -> "$letter invisible character U+202E " }
            assertEquals(listOf(said("a"), "${said("a")}, ${said("b")}", "${said("b")}c"), readingOrder())
        }
    }

    @Test
    fun `a long text shows its first 12 lines, and says how many there are`() {
        val text = (1..40).joinToString("\n") { "Line $it" }
        showInChat(content = {
            NockerlSystemLine("Log", Modifier.testTag(IT), fullText = text, defaultExpanded = true)
        }) {
            // 24 for the row, 10 and 14 beside the text, 4 above the button, and 18 for that.
            assertEquals(16 + 16 + 10 + 12 * 20 + 4 + 18 + 14, height())
            onNodeWithContentDescription("Show all 40 lines: Log").performClick()
            waitForIdle()
            assertEquals(16 + 16 + 10 + 40 * 20 + 4 + 18 + 14, height())
            onNodeWithContentDescription("Show less: Log").assertExists()
        }
    }

    @Test
    fun `what is inside only exists while it is open`() {
        var isThere = 0
        showInChat(content = {
            NockerlSystemLine("Check-in") {
                DisposableEffect(Unit) {
                    isThere++
                    onDispose { isThere-- }
                }
                Text("the output")
            }
        }) {
            assertEquals(listOf(0, "Collapsed"), listOf(isThere, row().state()))
            row().performClick()
            waitForIdle()
            assertEquals(listOf(1, "Expanded"), listOf(isThere, row().state()))
            row().performClick()
            waitForIdle()
            assertEquals(listOf(0, "Collapsed"), listOf(isThere, row().state()))
        }
    }

    @Test
    fun `an app can keep track of it by itself`() {
        var expanded by mutableStateOf(false)
        val changes = mutableListOf<Boolean>()
        showInChat(content = {
            NockerlSystemLine("Check-in", fullText = FULL, expanded = expanded, onExpandedChange = { changes += it })
        }) {
            row().performClick()
            waitForIdle()
            assertEquals("the app has not changed it yet", listOf(true, 0), changes + count(FULL))
            expanded = true
            waitForIdle()
            assertEquals(1, count(FULL))
            row().performClick()
            waitForIdle()
            assertEquals(listOf(true, false), changes)
        }
    }

    @Test
    fun `when it opens and closes, it stays below the finger, in every kind of list`() {
        for (high in listOf(300, 3_000)) {
            staysBelowTheFinger(hasContentDescription("Check-in", substring = true)) {
                NockerlSystemLine("Check-in") { Box(Modifier.height(high.dp)) }
            }
        }
    }

    @Test
    fun `closed again in the middle, it goes on with the speed that it has, and never jumps`() {
        var isOpen by mutableStateOf(false)
        showInChat(content = {
            NockerlSystemLine("Check-in", Modifier.testTag(IT), expanded = isOpen) { Box(Modifier.height(300.dp)) }
        }) {
            mainClock.autoAdvance = false
            val heights = mutableListOf(height())
            for ((open, frames) in listOf(true to 9, false to 60)) {
                isOpen = open
                repeat(frames) {
                    mainClock.advanceTimeByFrame()
                    waitForIdle()
                    heights += height()
                }
            }
            assertTrue("it opens: $heights", heights[9] in 100..300)
            assertEquals("it closes: $heights", 32, heights.last())
            val steps = heights.zipWithNext { one, other -> other - one }
            val turns = steps.filter { it != 0 }.zipWithNext().count { (one, other) -> one > 0 != other > 0 }
            assertEquals("it turns around once: $steps", 1, turns)
            // Without the speed that it has, it would stand still for a moment, and fall in the next.
            val jolts = steps.zipWithNext { one, other -> abs(other - one) }
            assertTrue("no jolt: $jolts", jolts.max() < 33)
        }
    }

    @Test
    fun `with the animations of the system off it is open at once`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            setContent {
                NockerlTheme { NockerlSystemLine("Check-in", Modifier.testTag(IT)) { Box(Modifier.height(300.dp)) } }
            }
            mainClock.autoAdvance = false
            row().performClick()
            repeat(4) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            assertEquals(16 + 16 + 10 + 300 + 14, height())
        }

    @Test
    fun `a finger hits it up to half of the way to its neighbors`() {
        val taps = mutableListOf<String>()
        showInChat(content = {
            for (name in listOf("one", "two", "three")) {
                NockerlSystemLine(name, fullText = FULL, expanded = false, onExpandedChange = { taps += name })
            }
        }) {
            // Each is 16 high, with 16 above it.
            for (y in listOf(17, 39, 41, 71, 73, 100)) onRoot().performTouchInput { click(Offset(200f, y.toFloat())) }
            assertEquals(listOf("one", "one", "two", "two", "three", "three"), taps)
        }
    }

    @Test
    fun `the keyboard opens it`() {
        lateinit var input: InputModeManager
        showInChat(content = {
            input = LocalInputModeManager.current
            NockerlSystemLine("Check-in", fullText = FULL)
        }) {
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            row().requestFocus()
            row().performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertEquals(1, count(FULL))
        }
    }

    @Test
    fun `with a font twice as large, everything stays inside of the row`() =
        showInChat(fontScale = 2f, content = {
            NockerlSystemLine(
                "From another session",
                Modifier.testTag(IT),
                line = LINE,
                time = "3:30 PM",
                fullText = FULL,
            )
        }) {
            assertEquals("the row", 16 + 32, height())
            val picture = screenshot()
            val pieces = pieces(row = 32)
            assertEquals(listOf(0..21, 396..410), pieces)
            val beforeTheEnd = Rect(390f, 16f, 396f, 48f)
            assertEquals("free before the end", 1, picture.colors(beforeTheEnd).toSet().size)
        }

    @Test
    fun `an open one has the same height again when it comes back onto the screen`() {
        val list = LazyListState()
        val heights = mutableListOf<Int>()
        showInChat(content = {
            LazyColumn(Modifier.height(891.dp), list) {
                // Only the row itself can find out that it has no room for the line.
                around { NockerlSystemLine("Check-in", Modifier.onSizeChanged { heights += it.height }, line = LINE) }
            }
        }) {
            fun goTo(item: Int) {
                runOnIdle { runBlocking { list.scrollToItem(item) } }
                waitForIdle()
            }
            goTo(20)
            row().performClick()
            waitForIdle()
            val high = heights.last()
            assertTrue("$high", high > 60)
            goTo(0)
            row().assertDoesNotExist()
            heights.clear()
            goTo(20)
            assertEquals("from its first picture on", listOf(high), heights)
        }
    }

    private fun ComposeUiTest.row(): SemanticsNodeInteraction =
        onAllNodes(
            hasContentDescription("Check-in", substring = true) or hasContentDescription(LINE, substring = true),
        )[0]

    private fun ComposeUiTest.count(words: String): Int =
        onAllNodesWithText(words).fetchSemanticsNodes().count { it.layoutInfo.isPlaced }

    private fun ComposeUiTest.height(): Int = onNodeWithTag(IT).fetchSemanticsNode().size.height

    private fun SemanticsNodeInteraction.hasButton(): Boolean = SemanticsActions.OnClick in fetchSemanticsNode().config

    private fun SemanticsNodeInteraction.state(): String? =
        fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription)

    /** The pieces of the line in the first row, from where to where. Letters have the same color nowhere for so long. */
    private fun ComposeUiTest.pieces(row: Int = 16): List<IntRange> {
        val picture = screenshot()
        val y = 16 + row / 2 - 1
        val seen = (0 until 411).filter { picture.hasLine(it, y, lineAt = y) }
        val pieces = mutableListOf<IntRange>()
        for (x in seen) {
            if (pieces.lastOrNull()?.last ==
                x - 1
            ) {
                pieces[pieces.lastIndex] = pieces.last().first..x
            } else {
                pieces += x..x
            }
        }
        return pieces.filter { it.last - it.first >= 8 }
    }

    /** Whether a pixel has the color of the line. The first piece of that is always there, also when its end bends down. */
    private fun Bitmap.hasLine(
        x: Int,
        y: Int,
        lineAt: Int = LINE_AT,
    ): Boolean {
        val (line, ground) = Color(getPixel(18, lineAt)) to Color(getPixel(18, lineAt - 6))
        assertTrue("there is no line", contrast(line, ground) > 1.2f)
        return abs(Color(getPixel(x, y)).luminance() - line.luminance()) < 0.002f
    }

    private companion object {
        const val IT = "it"
        const val SHORT = "Look at the tests"
        const val LINE = "Look whether the tests on main are done, and go on with the list."
        const val FULL = "When something is red, say which test it is."

        /** The row of pixels in which the line is: 16 above it, and half of the row. */
        const val LINE_AT = 23
    }
}
