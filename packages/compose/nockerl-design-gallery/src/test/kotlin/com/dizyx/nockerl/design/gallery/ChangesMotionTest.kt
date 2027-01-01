package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Recomposer
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlChangedFile
import com.dizyx.nockerl.design.components.NockerlChanges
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

/** Frame-by-frame motion, holding still below a finger or scroll, and reduced motion in `NockerlChanges`. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class ChangesMotionTest {
    private var files by mutableStateOf<List<NockerlChangedFile>>(emptyList())
    private val opened = mutableListOf<String>()

    @Before
    fun host() {
        declareHostActivity()
        opened.clear()
    }

    @Test
    fun `cyan peak sinks smoothly into its gray mountain without a jump, and a non-peak rises directly`() {
        val writingFirst = listOf(ChangesFixtures.FOUR.first().copy(isWriting = true)) + ChangesFixtures.FOUR.drop(1)
        files = writingFirst
        showInChat(content = {
            Box(Modifier.width(370.dp).testTag("list")) {
                NockerlChanges(files, onOpen = { id, _ -> opened += id })
            }
        }) { colors ->
            val bg = colors.chatBg.toArgb()
            val rowTop =
                onNodeWithContentDescription(
                    "a.ts, being written, 60 new lines, 40 old lines, in src",
                ).fetchSemanticsNode().place.top
            // Mountains box ends 10dp above the first row, and is 80dp high with baseline at 78dp.
            val mTop = rowTop - 10f - 80f
            val baseY = (mTop + 78f).toInt()
            val area = Rect(6f, mTop, 364f, mTop + 80f)
            val before = screenshot()
            val peakBefore = before.cyanPeakHeight(area, baseY)
            assertTrue("cyan peak is tall while writing: $peakBefore", peakBefore in 68..76)

            // Transition from writing to done: peak sinks smoothly into its rising gray mountain without a jump.
            mainClock.autoAdvance = false
            files = ChangesFixtures.FOUR
            // The rightmost slot holds the file that was being written (x ~ 270..364).
            val rightSlot = Rect(260f, mTop, 364f, mTop + 80f)
            val drawn = mutableListOf<Int>()
            val cyan = mutableListOf<Int>()
            repeat(45) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
                val pic = screenshot()
                drawn += pic.drawnHeight(rightSlot, baseY, bg)
                cyan += pic.cyanPeakHeight(area, baseY)
            }
            val lowest = drawn.min()
            assertTrue("peak sinks before mountain rises (V curve): $drawn", lowest in 30..50)
            val jumps = drawn.zipWithNext { a, b -> abs(b - a) }
            assertTrue("no single-frame jump > 16: $jumps (drawn=$drawn)", jumps.max() <= 16)
            assertEquals("cyan peak is gone at the end: ${cyan.last()}", 0, cyan.last())
            val endPic = screenshot()
            val mHeight = endPic.mountainHeight(rightSlot, baseY, bg)
            assertTrue("gray mountain stands at full height: $mHeight", mHeight in 68..76)

            // A new file that was never a peak rises directly as a gray mountain (no cyan peak).
            files = listOf(ChangesFixtures.NEW_FILE) + ChangesFixtures.FOUR
            val newPeaks = mutableListOf<Int>()
            repeat(25) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
                newPeaks += screenshot().cyanPeakHeight(area, baseY)
            }
            assertTrue("never shows a cyan peak: $newPeaks", newPeaks.all { it == 0 })
        }
    }

    @Test
    fun `a new row unfolds smoothly without jumping`() {
        files = ChangesFixtures.FOUR
        showInChat(content = {
            Box(Modifier.width(370.dp)) { NockerlChanges(files, onOpen = { _, _ -> }) }
        }) {
            val topBefore =
                onNodeWithContentDescription(
                    "a.ts, 60 new lines, 40 old lines, in src",
                ).fetchSemanticsNode().place.top
            mainClock.autoAdvance = false
            files = listOf(ChangesFixtures.NEW_FILE) + ChangesFixtures.FOUR
            val tops = mutableListOf(topBefore)
            repeat(35) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
                tops +=
                    onNodeWithContentDescription(
                        "a.ts, 60 new lines, 40 old lines, in src",
                    ).fetchSemanticsNode().place.top
            }
            val diffs = tops.zipWithNext { a, b -> b - a }
            assertTrue("moves down smoothly: $tops", diffs.count { it > 0.5f } >= 4)
            assertTrue("no single-frame jump > 14: $diffs", diffs.max() <= 14f)
            assertEquals("shifted by one row (48dp)", 48f, tops.last() - topBefore, 1f)
        }
    }

    @Test
    fun `while somebody holds a finger on a row or scrolls, no row moves and numbers still update`() {
        val a = NockerlChangedFile(path = "a.ts", added = 1)
        val b = NockerlChangedFile(path = "b.ts", added = 2)
        val c = NockerlChangedFile(path = "c.ts", added = 3)
        files = listOf(a, b)
        lateinit var scroll: androidx.compose.foundation.ScrollState
        showInChat(content = {
            scroll = rememberScrollState()
            Column(Modifier.width(370.dp).height(300.dp).verticalScroll(scroll)) {
                NockerlChanges(files, onOpen = { id, _ -> opened += id })
                Box(Modifier.height(600.dp))
            }
        }) {
            mainClock.autoAdvance = false
            val bRow = onNodeWithContentDescription("b.ts, 2 new lines")
            val bTopBefore = bRow.fetchSemanticsNode().place.top
            // Put finger down on b.ts.
            bRow.performTouchInput { down(center) }
            mainClock.advanceTimeByFrame()
            waitForIdle()
            // New file c arrives above a and b, and b's count changes to 20 while finger is held!
            files = listOf(c, a, b.copy(added = 20))
            repeat(30) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            // Order is frozen: b.ts is still at bTopBefore, c.ts is not shown yet, but b's count and sum ARE updated!
            assertEquals(
                bTopBefore,
                onNodeWithContentDescription("b.ts, 20 new lines").fetchSemanticsNode().place.top,
                0.5f,
            )
            assertEquals(0, onAllNodes(hasContentDescription("c.ts,", substring = true)).fetchSemanticsNodes().size)
            onAllNodes(hasText("+20"), useUnmergedTree = true).fetchSemanticsNodes().single()
            onNodeWithContentDescription("3 files changed, 24 new lines").fetchSemanticsNode()
            // Lifting finger opens b.ts (not c.ts or a.ts!).
            onNodeWithContentDescription("b.ts, 20 new lines").performTouchInput { up() }
            mainClock.advanceTimeByFrame()
            waitForIdle()
            assertEquals(listOf("b.ts"), opened)
            // Still holds for 200ms after release; scrolling keeps it held.
            mainClock.advanceTimeBy(120)
            waitForIdle()
            runOnIdle { runBlocking { scroll.scrollTo(40) } }
            mainClock.advanceTimeBy(120)
            waitForIdle()
            assertEquals(0, onAllNodes(hasContentDescription("c.ts,", substring = true)).fetchSemanticsNodes().size)
            // After 200ms of rest, c.ts arrives at the top!
            mainClock.advanceTimeBy(300)
            repeat(30) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            val cTop = onNodeWithContentDescription("c.ts, 3 new lines").fetchSemanticsNode().place.top
            val bTopAfter = onNodeWithContentDescription("b.ts, 20 new lines").fetchSemanticsNode().place.top
            assertTrue("c.ts is above b.ts: $cTop < $bTopAfter", cTop < bTopAfter)
        }
    }

    @Test
    fun `while scrolling for 30 frames, NockerlChanges recomposes at most twice`() {
        files = ChangesFixtures.FOUR
        lateinit var scroll: androidx.compose.foundation.ScrollState
        showInChat(content = {
            scroll = rememberScrollState()
            Column(Modifier.width(370.dp).height(300.dp).verticalScroll(scroll)) {
                NockerlChanges(files, onOpen = { _, _ -> })
                Box(Modifier.height(600.dp))
            }
        }) {
            mainClock.autoAdvance = false
            val before = recompositions()
            repeat(30) { step ->
                runOnIdle { runBlocking { scroll.scrollTo((step + 1) * 8) } }
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            mainClock.advanceTimeBy(300)
            mainClock.advanceTimeByFrame()
            waitForIdle()
            val after = recompositions() - before
            assertTrue("recomposed at most twice while scrolling 30 frames, was $after", after <= 2L)
        }
    }

    private fun recompositions(): Long = Recomposer.runningRecomposers.value.sumOf { it.changeCount }

    @Test
    fun `with animations turned off in the system, everything is in its place with the next frame`() {
        files = listOf(ChangesFixtures.FOUR.first().copy(isWriting = true)) + ChangesFixtures.FOUR.drop(1)
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            setContent {
                NockerlTheme {
                    Box(Modifier.width(370.dp)) { NockerlChanges(files, onOpen = { _, _ -> }) }
                }
            }
            waitForIdle()
            val aBefore =
                onNodeWithContentDescription(
                    "a.ts, being written, 60 new lines, 40 old lines, in src",
                ).fetchSemanticsNode().place.top
            mainClock.autoAdvance = false
            runOnIdle { files = listOf(ChangesFixtures.NEW_FILE) + ChangesFixtures.FOUR }
            val tops =
                List(6) {
                    mainClock.advanceTimeByFrame()
                    waitForIdle()
                    onNode(hasContentDescription("a.ts,", substring = true)).fetchSemanticsNode().place.top
                }
            val inBetween = tops.filter { abs(it - aBefore) > 1f && abs(it - (aBefore + 48f)) > 1f }
            assertEquals("never in between: $tops", emptyList<Float>(), inBetween)
            assertEquals("row jumped straight into place: $tops", 48f, abs(tops.last() - aBefore), 1f)
            onNodeWithContentDescription("a.ts, 60 new lines, 40 old lines, in src").fetchSemanticsNode()
            val mTop = aBefore - 10f - 80f
            assertEquals(
                "cyan peak gone immediately",
                0,
                screenshot().cyanPeakHeight(Rect(6f, mTop, 364f, mTop + 80f), (mTop + 78f).toInt()),
            )
        }
    }
}
