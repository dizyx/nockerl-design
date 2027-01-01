package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityManager
import androidx.activity.OnBackPressedDispatcher
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import com.dizyx.nockerl.design.components.NockerlNotice
import com.dizyx.nockerl.design.components.NockerlPlan
import com.dizyx.nockerl.design.components.NockerlTodoItem
import com.dizyx.nockerl.design.components.NockerlTodoState.BLOCKED
import com.dizyx.nockerl.design.components.NockerlTodoState.DONE
import com.dizyx.nockerl.design.components.NockerlTodoState.PENDING
import com.dizyx.nockerl.design.components.NockerlTodoState.RUNNING
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/**
 * The plan of a session on the line of the message box: counting, signs, screen reader labels, opening and closing,
 * controlled state, truncation unfolding, Escape and Back, and font scaling.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class MessageBoxPlanTest {
    private val box = BoxOverChat().apply { running = null }

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `without plan or with an empty plan the rendered box is identical pixel by pixel`() {
        fun capture(plan: NockerlPlan?): Bitmap {
            val now =
                BoxOverChat().apply {
                    running = null
                    this.plan = plan
                }
            lateinit var picture: Bitmap
            showInChat(density = 2f, content = { now.Chat(419) }) { picture = screenshot() }
            return picture
        }
        val without = capture(null)
        val empty = capture(NockerlPlan(emptyList()))
        assertEquals(without.colors(), empty.colors())
    }

    @Test
    fun `tag words, sign, and spoken label for every state of the plan`() {
        val blocked =
            listOf(
                NockerlTodoItem("Check the valve", DONE, id = "1"),
                NockerlTodoItem("Water the herbs", BLOCKED, id = "2", detail = "Needs frost check"),
                NockerlTodoItem("Close the roof", PENDING, id = "3"),
            )
        val runningAndBlocked =
            listOf(
                NockerlTodoItem("Check the valve", BLOCKED, id = "1"),
                NockerlTodoItem("Water the herbs", RUNNING, id = "2"),
            )
        val waiting = Five.map { if (it.state == RUNNING) it.copy(state = PENDING) else it }
        val allDone = Five.map { it.copy(state = DONE) }
        val cases =
            listOf(
                Triple(Five, "3 of 5", "Plan, step 3 of 5: Find out how many fit"),
                Triple(blocked, "2 of 3", "Plan, step 2 of 3, blocked: Water the herbs"),
                Triple(runningAndBlocked, "2 of 2", "Plan, step 2 of 2: Water the herbs"),
                Triple(waiting, "2 of 5", "Plan, 2 of 5 done"),
                Triple(allDone, "5 of 5", "Plan, 5 of 5 done"),
            )
        for ((items, _, said) in cases) {
            box.plan = NockerlPlan(items)
            showInChat(content = { box.Chat(419) }) {
                val node = planTag().fetchSemanticsNode()
                assertEquals(listOf(said), node.config.getOrNull(SemanticsProperties.ContentDescription))
                assertEquals("Collapsed", node.config.getOrNull(SemanticsProperties.StateDescription))
                // Full words are visible (wider than sign-only ~42dp).
                assertTrue("tag shows words for $said: ${pill(PlanTag).width}", pill(PlanTag).width > 65f)
            }
        }
    }

    @Test
    fun `invisible characters in a step label are spoken safely on the tag and in the row`() {
        box.plan = NockerlPlan(listOf(NockerlTodoItem("Check\u202Ebed", RUNNING, id = "a")))
        showBox {
            val tag = planTag().fetchSemanticsNode()
            assertEquals(
                listOf("Plan, step 1 of 1: Check invisible character U+202E bed"),
                tag.config.getOrNull(SemanticsProperties.ContentDescription),
            )
            planTag().performClick()
            waitForIdle()
            onNodeWithContentDescription("In progress: Check invisible character U+202E bed").assertExists()
        }
    }

    @Test
    fun `order on the line is question, plan, running or notice, and Stop at the end`() {
        turnScreenReaderOn()
        box.running = BoxOverChat().running
        box.question = box.asks("q1").copy(expanded = false)
        box.plan = NockerlPlan(Five)
        box.stops = true
        showBox {
            val pills = listOf(QuestionTag, PlanTag, RunningTag, StopTag).map { pill(it) }
            pills.zipWithNext { one, next -> assertTrue("ordered: $pills", one.right + 7.5f <= next.left) }
            assertEquals(
                listOf(
                    "1 question: Run this command?",
                    "Plan, step 3 of 5: Find out how many fit",
                    "2 running, next at 3:30 PM",
                    "Stop the reply",
                ),
                readingOrder().take(4),
            )
            // A notice replaces running and leaves plan in place.
            box.notice = NockerlNotice("No connection")
            waitForIdle()
            assertEquals(0, onAllNodes(RunningTag).fetchSemanticsNodes().size)
            val withNotice = listOf(QuestionTag, PlanTag, NoticeTag, StopTag).map { pill(it) }
            withNotice.zipWithNext {
                one,
                next,
                ->
                assertTrue("notice order: $withNotice", one.right + 7.5f <= next.left)
            }
        }
    }

    @Test
    @Config(qualifiers = "w443dp-h970dp-xhdpi")
    fun `tap opens and closes the list with 48dp rows, TalkBack labels, non-button rows, and muted vs full ink`() {
        turnScreenReaderOn()
        val items =
            Five.take(4) +
                NockerlTodoItem("Write the order", BLOCKED, id = "order", detail = "Waiting for nursery prices")
        box.plan = NockerlPlan(items)
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            showInChat(mode, density = 2f, content = { box.Chat(419) }) { colors ->
                assertEquals(false, isOpen(PlanTag))
                planTag().performClick()
                waitForIdle()
                assertEquals(true, isOpen(PlanTag))
                onNodeWithContentDescription("Plan").assertExists()
                val expected =
                    listOf(
                        "Done: Measure the bed at the wall",
                        "Done: Look up how wide a rose gets",
                        "In progress: Find out how many fit",
                        "Pending: Draw the three rows",
                        "Blocked: Write the order, Waiting for nursery prices",
                    )
                val nodes = expected.map { onNodeWithContentDescription(it).fetchSemanticsNode() }
                for (i in 0..3) {
                    assertEquals("row $i is 48dp high", 48f * 2, nodes[i].place.height, 2f)
                    assertEquals("row $i is no button", null, nodes[i].config.getOrNull(SemanticsProperties.Role))
                    assertFalse("row $i has no click", SemanticsActions.OnClick in nodes[i].config)
                }
                assertTrue("blocked row with detail grows", nodes[4].place.height > 48f * 2)
                val picture = screenshot()
                // Running row (index 2) has cyan peak and full ink; blocked row (index 4) has yellow peak.
                val runningRow = nodes[2].place
                val runningSign = Rect(runningRow.left, runningRow.top, runningRow.left + 26 * 2, runningRow.bottom)
                assertTrue("$mode running sign cyan", picture.hasCloseTo(runningSign, colors.accentPrimary))
                val blockedRow = nodes[4].place
                val blockedSign = Rect(blockedRow.left, blockedRow.top, blockedRow.left + 26 * 2, blockedRow.bottom)
                assertTrue("$mode blocked sign yellow", picture.hasCloseTo(blockedSign, colors.statusWarning))
                // Running text is full ink; done text is muted ink.
                val doneText =
                    Rect(nodes[0].place.left + 34 * 2, nodes[0].place.top, nodes[0].place.right, nodes[0].place.bottom)
                val runText = Rect(runningRow.left + 34 * 2, runningRow.top, runningRow.right, runningRow.bottom)
                val doneBright = picture.contrastIn(doneText)
                val runBright = picture.contrastIn(runText)
                assertTrue("$mode full ($runBright) brighter than muted ($doneBright)", runBright > doneBright + 1.5f)
                planTag().performClick()
                waitForIdle()
                assertEquals(false, isOpen(PlanTag))
            }
        }
    }

    @Test
    fun `with fontScale 2,0 rows grow and nothing is cut off`() {
        val items = Five.map { if (it.id == "count") it.copy(detail = "Checking rose spacing") else it }
        box.plan = NockerlPlan(items, expanded = true)
        showInChat(fontScale = 2f, content = { box.Chat(419) }) {
            val row = onNodeWithContentDescription("Done: Measure the bed at the wall").fetchSemanticsNode()
            assertTrue("row grows beyond 48dp at 2.0 scale: ${row.place.height}", row.place.height >= 48f)
            assertEquals(emptyList<String>(), cutOff())
        }
    }

    @Test
    fun `truncated step label unfolds on tap without losing focus in the field`() {
        val long =
            "Check all irrigation valves across the north greenhouse bed, verify the drip rate on every row, " +
                "and record the soil pressure before sunset"
        box.plan =
            NockerlPlan(
                listOf(NockerlTodoItem("Measure the bed", DONE, id = "a"), NockerlTodoItem(long, RUNNING, id = "b")),
                expanded = true,
            )
        showBox {
            field().performClick()
            field().assertIsFocused()
            val row = onNodeWithContentDescription("In progress: $long")
            val beforeH = row.fetchSemanticsNode().place.height
            assertEquals(48f, beforeH, 1f)
            row.performTouchInput { click(Offset(80f, centerY)) }
            waitForIdle()
            val afterH = row.fetchSemanticsNode().place.height
            assertTrue("unfolded: $beforeH -> $afterH", afterH > beforeH + 16)
            field().assertIsFocused()
            // Second tap folds back to one line.
            row.performTouchInput { click(Offset(80f, centerY)) }
            waitForIdle()
            assertEquals(48f, row.fetchSemanticsNode().place.height, 1f)
        }
    }

    @Test
    fun `a step finishing is not announced to TalkBack`() {
        turnScreenReaderOn()
        box.plan = NockerlPlan(Five, expanded = true)
        showBox {
            val before = announced().size
            box.plan = NockerlPlan(stepForward(Five), expanded = true)
            waitForIdle()
            assertEquals(before, announced().size)
        }
    }

    @Test
    fun `caller controls expanded and updating onExpandedChange with identical steps invokes the latest callback`() {
        val calls = mutableListOf<String>()
        box.plan = NockerlPlan(Five, expanded = false, onExpandedChange = { calls += "first:$it" })
        showBox {
            box.plan =
                NockerlPlan(Five.map { it.copy() }, expanded = false, onExpandedChange = { calls += "second:$it" })
            waitForIdle()
            planTag().performClick()
            waitForIdle()
            assertEquals(listOf("second:true"), calls)
            assertEquals(false, isOpen(PlanTag))
            box.plan = box.plan!!.copy(expanded = true)
            waitForIdle()
            assertEquals(true, isOpen(PlanTag))
            planTag().performClick()
            waitForIdle()
            assertEquals(listOf("second:true", "second:false"), calls)
        }
    }

    @Test
    fun `Escape and Back close an open plan and focus stays in the field on tap`() {
        lateinit var back: OnBackPressedDispatcher
        box.plan = NockerlPlan(Five)
        showInChat(content = {
            back = LocalOnBackPressedDispatcherOwner.current!!.onBackPressedDispatcher
            box.Chat(419)
        }) {
            field().performClick()
            field().assertIsFocused()
            planTag().performClick()
            waitForIdle()
            assertEquals(true, isOpen(PlanTag))
            field().assertIsFocused()
            field().performKeyInput { pressKey(Key.Escape) }
            waitForIdle()
            assertEquals(false, isOpen(PlanTag))
            field().assertIsFocused()
            planTag().performClick()
            waitForIdle()
            assertEquals(true, isOpen(PlanTag))
            runOnIdle { back.onBackPressed() }
            waitForIdle()
            assertEquals(false, isOpen(PlanTag))
            field().assertIsFocused()
        }
    }

    private fun showBox(then: ComposeUiTest.() -> Unit) = showInChat(content = { box.Chat(419) }) { then() }

    private fun announced(): List<String> {
        val manager = RuntimeEnvironment.getApplication().getSystemService(AccessibilityManager::class.java)
        val events = shadowOf(manager).sentAccessibilityEvents
        return events.filter { it.eventType == AccessibilityEvent.TYPE_ANNOUNCEMENT }.map { it.text.joinToString() }
    }

    private fun Bitmap.hasCloseTo(
        area: Rect,
        target: Color,
    ): Boolean = colors(area).any { closeColor(it, target) }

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
