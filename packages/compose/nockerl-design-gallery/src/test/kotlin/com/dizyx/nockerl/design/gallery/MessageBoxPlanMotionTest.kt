package com.dizyx.nockerl.design.gallery

import androidx.compose.runtime.Recomposer
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.runComposeUiTest
import com.dizyx.nockerl.design.components.NockerlPlan
import com.dizyx.nockerl.design.components.NockerlTodoItem
import com.dizyx.nockerl.design.components.NockerlTodoState.DONE
import com.dizyx.nockerl.design.components.NockerlTodoState.PENDING
import com.dizyx.nockerl.design.components.NockerlTodoState.RUNNING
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
 * Motion, handoff, step mutations, peak geometry, recomposition counts, less motion, and reported open height for the
 * plan on the line of the message box.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class MessageBoxPlanMotionTest {
    private val box = BoxOverChat().apply { running = null }

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `question coming while plan is open takes over in one movement without closing in between`() {
        val heard = mutableListOf<String>()
        box.plan = NockerlPlan(Five, onExpandedChange = { heard += if (it) "plan opens" else "plan closes" })
        box.stops = true
        showBox {
            planTag().performClick()
            waitForIdle()
            val planH = lift(PlanTag)
            assertEquals(250f, planH, 1f)
            mainClock.autoAdvance = false
            box.question = box.asks("q1")
            val heights =
                List(50) {
                    frame()
                    val tags =
                        listOf(PlanTag, QuestionTag)
                            .filter { onAllNodes(it).fetchSemanticsNodes().isNotEmpty() }
                            .map { pill(it).center.y }
                    messageRow() - tags.min()
                }
            val qH = lift(QuestionTag)
            assertTrue("question opened ($qH)", qH > 120f)
            assertEquals(listOf(true, false), listOf(isOpen(QuestionTag), isOpen(PlanTag)))
            assertEquals(listOf("plan opens", "plan closes"), heard)
            assertTrue("never closed in between: $heights", heights.all { it >= minOf(planH, qH) - 6f })
            // Tap plan tag to switch back in one movement.
            planTag().performClick()
            val back =
                List(50) { frame().run { messageRow() - minOf(pill(PlanTag).center.y, pill(QuestionTag).center.y) } }
            assertEquals(listOf(false, true), listOf(isOpen(QuestionTag), isOpen(PlanTag)))
            assertTrue("back without closing: $back", back.all { it >= minOf(planH, qH) - 6f })
            // Question takes over again; answering closes the box and leaves plan closed.
            mainClock.autoAdvance = true
            box.question = box.asks("q2")
            waitForIdle()
            assertEquals(true, isOpen(QuestionTag))
            box.question = null
            waitForIdle()
            assertEquals(false, isOpen(PlanTag))
            assertEquals(0f, lift(PlanTag), 1f)
        }
    }

    @Test
    fun `when plan goes while open, box closes first, tag goes last, and app hears false once`() {
        val asked = mutableListOf<Boolean>()
        box.plan = NockerlPlan(Five, onExpandedChange = { asked += it })
        showBox {
            planTag().performClick()
            waitForIdle()
            assertEquals(listOf(true), asked)
            mainClock.autoAdvance = false
            box.plan = null
            val seen =
                List(70) {
                    frame()
                    val hasList =
                        onAllNodes(
                            hasContentDescription("Done: Measure", substring = true),
                        ).fetchSemanticsNodes().isNotEmpty()
                    val hasTag = onAllNodes(PlanTag).fetchSemanticsNodes().isNotEmpty()
                    hasList to hasTag
                }
            assertEquals(listOf(true, false), asked)
            assertTrue(
                "tag outlives list while closing: ${seen.distinct()}",
                (false to true) in seen && seen.last() == (false to false),
            )
            // A later plan does not reopen by itself.
            mainClock.autoAdvance = true
            box.plan = NockerlPlan(Five, onExpandedChange = { asked += it })
            waitForIdle()
            assertEquals(false, isOpen(PlanTag))
            assertEquals(listOf(true, false), asked)
        }
    }

    @Test
    fun `plan going away behind an open question leaves question open and notifies once`() {
        val asked = mutableListOf<Boolean>()
        box.plan = NockerlPlan(Five, expanded = true, onExpandedChange = { asked += it })
        box.question = box.asks("q1")
        showBox {
            assertEquals(true, isOpen(QuestionTag))
            asked.clear()
            box.plan = NockerlPlan(emptyList(), expanded = true, onExpandedChange = { asked += it })
            waitForIdle()
            box.plan = NockerlPlan(emptyList(), expanded = true, onExpandedChange = { asked += it })
            waitForIdle()
            assertEquals(true, isOpen(QuestionTag))
            assertEquals(listOf(false), asked)
        }
    }

    @Test
    fun `step coming or going animates, returning step stays, and duplicate labels without ids work`() {
        box.plan = NockerlPlan(Five, expanded = true)
        showBox {
            mainClock.autoAdvance = false
            box.plan = NockerlPlan(Five.filter { it.id != "draw" }, expanded = true)
            repeat(5) { frame() }
            val mid = lift(PlanTag)
            assertTrue("shrinking smoothly: $mid", mid < 250f && mid > 202f)
            box.plan = NockerlPlan(Five, expanded = true)
            repeat(50) { frame() }
            assertEquals(250f, lift(PlanTag), 1f)
            // Steps without ids sharing a label.
            mainClock.autoAdvance = true
            box.plan =
                NockerlPlan(
                    listOf(NockerlTodoItem("Water the bed", DONE), NockerlTodoItem("Water the bed", RUNNING)),
                    expanded = true,
                )
            waitForIdle()
            onNodeWithContentDescription("Done: Water the bed").assertExists()
            onNodeWithContentDescription("In progress: Water the bed").assertExists()
            onNodeWithContentDescription("Plan, step 2 of 2: Water the bed").assertExists()
        }
    }

    @Test
    fun `advancing steps while open moves signs and tag count with zero jump, and works mid-open too`() {
        box.plan = NockerlPlan(Five, expanded = true)
        showBox {
            val tagBefore = pill(PlanTag)
            val rowsBefore = rowTops()
            mainClock.autoAdvance = false
            box.plan = NockerlPlan(stepForward(Five), expanded = true)
            repeat(40) {
                frame()
                val tagNow = pill(PlanTag)
                assertEquals("frame $it tag left", tagBefore.left, tagNow.left, 0.5f)
                assertEquals("frame $it tag right", tagBefore.right, tagNow.right, 0.5f)
                assertEquals("frame $it rows fixed", rowsBefore, rowTops())
            }
            onNodeWithContentDescription("Plan, step 4 of 5: Draw the three rows").assertExists()
        }
        // Tag counts on while mid-opening without resetting or jumping.
        box.plan = NockerlPlan(Five)
        showBox {
            mainClock.autoAdvance = false
            planTag().performClick()
            val first = List(6) { frame().lift(PlanTag) }
            val mid = first.last()
            assertTrue("mid-opening: $mid", mid > 40f && mid < 230f)
            box.plan = NockerlPlan(stepForward(Five))
            val second = List(50) { frame().lift(PlanTag) }
            assertTrue("no jump on update: $mid -> ${second.first()}", abs(second.first() - mid) < 35f)
            assertEquals(250f, second.last(), 1f)
            onNodeWithContentDescription("Plan, step 4 of 5: Draw the three rows").assertExists()
        }
    }

    @Test
    fun `same steps draw nothing anew and moving composes nothing again`() {
        box.plan = NockerlPlan(Five.map { it.copy() }, expanded = true)
        var chatTick by mutableStateOf(0)
        showInChat(content = {
            @Suppress("UNUSED_VARIABLE")
            val tick = chatTick
            box.plan = NockerlPlan(Five.map { it.copy() }, expanded = true)
            box.Chat(419)
        }) {
            val rowBefore = onNodeWithContentDescription("In progress: Find out how many fit").fetchSemanticsNode()
            chatTick++
            waitForIdle()
            val rowAfter = onNodeWithContentDescription("In progress: Find out how many fit").fetchSemanticsNode()
            assertEquals(
                "same semantics node and place",
                rowBefore.id to rowBefore.place,
                rowAfter.id to rowAfter.place,
            )
        }
        // Opening moves with zero recompositions per frame.
        box.plan = NockerlPlan(Five)
        showBox {
            repeat(2) { planTag().performClick() }
            waitForIdle()
            mainClock.autoAdvance = false
            planTag().performClick()
            repeat(6) { frame() }
            val before = Recomposer.runningRecomposers.value.sumOf { it.changeCount }
            val places = List(5) { frame().lift(PlanTag) }
            assertEquals("it moves: $places", 5, places.distinct().size)
            assertEquals(
                "zero recompositions while moving",
                before,
                Recomposer.runningRecomposers.value.sumOf { it.changeCount },
            )
        }
    }

    @Test
    @Config(qualifiers = "w443dp-h970dp-xhdpi")
    fun `tag peak scales with running step while row peak stays at 0,62`() {
        fun peakTopIn(
            items: List<NockerlTodoItem>,
            onTag: Boolean,
        ): Int {
            box.plan = NockerlPlan(items, expanded = true)
            var topY = -1
            showInChat(density = 2f, content = { box.Chat(419) }) { colors ->
                val area =
                    if (onTag) {
                        val t = pill(PlanTag)
                        // Inside the 1.5dp pill border so the scan sees only the task sign peak.
                        Rect(t.left + 10 * 2, t.top + 3 * 2, t.left + 32 * 2, t.bottom - 3 * 2)
                    } else {
                        val r =
                            onNodeWithContentDescription(
                                "In progress:",
                                substring = true,
                            ).fetchSemanticsNode().place
                        Rect(r.left, r.top + 8 * 2, r.left + 26 * 2, r.bottom - 8 * 2)
                    }
                val pic = screenshot()
                val cyanYs =
                    (area.top.toInt() until area.bottom.toInt()).filter { y ->
                        (area.left.toInt() until area.right.toInt()).any { x ->
                            closeColor(pic.getPixel(x, y), colors.accentPrimary)
                        }
                    }
                topY = cyanYs.min() - area.top.toInt()
            }
            return topY
        }
        val firstRuns = Five.mapIndexed { i, step -> step.copy(state = if (i == 0) RUNNING else PENDING) }
        val tagAt3 = peakTopIn(Five, onTag = true)
        val tagAt1 = peakTopIn(firstRuns, onTag = true)
        val rowAt3 = peakTopIn(Five, onTag = false)
        val rowAt1 = peakTopIn(firstRuns, onTag = false)
        assertTrue("tag peak higher at 3/5 ($tagAt3) than 1/5 ($tagAt1)", tagAt3 < tagAt1 - 2)
        assertEquals("row peak stays at 0.62 regardless of step index", rowAt3.toFloat(), rowAt1.toFloat(), 1f)
    }

    @Test
    fun `less motion opens and closes at once and onOpenHeight reports the list height`() {
        box.heights.clear()
        box.plan = NockerlPlan(Five)
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            setContent { NockerlTheme { box.Chat(419) } }
            mainClock.autoAdvance = false
            planTag().performClick()
            repeat(4) { frame() }
            assertEquals(250f, lift(PlanTag), 1f)
            assertEquals(listOf(250f), box.heights)
            planTag().performClick()
            repeat(4) { frame() }
            assertEquals(0f, lift(PlanTag), 1f)
            assertEquals(listOf(250f, 0f), box.heights)
        }
    }

    private fun showBox(then: ComposeUiTest.() -> Unit) = showInChat(content = { box.Chat(419) }) { then() }

    private fun ComposeUiTest.rowTops(): List<Int> =
        Five.map { step ->
            onNode(
                hasContentDescription(step.label, substring = true) and !PlanTag,
            ).fetchSemanticsNode().place.top.toInt()
        }

    private fun closeColor(
        pixel: Int,
        target: Color,
    ): Boolean {
        val want = target.toArgb()
        return listOf(0, 8, 16).all { abs((pixel shr it and 0xFF) - (want shr it and 0xFF)) <= 36 }
    }

    private fun stepForward(items: List<NockerlTodoItem>): List<NockerlTodoItem> =
        items.mapIndexed { i, step ->
            when (i) {
                2 -> step.copy(state = DONE)
                3 -> step.copy(state = RUNNING)
                else -> step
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
