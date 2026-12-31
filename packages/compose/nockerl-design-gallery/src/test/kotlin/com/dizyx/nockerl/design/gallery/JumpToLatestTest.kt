package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlJumpToLatest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The round way back to the newest message: what it says, when it is there, and where its number stands. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class JumpToLatestTest {
    @Before
    fun host() = declareHostActivity()

    private val button = hasClickAction() and hasContentDescription("Jump to latest", substring = true)

    private fun ComposeUiTest.place(): Rect = onNode(button).fetchSemanticsNode().place

    /** Where one of these colors is, inside of [area]. */
    private fun Bitmap.boundsOf(
        area: Rect,
        isIt: (Int, Offset) -> Boolean,
    ): Rect {
        val wide = area.width.toInt()
        val found =
            colors(area).withIndex().mapNotNull { (i, color) ->
                Offset(area.left + i % wide, area.top + i / wide).takeIf { isIt(color, it) }
            }
        if (found.isEmpty()) return Rect.Zero
        return Rect(found.minOf { it.x }, found.minOf { it.y }, found.maxOf { it.x } + 1, found.maxOf { it.y } + 1)
    }

    /** Where something is different there than in [before]. */
    private fun Bitmap.changed(
        before: Bitmap,
        area: Rect,
    ): Rect = boundsOf(area) { color, at -> color != before.getPixel(at.x.toInt(), at.y.toInt()) }

    @Test
    fun `a screen reader hears how many messages are new`() {
        turnScreenReaderOn()
        val said =
            mapOf(
                0 to "Jump to latest",
                1 to "Jump to latest, 1 new message",
                2_000 to "Jump to latest, 2000 new messages",
            )
        for ((count, words) in said) {
            showInChat(content = { NockerlJumpToLatest({}, count = count) }) {
                assertEquals(listOf(words), readingOrder())
            }
        }
        showInChat(content = { NockerlJumpToLatest({}, count = 3, contentDescription = "Zur neuesten Nachricht") }) {
            assertEquals(listOf("Zur neuesten Nachricht"), readingOrder())
        }
    }

    @Test
    fun `a tap leads there, and as soon as it goes, a finger reaches what is behind it`() {
        val said = mutableListOf<String>()
        var isAway by mutableStateOf(true)
        showInChat(content = {
            Box(Modifier.size(200.dp).clickable { said += "chat" }) {
                NockerlJumpToLatest({ said += "latest" }, Modifier.align(Alignment.Center), visible = isAway, count = 3)
            }
        }) {
            val place = place()
            assertEquals(Size(48f, 48f), place.size)
            for (at in listOf(place.center, place.centerLeft + Offset(3f, 0f))) onRoot().performTouchInput { click(at) }
            assertEquals(listOf("latest", "latest"), said)
            mainClock.autoAdvance = false
            isAway = false
            repeat(3) { frame() }
            onRoot().performTouchInput { click(place.center) }
            assertEquals(listOf("latest", "latest", "chat"), said)
            mainClock.autoAdvance = true
            waitForIdle()
            onNode(button).assertDoesNotExist()
        }
    }

    @Test
    fun `it comes up from the chat and goes back down there, together with its shadow`() {
        var isAway by mutableStateOf(false)
        showInChat(content = {
            Box(Modifier.size(200.dp)) {
                NockerlJumpToLatest({}, Modifier.align(Alignment.Center), visible = isAway)
            }
        }) {
            val empty = screenshot()
            val seen = { screenshot().changed(empty, Rect(60f, 60f, 140f, 140f)) }
            assertEquals(Rect.Zero, seen())
            mainClock.autoAdvance = false
            for (there in listOf(true, false)) {
                isAway = there
                val moves = List(16) { frame().let { seen() } }.filter { !it.isEmpty }.distinct()
                val (small, large) = if (there) moves.first() to moves.last() else moves.last() to moves.first()
                assertTrue("in many steps: $moves", moves.size > 4)
                assertTrue("smaller, and lower: $moves", small.width <= 42 && small.bottom >= 129)
                assertTrue("its shadow is always below it: $moves", moves.all { it.height - it.width in 2f..4f })
                assertEquals(Rect(76f, 76f, 124f, 127f), large)
            }
            assertEquals("nothing stays there", Rect.Zero, seen())
        }
    }

    @Test
    fun `the number hangs over the corner and never covers the arrow, also with large letters and many messages`() {
        for (scale in listOf(1f, 2f)) {
            var count by mutableIntStateOf(0)
            showInChat(fontScale = scale, content = {
                Box(Modifier.padding(60.dp)) { NockerlJumpToLatest({}, count = count) }
            }) { colors ->
                val place = place()
                val cyan = colors.accentPrimary.toArgb()
                val without = screenshot()
                // Inside of its edge, nothing else is cyan.
                val arrow = without.boundsOf(place.deflate(10f)) { color, _ -> color == cyan }
                assertEquals("$arrow in $place", place.center.x, arrow.center.x, 1f)
                for (many in listOf(1, 28, 2_000)) {
                    count = many
                    waitForIdle()
                    val number = screenshot().changed(without, place.inflate(40f))
                    val what = "$scale, $many: number $number, arrow $arrow in $place"
                    assertEquals(what, place.right, number.right, 1.5f)
                    assertTrue(what, number.bottom in place.top + 13..place.top + 16 && number.bottom < arrow.top)
                    assertTrue(what, number.width >= number.height - 2 && number.height >= 13 * scale)
                }
            }
        }
    }

    @Test
    fun `it takes 48, and what is beside it notices neither its shadow nor its number`() =
        showInChat(content = {
            Row {
                Column {
                    NockerlJumpToLatest({}, count = 2_000)
                    Spacer(Modifier.size(10.dp).testTag("below"))
                }
                Spacer(Modifier.size(10.dp).testTag("beside"))
            }
        }) {
            val (below, beside) = listOf("below", "beside").map { onNodeWithTag(it).fetchSemanticsNode().place.topLeft }
            assertEquals(listOf(Offset(0f, 48f), Offset(48f, 0f)), listOf(below, beside))
        }
}
