package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.runtime.Recomposer
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.runComposeUiTest
import com.dizyx.nockerl.design.components.NockerlNotice
import com.dizyx.nockerl.design.components.NockerlRunning
import com.dizyx.nockerl.design.tokens.NockerlTheme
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
 * How the message box looks with something in its edge, and how it moves: what still runs, and "Stop" for the reply.
 * One dp is one pixel, unless a test says something else.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class MessageBoxTest {
    private val box = BoxOverChat()

    @Before
    fun host() = declareHostActivity()

    @Test
    @Config(qualifiers = "w822dp-h891dp-mdpi")
    fun `apart from its tags, a closed box looks as it does without them`() {
        val notice = NockerlNotice("No connection. It is saved, and goes out later", onDismiss = {})
        // Alone and together, and one with only a number.
        val onLine =
            mapOf<String, (BoxOverChat) -> Unit>(
                "what runs, and Stop" to { it.stops = true },
                "a number, and Stop" to {
                    it.running = NockerlRunning(listOf(it.tests), "1")
                    it.stops = true
                },
                "only Stop" to {
                    it.running = null
                    it.stops = true
                },
                "a notice" to { it.notice = notice },
                "a notice, and Stop" to {
                    it.notice = notice
                    it.stops = true
                },
            )
        for (text in listOf("", "One\nTwo", "One\nTwo\nThree", "1\n2\n3\n4\n5")) {
            val (without, _) = look(text) { it.running = null }
            for ((what, put) in onLine) {
                val (with, tags) = look(text, put)
                val different =
                    with.colors().zip(without.colors()).withIndex().filter { (at, both) ->
                        val (x, y) = at % with.width + 0.5f to at / with.width + 0.5f
                        val isBeside = tags.none { x in it.left..it.right && y in it.top..it.bottom }
                        isAnother(both.first, both.second) && isBeside
                    }
                val places = different.take(3).map { (at, _) -> at % with.width to at / with.width }
                assertEquals("$what, \"$text\": $places are not in $tags", 0, different.size)
            }
        }
    }

    /** A border and a path with the same edge differ by a hair where that is round. */
    private fun isAnother(
        one: Int,
        other: Int,
    ) = listOf(0, 8, 16).any { abs((one shr it and 0xFF) - (other shr it and 0xFF)) > 4 }

    /** How it looks with something on its line, and where that stands. */
    private fun look(
        text: String,
        put: (BoxOverChat) -> Unit,
    ): Pair<Bitmap, List<Rect>> {
        val now = BoxOverChat().also { it.text = text }.also(put)
        lateinit var picture: Bitmap
        val tags = mutableListOf<Rect>()
        showInChat(density = 2f, content = { now.Chat() }) {
            picture = screenshot()
            for (tag in listOf(RunningTag, NoticeTag, StopTag)) {
                if (onAllNodes(tag).fetchSemanticsNodes().isNotEmpty()) tags += pill(tag)
            }
        }
        return picture to tags
    }

    @Test
    fun `it opens over the chat, and nothing moves out of its way`() {
        box.stops = true
        showInChat(content = { box.Chat() }) {
            field().performClick()
            field().performTextInput("Hello")
            val places = { listOf(field(), onNodeWithTag(BoxOverChat.BEHIND)).map { it.fetchSemanticsNode().place } }
            val before = places()
            assertEquals(emptyList<String>(), jobs())
            runningTag().performClick()
            waitForIdle()
            assertEquals("everything stays where it was", before, places())
            val rows = listOf("Run all tests, $TIME", "Find all uses, $TIME", "Goes on at 3:30 PM, in 10 min")
            assertEquals(rows, jobs())
            field().assertIsFocused()
            val text =
                field()
                    .fetchSemanticsNode()
                    .config
                    .getOrNull(SemanticsProperties.EditableText)
                    ?.text
            assertEquals("it keeps its text", "Hello", text)
            // 10 above the rows, and each of the three is 44 high.
            assertEquals(142f, lift(), 1f)
            val first = onNode(job("Run all")).fetchSemanticsNode().place
            assertEquals(messageRow() - 142 + 10, first.top, 1f)
            val (tag, stop) =
                listOf(pill(RunningTag), pill(StopTag)).map { it.center.y }
            assertEquals("both tags stand on the edge", tag, stop, 0.5f)
            runningTag().performClick()
            waitForIdle()
            assertEquals("closed", emptyList<String>(), jobs())
            assertEquals(0f, lift(), 1f)
            field().assertIsFocused()
        }
    }

    @Test
    fun `the rows come out from behind the message, and nothing of them shines through it`() {
        box.text = "Hello"
        showInChat(content = { box.Chat() }) {
            // Without its corners, and below the tag. Both change while it opens.
            val message = Rect(60f, messageRow() + 14, 330f, messageRow() + 60)
            val before = screenshot().colors(message)
            mainClock.autoAdvance = false
            runningTag().performClick()
            val tops =
                List(45) {
                    frame()
                    assertTrue("picture $it is another one", before == screenshot().colors(message))
                    val first = onAllNodes(job("Run all")).fetchSemanticsNodes().firstOrNull() ?: return@List null
                    assertTrue("picture $it: below the edge", first.place.top >= messageRow() - lift())
                    first.place.top
                }
            val seen = tops.filterNotNull()
            assertEquals("at first it is behind the message", messageRow() + 10, seen.first(), 12f)
            assertEquals("at the end it is where it belongs", messageRow() - 142 + 10, seen.last(), 1f)
        }
    }

    @Test
    fun `the edge is as high as the rows below it, and none of them jumps`() =
        showOpen {
            mainClock.autoAdvance = false
            box.now(box.tests, box.timer)
            val goes = List(40) { frame().lift() }
            assertEquals("one is gone: $goes", 142f - 44, goes.last(), 1f)
            box.now(box.tests, box.search, box.timer)
            val comes = List(40) { frame().lift() }
            assertEquals("and here again: $comes", 142f, comes.last(), 1f)
            for (way in listOf(goes, comes)) {
                val steps = way.zipWithNext { one, other -> other - one }
                assertTrue("no step is larger than 8: $steps", steps.all { it in -8f..8f })
                assertTrue("only one way: $steps", steps.all { it <= 1 } || steps.all { it >= -1 })
            }
        }

    @Test
    fun `when the last job is gone, the box closes by itself, and the tag goes last`() {
        val changes = mutableListOf<Boolean>()
        box.running = box.running!!.copy(onExpandedChange = { changes += it })
        showOpen {
            changes.clear()
            mainClock.autoAdvance = false
            box.running = null
            val seen =
                List(60) {
                    frame()
                    val hasTag = onAllNodes(RunningTag).fetchSemanticsNodes().isNotEmpty()
                    // Its words are gone last. White on dark has a contrast of 14.
                    if (hasTag && lift() > 12) {
                        val words = screenshot().contrastIn(pill(RunningTag).deflate(4f))
                        assertTrue("picture $it, ${lift()} high: $words", words > 10)
                    }
                    jobs().isNotEmpty() to hasTag
                }
            assertEquals("the app hears about it", listOf(false), changes)
            assertEquals(listOf(true to true, false to true, false to false), seen.distinct())
            box.running = NockerlRunning(listOf(box.tests), "1 running")
            mainClock.autoAdvance = true
            waitForIdle()
            assertEquals("the next job finds a closed box", false, isOpen())
        }
    }

    @Test
    fun `Stop rides on the line while the box opens and closes`() {
        box.stops = true
        showInChat(content = { box.Chat() }) {
            mainClock.autoAdvance = false
            for (way in listOf("opens", "closes")) {
                runningTag().performClick()
                repeat(30) {
                    frame()
                    val stop = pill(StopTag)
                    // The line comes out of it at its left and at its right, and it stands between these two heights.
                    val picture = screenshot()
                    val ends = listOf(stop.left - 4, stop.right + 4).map { x -> picture.lineAt(x) }
                    assertTrue("$way, $it: $ends, but $stop", stop.center.y in ends.min() - 1.5f..ends.max() + 1.5f)
                }
            }
        }
    }

    /** How far down the edge is at [x], in the picture. */
    private fun Bitmap.lineAt(x: Float): Float {
        val edge = colors(Rect(x, 0f, x + 1, height.toFloat())).indexOfFirst { it.looksCyan() }
        assertTrue("there is a line at $x", edge >= 0)
        return edge + 0.75f
    }

    private fun Int.looksCyan(): Boolean {
        val (red, blue) = (this shr 16 and 0xFF) to (this and 0xFF)
        return blue - red > 90
    }

    @Test
    @Config(qualifiers = "w900dp-h891dp-mdpi")
    fun `with little room the time goes first, then only the number stays, and then the tag is gone`() {
        box.stops = true
        var wide by mutableStateOf(800)
        for (letters in listOf(1f, 2f)) {
            showInChat(fontScale = letters, content = { box.Chat(wide) }) {
                fun tag(
                    width: Int = 800,
                    line: String = "2 running",
                    time: String? = "3:30 PM",
                ): Float {
                    wide = width
                    box.running = box.running!!.copy(line = line, time = time)
                    waitForIdle()
                    if (!runningTag().fetchSemanticsNode().layoutInfo.isPlaced) return 0f
                    val tag = pill(RunningTag)
                    val stop = pill(StopTag)
                    assertTrue("$letters, $width: $tag and $stop", tag.right + 7.5f <= stop.left)
                    return tag.width
                }
                val (all, words, number) = listOf(tag(), tag(time = null), tag(line = "2", time = null))
                assertTrue("$letters: $all, $words, $number", all > words + 50 && words > number + 40)
                val expected = if (letters == 1f) listOf(all, words, number) else listOf(words, number, 0f)
                assertEquals("$letters", expected, listOf(387, 300, 250).map { tag(it) })
                // Other words end with dots.
                val cut = tag(if (letters == 1f) 300 else 340, line = "Something that still runs")
                assertTrue("$letters: $cut", cut > number + 10)
                wide = 800
            }
        }
    }

    @Test
    fun `what stands above the box keeps its distance, and goes up with the highest place of its edge`() {
        box.photos = 2
        box.chip = true
        showInChat(content = { box.Chat() }) {
            val photo = onAllNodes(hasContentDescription("Remove attachment"))[0]
            val chip = onNodeWithTag(BoxOverChat.CHIP)

            fun free() = listOf(photo, chip).map { pill(RunningTag).top - it.fetchSemanticsNode().place.bottom }
            val before = free()
            mainClock.autoAdvance = false
            runningTag().performClick()
            repeat(40) {
                for ((then, now) in before zip frame().run { free() }) assertEquals("picture $it", then, now, 0.5f)
            }
            assertEquals(142f, lift(), 1f)
        }
    }

    @Test
    fun `a box that is off has no second line around its field`() {
        box.running = null
        for (enabled in listOf(true, false)) {
            box.enabled = enabled
            showInChat(content = { box.Chat() }) { colors ->
                val field = field().fetchSemanticsNode().place
                val side = Rect(field.left - 2, field.center.y, field.left + 4, field.center.y + 1)
                val seen = screenshot().colors(side).distinct()
                assertEquals("$enabled", listOf(colors.chromeSurface.toArgb()), seen)
            }
        }
    }

    @Test
    fun `it moves without composing anything again`() =
        showInChat(content = { box.Chat() }) {
            // The first time, the list is composed.
            repeat(2) { runningTag().performClick() }
            waitForIdle()
            mainClock.autoAdvance = false
            runningTag().performClick()
            repeat(6) { frame() }
            val before = Recomposer.runningRecomposers.value.sumOf { it.changeCount }
            val places = List(5) { frame().lift() }
            assertEquals("it does move: $places", 5, places.distinct().size)
            assertEquals(before, Recomposer.runningRecomposers.value.sumOf { it.changeCount })
        }

    @Test
    fun `with the animations of the system off it is there at once`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            setContent { NockerlTheme { box.Chat() } }
            mainClock.autoAdvance = false
            runningTag().performClick()
            repeat(4) { frame() }
            assertEquals(142f, lift(), 1f)
            box.stops = true
            repeat(4) { frame() }
            assertEquals("Stop, too", 1, onAllNodes(StopTag).fetchSemanticsNodes().size)
        }

    private fun showOpen(then: ComposeUiTest.() -> Unit) =
        showInChat(content = { box.Chat() }) {
            runningTag().performClick()
            waitForIdle()
            then()
        }

    private companion object {
        const val TIME = "4 minutes 12 seconds"
    }
}
