package com.dizyx.nockerl.design.gallery

import android.graphics.Color
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.performClick
import com.dizyx.nockerl.design.components.NockerlNotice
import com.dizyx.nockerl.design.components.NockerlPlan
import com.dizyx.nockerl.design.components.NockerlTodoItem
import com.dizyx.nockerl.design.components.NockerlTodoState.DONE
import com.dizyx.nockerl.design.components.NockerlTodoState.PENDING
import com.dizyx.nockerl.design.components.NockerlTodoState.RUNNING
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/**
 * The tag of an open box when room on the line is tight: it never disappears, never touches a neighbor, shows its
 * arrow only when there is room for it (with 8dp free beside it), keeps its place and width without the arrow, and
 * gains or loses the arrow when room changes while open.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w900dp-h970dp-mdpi")
class MessageBoxOpenTagRoomTest {
    @Before
    fun host() = declareHostActivity()

    private data class TagSnap(
        val name: String,
        val matcher: SemanticsMatcher,
        val rect: Rect,
    )

    private data class TagSet(
        val name: String,
        val question: Boolean = true,
        val plan: Boolean = true,
        val running: Boolean = true,
        val stop: Boolean = true,
    )

    @Test
    fun `at 443 to 360 with letters 1x and 1,3x, open tag stays, never touches, arrow only with room`() {
        val sets =
            listOf(
                TagSet("all four"),
                TagSet("no question", question = false),
                TagSet("no plan", plan = false),
                TagSet("no running", running = false),
                TagSet("no stop", stop = false),
            )
        val widths = listOf(443, 435, 427, 410, 360)
        for (scale in listOf(1f, 1.3f)) {
            val (runWordsW, runShortW) = measureRunningWidths(scale)
            for (set in sets) {
                val box = BoxOverChat()
                var wide by mutableStateOf(419)
                configure(box, set)
                showInChat(fontScale = scale, content = { box.Chat(wide) }) {
                    if (set.question && isOpen(QuestionTag)) {
                        onNode(QuestionTag).performClick()
                        waitForIdle()
                    }
                    for (screen in widths) {
                        val boxW = screen - 24
                        wide = boxW
                        waitForIdle()
                        val closed = placedTags()
                        val closedGap = minGap(closed)
                        val openers = closed.filter { it.name != "stop" }

                        for (opener in openers) {
                            val label = "scale=$scale w=$screen ${set.name} tap=${opener.name}"
                            onNode(opener.matcher).performClick()
                            waitForIdle()

                            assertTrue("$label: box opened", isOpen(opener.matcher))
                            val opened = placedTags()
                            val openTag =
                                opened.firstOrNull { it.name == opener.name }
                                    ?: throw AssertionError("$label: tag disappeared")

                            // Same tags stay visible as closed; opening never hides a tag.
                            assertEquals("$label: same tags", closed.map { it.name }, opened.map { it.name })

                            // No two tags are closer than 8dp (or what the line had before the tap).
                            val allowed = minOf(8f, closedGap) - 0.6f
                            opened.zipWithNext { a, b ->
                                val gap = b.rect.left - a.rect.right
                                assertTrue("$label: ${a.name}..${b.name} gap=$gap", gap >= allowed)
                            }
                            val boxLeft = (900f - boxW) / 2f
                            assertTrue("$label: inside box", opened.last().rect.right <= boxLeft + boxW + 0.5f)

                            // Check arrow presence vs available room.
                            val hasArrow =
                                if (opener.name == "running") {
                                    // Running with time shrinks when arrow replaces time; without time it grows by 23.
                                    val w = openTag.rect.width
                                    abs(w - (runWordsW + 23f)) <= 2f || abs(w - (runShortW + 23f)) <= 2f
                                } else {
                                    openTag.rect.width >= opener.rect.width + 20f
                                }
                            val spareClosed = spareRoom(closed, boxLeft, boxW, set.stop)
                            val runWasCompact =
                                closed.none { it.name == "running" } ||
                                    closed.first { it.name == "running" }.rect.width <= runShortW + 1.5f
                            if (hasArrow) {
                                assertTrue("$label: arrow keeps 8dp gap", minGap(opened) >= 7.4f)
                                for (before in closed) {
                                    if (before.name == "running" || before.name == opener.name) continue
                                    val now = opened.first { it.name == before.name }
                                    assertTrue(
                                        "$label: ${before.name} did not shrink (${before.rect.width} -> ${now.rect.width})",
                                        now.rect.width >= before.rect.width - 0.6f,
                                    )
                                }
                            } else {
                                assertEquals("$label: same left", opener.rect.left, openTag.rect.left, 0.6f)
                                assertEquals("$label: same width", opener.rect.width, openTag.rect.width, 0.6f)
                                if (runWasCompact) {
                                    assertTrue("$label: spare=$spareClosed should be < 23", spareClosed < 23.5f)
                                }
                            }

                            // Closing restores the exact same line as before.
                            onNode(opener.matcher).performClick()
                            waitForIdle()
                            assertEquals("$label: closed", false, isOpen(opener.matcher))
                            val restored = placedTags()
                            assertEquals("$label: restored names", closed.map { it.name }, restored.map { it.name })
                            for ((a, b) in closed zip restored) {
                                assertEquals("$label: ${a.name} left", a.rect.left, b.rect.left, 0.6f)
                                assertEquals("$label: ${a.name} width", a.rect.width, b.rect.width, 0.6f)
                            }
                        }
                    }
                }
            }
        }
    }

    @Test
    fun `at 443 and 435 with all four tags, drawn running pill never touches or overlaps Stop`() {
        for (boxW in listOf(419, 410)) {
            val box = BoxOverChat()
            configure(box, TagSet("all four"))
            showInChat(content = { box.Chat(boxW) }) {
                if (isOpen(QuestionTag)) {
                    onNode(QuestionTag).performClick()
                    waitForIdle()
                }
                val closedRun = pill(RunningTag)
                val closedStop = pill(StopTag)
                runningTag().performClick()
                waitForIdle()
                assertTrue("boxW=$boxW open", isOpen(RunningTag))
                val openRun = pill(RunningTag)
                val openStop = pill(StopTag)
                assertEquals("boxW=$boxW same width", closedRun.width, openRun.width, 0.6f)
                assertEquals("boxW=$boxW same left", closedRun.left, openRun.left, 0.6f)
                assertTrue("boxW=$boxW gap >= 8", openStop.left - openRun.right >= 7.5f)
                // Verify drawn pixels: at least 6px of clear cyan gap (no pill border touching Stop) right before Stop.
                val pic = screenshot()
                val midY = openRun.center.y.toInt()
                val between = (openRun.right.toInt() + 2 until openStop.left.toInt() - 2)
                assertTrue("boxW=$boxW has clear gap pixels: $between", between.count() >= 4)
                val topY = openRun.top.toInt() + 2
                val cyanTop =
                    between.count { x ->
                        val p = pic.getPixel(x, topY)
                        (p and 0xFF) - (p shr 16 and 0xFF) > 60
                    }
                assertEquals("boxW=$boxW no overflowing pill border in gap at y=$topY (midY=$midY)", 0, cyanTop)
            }
        }
    }

    @Test
    fun `resizing and Stop coming or going toggles the arrow and keeps running at 410 and 360`() {
        val box = BoxOverChat()
        configure(box, TagSet("all four"))
        var wide by mutableStateOf(828)
        showInChat(content = { box.Chat(wide) }) {
            if (isOpen(QuestionTag)) {
                onNode(QuestionTag).performClick()
                waitForIdle()
            }
            runningTag().performClick()
            waitForIdle()
            val wideW = pill(RunningTag).width
            assertTrue("wide has arrow ($wideW)", wideW > 95f)

            // Fold closes to 443 (box 419): running stays, loses its arrow, zero overlap.
            wide = 419
            waitForIdle()
            val at443 = placedTags()
            assertEquals(listOf("question", "plan", "running", "stop"), at443.map { it.name })
            val compactW = pill(RunningTag).width
            assertTrue("443 compact without arrow ($compactW)", compactW < 52f)
            assertTrue("443 gap >= 8", minGap(at443) >= 7.4f)

            // Narrower (410 and 360): open running tag NEVER disappears; other tags give way.
            for (screen in listOf(410, 360)) {
                wide = screen - 24
                waitForIdle()
                val narrow = placedTags()
                assertTrue("w=$screen running stays", narrow.any { it.name == "running" })
                assertTrue("w=$screen gap >= 8: $narrow", minGap(narrow) >= 7.4f)
            }

            // Back to 443, then Stop goes away: arrow comes (+23dp)!
            wide = 419
            waitForIdle()
            assertEquals("443 no arrow again", compactW, pill(RunningTag).width, 0.6f)
            box.stops = false
            waitForIdle()
            val withArrowW = pill(RunningTag).width
            assertTrue("without Stop arrow comes ($withArrowW vs $compactW)", withArrowW > compactW + 20f)

            // Stop comes back: arrow goes away, zero overlap.
            box.stops = true
            waitForIdle()
            assertEquals("with Stop arrow goes", compactW, pill(RunningTag).width, 0.6f)
            assertTrue("gap >= 8", minGap(placedTags()) >= 7.4f)
        }
    }

    @Test
    fun `without room for the arrow at 443, nothing about the tag moves horizontally while opening or closing`() {
        for (target in listOf(RunningTag, PlanTag)) {
            val box = BoxOverChat()
            configure(box, TagSet("all four"))
            showInChat(content = { box.Chat(419) }) {
                if (isOpen(QuestionTag)) {
                    onNode(QuestionTag).performClick()
                    waitForIdle()
                }
                val before = pill(target)
                mainClock.autoAdvance = false
                onNode(target).performClick()
                repeat(50) { i ->
                    frame()
                    val now = pill(target)
                    assertEquals("open frame $i left", before.left, now.left, 0.6f)
                    assertEquals("open frame $i width", before.width, now.width, 0.6f)
                    assertTrue("open frame $i gap", pill(StopTag).left - pill(RunningTag).right >= 7.4f)
                }
                onNode(target).performClick()
                repeat(50) { i ->
                    frame()
                    val now = pill(target)
                    assertEquals("close frame $i left", before.left, now.left, 0.6f)
                    assertEquals("close frame $i width", before.width, now.width, 0.6f)
                }
            }
        }
    }

    @Test
    fun `words that end with dots anyway give the arrow a few of their letters, and so do the ones of a notice`() {
        val long = "No connection to the shop with the roses, and nobody there picks up the phone today or tomorrow"
        val notice = NockerlNotice(long, isError = true, onDismiss = {}, fullText = long)
        for (tag in listOf(NoticeTag, RunningTag)) {
            val box = BoxOverChat()
            if (tag === NoticeTag) box.notice = notice
            box.running = if (tag === NoticeTag) null else box.running!!.copy(line = long, time = null)
            var wide by mutableStateOf(876)
            showInChat(content = { box.Chat(wide) }) {
                onNode(tag).performClick()
                waitForIdle()
                val (arrow, room) = endOf(tag) to pill(tag).width
                // In the first one, all words of the notice have room, but not with the arrow.
                val narrow = listOf(418, 336)
                for (boxW in if (tag === NoticeTag) listOf((room.toInt() + 2 * 34) / 2 * 2 - 2) + narrow else narrow) {
                    wide = boxW
                    waitForIdle()
                    assertTrue("$boxW: open", isOpen(tag))
                    assertTrue("$boxW: inside", pill(tag).right <= (900f + boxW) / 2 - 33.5f)
                    assertTrue("$boxW: the arrow is there", arrow.isLike(endOf(tag)))
                    onNode(tag).performClick()
                    waitForIdle()
                    assertFalse("$boxW: closed without an arrow", arrow.isLike(endOf(tag)))
                    onNode(tag).performClick()
                    waitForIdle()
                    assertTrue("$boxW: and there again", arrow.isLike(endOf(tag)))
                }
            }
        }
    }

    /** How bright each pixel is at the end of a tag, where its arrow or its cross stands. */
    private fun ComposeUiTest.endOf(tag: SemanticsMatcher): List<Int> {
        val (at, picture) = pill(tag) to screenshot()
        val (right, middle) = at.right.toInt() to at.center.y.toInt()
        return (right - 24..right - 3).flatMap { x ->
            (middle - 6..middle + 6).map { y -> Color.green(picture.getPixel(x, y)) }
        }
    }

    /** At another place, a pixel can be a tiny bit brighter. */
    private fun List<Int>.isLike(other: List<Int>): Boolean =
        zip(other).all { (one, another) -> abs(one - another) < 8 }

    private fun configure(
        box: BoxOverChat,
        set: TagSet,
    ) {
        box.question = if (set.question) box.asks("q1") else null
        box.plan = if (set.plan) NockerlPlan(Five) else null
        box.running = if (set.running) BoxOverChat().running else null
        box.stops = set.stop
    }

    private fun measureRunningWidths(scale: Float): Pair<Float, Float> {
        var wordsW = 0f
        var shortW = 0f
        val box = BoxOverChat()
        box.running = box.running!!.copy(line = "2 running", time = null)
        showInChat(fontScale = scale, content = { box.Chat(800) }) {
            wordsW = pill(RunningTag).width
            box.running = box.running!!.copy(line = "2", time = null)
            waitForIdle()
            shortW = pill(RunningTag).width
        }
        return wordsW to shortW
    }

    private fun ComposeUiTest.placedTags(): List<TagSnap> =
        listOf(
            "question" to QuestionTag,
            "plan" to PlanTag,
            "running" to RunningTag,
            "stop" to StopTag,
        ).mapNotNull { (name, matcher) ->
            val nodes = onAllNodes(matcher).fetchSemanticsNodes().filter { it.layoutInfo.isPlaced }
            if (nodes.isEmpty()) null else TagSnap(name, matcher, pill(matcher))
        }

    private fun minGap(tags: List<TagSnap>): Float =
        tags.zipWithNext { a, b -> b.rect.left - a.rect.right }.minOrNull() ?: Float.POSITIVE_INFINITY

    private fun spareRoom(
        tags: List<TagSnap>,
        boxLeft: Float,
        boxW: Int,
        hasStop: Boolean,
    ): Float {
        val stop = tags.firstOrNull { it.name == "stop" }
        val lastLeft = tags.lastOrNull { it.name != "stop" } ?: return boxW.toFloat()
        return if (hasStop && stop != null) {
            stop.rect.left - lastLeft.rect.right - 8f
        } else {
            boxLeft + boxW - 34f - lastLeft.rect.right
        }
    }

    private companion object {
        val Five =
            listOf(
                NockerlTodoItem("Measure the bed at the wall", DONE, id = "measure"),
                NockerlTodoItem("Look up how wide a rose gets", DONE, id = "width"),
                NockerlTodoItem("Find out how many fit", RUNNING, id = "count"),
                NockerlTodoItem("Draw the three rows", PENDING, id = "draw"),
                NockerlTodoItem("Write the order", PENDING, id = "order"),
            )
    }
}
