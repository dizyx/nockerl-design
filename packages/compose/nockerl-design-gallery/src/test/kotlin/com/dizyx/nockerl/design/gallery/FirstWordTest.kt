package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Recomposer
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlMessageFrom.USER
import com.dizyx.nockerl.design.components.NockerlMessagePosition
import com.dizyx.nockerl.design.components.NockerlMessageStatus
import com.dizyx.nockerl.design.components.NockerlMessageStatus.FAILED
import com.dizyx.nockerl.design.components.NockerlMessageStatus.NEEDS_ANSWER
import com.dizyx.nockerl.design.components.NockerlMessageStatus.WORKING
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** What stands in the place of a reply until its first word comes, and how its box opens then. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class FirstWordTest {
    private var status by mutableStateOf<NockerlMessageStatus?>(WORKING)
    private var position by mutableStateOf(NockerlMessagePosition.ALONE)
    private var isThere by mutableStateOf(true)
    private var reply by mutableStateOf<@Composable () -> Unit>({})

    /** How high the reply was in each measurement. A picture only shows the last one of them. */
    private val heights = mutableListOf<Int>()

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `nothing in it is no box, and the line is as wide as the box will be`() {
        val nothing =
            mapOf<String, @Composable () -> Unit>(
                "nothing" to {},
                "a text without a letter" to { Text("") },
                "a frame around nothing" to { Column(Modifier.fillMaxWidth()) {} },
            )
        for ((what, content) in nothing) {
            reply = content
            showInChat(content = { Chat() }) { colors ->
                val (edge, picture) = edge() to screenshot()
                // The peak stands in it, and is 30 wide.
                assertEquals(what, (WIDE - 28f) / WIDE, picture.cyanAt(edge), 0.02f)
                assertEquals("$what: to the end", 1f, picture.ranAt(edge), 0.01f)
                assertEquals(what, colors.chatBg.toArgb(), picture.getPixel(200, edge.toInt() + 4))
                assertEquals("$what: the words below it", edge + 7, below().top, 0.5f)
                val before = below().top - edge
                reply = YES
                waitForIdle()
                assertEquals("$what: the edge of the box is there", edge, edge(), 0f)
                assertEquals("$what: a line of 20 with 12 around it, and 4", 48f, below().top - edge(), 0.5f)
                assertTrue(below().top - edge() > before)
                assertEquals("$what: no line any more", 0f, screenshot().cyanAt(edge), 0f)
            }
        }
    }

    @Test
    fun `the line runs to the end, and then the peak rises out of it`() {
        isThere = false
        showInChat(content = { Chat() }) {
            mainClock.autoAdvance = false
            isThere = true
            val seen = List(56) { frame().run { screenshot().let { it.ranAt(edge()) to it.peak(edge()).high } } }
            val (ran, high) = seen.unzip()
            assertTrue("it begins with nothing: $ran", ran.first() < 0.05f)
            assertEquals("it only gets longer", ran.sorted(), ran)
            assertEquals("the peak only gets higher", high.sorted(), high)
            // Half of the way after 0.225 seconds, with up to three pictures until it begins.
            assertTrue("$ran", ran[14] < 0.6f && ran[18] > 0.4f)
            assertEquals("no peak yet: $high", 0, high[17])
            assertEquals("all of the way: $ran", 1f, ran.last(), 0.05f)
            assertEquals("11 high", 11f, high.last().toFloat(), 1f)
        }
    }

    @Test
    fun `the peak wanders from one end to the other, and nothing is composed or measured for that`() {
        var measured = 0
        reply = { Layout({}) { _, _ -> layout(0, 0) {}.also { measured++ } } }
        isThere = false
        showInChat(content = { Chat() }) {
            mainClock.autoAdvance = false
            isThere = true
            repeat(60) { frame() }
            val before = measured to recompositions()
            // One way is 276 long, and that takes 1.25 seconds.
            val ways = List(180) { frame().run { screenshot().peak(edge()).at } }
            assertEquals("nothing else happens", before, measured to recompositions())
            assertEquals("40 after the beginning", 12f + 40, ways.min(), 2f)
            assertEquals("40 before the end", 12f + WIDE - 40, ways.max(), 2f)
            val turns = listOf(ways.indexOf(ways.min()), ways.indexOf(ways.max())).sorted()
            assertEquals("220 in a second: $ways", 78f, (turns[1] - turns[0]).toFloat(), 8f)
            val steps = ways.zipWithNext { one, other -> other - one }
            assertTrue("it is calm: $steps", steps.all { it in -8f..8f })
        }
    }

    @Test
    fun `while it waits for somebody the peak stands still, and after the answer it wanders on from there`() {
        isThere = false
        showInChat(content = { Chat() }) {
            mainClock.autoAdvance = false
            isThere = true
            repeat(80) { frame() }
            status = NEEDS_ANSWER
            repeat(3) { frame() }
            onNodeWithText("Waits for you").assertExists()
            val stands = List(30) { frame().run { screenshot().peak(edge()) } }
            assertEquals("one place", 1, stands.distinct().size)
            assertEquals("as high as before", 11f, stands.first().high.toFloat(), 1f)
            status = WORKING
            repeat(3) { frame() }
            val goesOn = List(30) { frame().run { screenshot().peak(edge()).at } }
            assertEquals("from there: $stands, $goesOn", stands.first().at, goesOn.first(), 12f)
            assertTrue("$goesOn", goesOn.max() - goesOn.min() > 20f)
        }
    }

    @Test
    fun `with the first word the box opens out of the line, and nothing jumps`() {
        // As high as a line of words, and white from its upper edge on.
        val words: @Composable () -> Unit = { Box(Modifier.size(120.dp, 20.dp).background(Color.White)) }
        isThere = false
        showInChat(content = { Chat() }) { colors ->
            reply = words
            isThere = true
            waitForIdle()
            val end = below().top to next()
            isThere = false
            reply = {}
            waitForIdle()
            isThere = true
            waitForIdle()
            mainClock.autoAdvance = false
            val (edge, start) = edge() to next()
            assertTrue("${end.second}, $start", end.second > start + 40)
            heights.clear()
            reply = words
            val bare = mutableListOf<Int>()
            val seen =
                List(34) {
                    frame()
                    assertEquals("the upper edge stays", edge, edge(), 0f)
                    // Until half of it is open, one sees only the ground of the box, and no words.
                    val high = (below().top - edge - 5).toInt()
                    if (high in 16..24) {
                        val inside = screenshot().colors(rect(30, edge.toInt() + 3, 150, edge.toInt() + high - 3))
                        assertEquals("$high", listOf(colors.cardAlt.toArgb()), inside.distinct())
                        bare += high
                    }
                    next()
                }
            assertTrue("$bare", bare.isNotEmpty())
            assertEquals("it only opens", seen.sorted(), seen)
            assertEquals("not even for a moment is all of it there", heights.sorted(), heights)
            assertTrue("$heights", heights.size > 10)
            val steps = (listOf(start) + seen).zipWithNext { one, other -> other - one }
            assertTrue("no jump: $steps", steps.all { it < 12 })
            assertEquals("as if it had always been there", end, below().top to seen.last())
            assertEquals("the line is gone", 0f, screenshot().cyanAt(edge), 0f)
        }
    }

    @Test
    fun `a reply that ends without a word has no box, and one that is there already has it at once`() {
        showInChat(content = { Chat() }) { colors ->
            val before = below().top to next()
            status = FAILED
            waitForIdle()
            onNodeWithText("Reply failed").assertExists()
            val picture = screenshot()
            assertEquals("no line", 0f, picture.cyanAt(edge()), 0f)
            assertEquals("no box", colors.chatBg.toArgb(), picture.getPixel(200, edge().toInt() + 2))
            assertEquals(
                "nothing moves",
                before,
                onNodeWithText("Reply failed").fetchSemanticsNode().place.top to next(),
            )

            status = WORKING
            reply = YES
            isThere = false
            waitForIdle()
            mainClock.autoAdvance = false
            isThere = true
            val heights = List(6) { frame().run { below().top - edge() } }
            assertEquals("from its first picture on", listOf(48f), heights.distinct())
            assertEquals(0f, screenshot().cyanAt(edge()), 0f)
        }
    }

    @Test
    fun `below another reply there is less room for the peak`() {
        position = NockerlMessagePosition.LAST
        showInChat(content = { Chat() }) {
            // 8 above it, and 2 of them stay free.
            assertEquals(6f, screenshot().peak(edge()).high.toFloat(), 1f)
        }
    }

    @Test
    fun `with the animations of the system off, the line stands still, and the box is there at once`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            // On a screen as wide as that of a phone, the peak rises in the middle by chance.
            setContent {
                NockerlTheme {
                    Box(Modifier.fillMaxSize().background(LocalNockerlColors.current.chatBg)) {
                        Box(Modifier.width(300.dp)) { Chat() }
                    }
                }
            }
            mainClock.autoAdvance = false
            repeat(4) { frame() }
            val seen = List(20) { frame().run { screenshot().peak(edge()) } }
            assertEquals("one place", 1, seen.distinct().size)
            assertEquals("in the middle", 12 + 254 / 2f, seen.first().at, 2f)
            assertEquals(11f, seen.first().high.toFloat(), 1f)
            reply = YES
            repeat(4) { frame() }
            assertEquals(48f, below().top - edge(), 0.5f)
            assertEquals(0f, screenshot().cyanAt(edge()), 0f)
        }

    @Composable
    private fun Chat() =
        Column(Modifier.padding(horizontal = 12.dp)) {
            NockerlMessage(USER) { Text("Do all tests pass?") }
            if (isThere) {
                NockerlMessage(
                    AGENT,
                    Modifier.testTag(REPLY).onSizeChanged { heights += it.height },
                    status = status,
                    position = position,
                ) { reply() }
            }
            NockerlMessage(USER, Modifier.testTag(NEXT)) { Text("Below it") }
        }

    /** The upper edge of the box, or the line that stands there. */
    private fun ComposeUiTest.edge(): Float =
        onNodeWithTag(REPLY).fetchSemanticsNode().place.top + if (position == NockerlMessagePosition.LAST) 8 else 16

    /** The words below it. */
    private fun ComposeUiTest.below() = onNodeWithText("Working").fetchSemanticsNode().place

    private fun ComposeUiTest.next(): Float = onNodeWithTag(NEXT).fetchSemanticsNode().place.top

    private fun recompositions(): Long = Recomposer.runningRecomposers.value.sumOf { it.changeCount }

    private fun rect(
        left: Int,
        top: Int,
        right: Int,
        bottom: Int,
    ) = Rect(left.toFloat(), top.toFloat(), right.toFloat(), bottom.toFloat())

    /** How much of the line is cyan. Of the two rows of pixels at the edge, one has more of it. */
    private fun Bitmap.cyanAt(edge: Float): Float =
        (12..<12 + WIDE).count { x -> (-1..0).any { isCyan(x, edge.toInt() + it) } } / WIDE.toFloat()

    /** How far the line has run. */
    private fun Bitmap.ranAt(edge: Float): Float =
        ((12..<399).lastOrNull { isCyan(it, edge.toInt() - 1) } ?: 11).minus(11) / WIDE.toFloat()

    private data class Peak(
        val at: Float,
        val high: Int,
    )

    /** Where the tip is, and how far above the line. */
    private fun Bitmap.peak(edge: Float): Peak {
        val top = (0..12).lastOrNull { up -> (12..<399).any { isCyan(it, edge.toInt() - 1 - up) } } ?: 0
        val tip = (12..<399).filter { isCyan(it, edge.toInt() - 1 - top) }
        return Peak(tip.average().toFloat(), top)
    }

    private fun Bitmap.isCyan(
        x: Int,
        y: Int,
    ): Boolean = Color(getPixel(x, y)).run { blue - red > 0.24f }

    private companion object {
        const val REPLY = "reply"
        const val NEXT = "next"

        /** So wide is a reply in the chat of 387 here. */
        const val WIDE = 356
        val YES: @Composable () -> Unit = { Text("Yes, all of them.") }
    }
}
