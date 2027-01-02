package com.dizyx.nockerl.design.gallery

import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.swipe
import androidx.compose.ui.unit.LayoutDirection
import com.dizyx.nockerl.design.components.NockerlPlan
import com.dizyx.nockerl.design.components.NockerlTodoItem
import com.dizyx.nockerl.design.components.NockerlTodoState.DONE
import com.dizyx.nockerl.design.components.NockerlTodoState.PENDING
import com.dizyx.nockerl.design.components.NockerlTodoState.RUNNING
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Room, scrolling, following, narrow widths, all four device screens, and right-to-left layout for the plan on the
 * line of the message box.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class MessageBoxPlanRoomTest {
    private val box = BoxOverChat().apply { running = null }

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `20 steps with 14th running caps at 5,5 rows, opens at 13th, follows until swipe, and resumes`() {
        box.plan = NockerlPlan(twenty(13), expanded = true)
        showBox {
            // 5.5 rows of 48 + 10 top padding = 274.
            assertEquals(274f, lift(PlanTag), 1f)
            val listTop = messageRow() - lift(PlanTag)
            assertEquals("13th step right below top padding", listTop + 10f, stepTop(13), 1.5f)
            assertEquals("14th step right below 13th", listTop + 58f, stepTop(14), 1.5f)

            // Advancing to step 15 follows so step 14 is at top and step 15 right below it.
            box.plan = NockerlPlan(twenty(14), expanded = true)
            waitForIdle()
            assertEquals(listTop + 10f, stepTop(14), 1.5f)
            assertEquals(listTop + 58f, stepTop(15), 1.5f)

            // Finger drags the list up -> stops following when step 16 begins.
            val beforeScroll = scrollValue()
            val midY = messageRow() - 120f
            onRoot().performTouchInput { swipe(Offset(200f, midY), Offset(200f, midY + 180f)) }
            waitForIdle()
            val afterDrag = scrollValue()
            assertTrue("swiped up: $beforeScroll -> $afterDrag", afterDrag < beforeScroll - 80f)
            box.plan = NockerlPlan(twenty(15), expanded = true)
            waitForIdle()
            assertEquals("stays where user scrolled", afterDrag, scrollValue(), 2f)

            // Closing and reopening starts following again at step 16 (step 15 above it).
            box.plan = NockerlPlan(twenty(15), expanded = false)
            waitForIdle()
            box.plan = NockerlPlan(twenty(15), expanded = true)
            waitForIdle()
            assertEquals(listTop + 10f, stepTop(15), 1.5f)
            assertEquals(listTop + 58f, stepTop(16), 1.5f)
        }
    }

    @Test
    @Config(qualifiers = "w891dp-h411dp-mdpi")
    fun `list never takes more than half of the window, leaves room above keyboard, and begins at the top`() {
        box.plan = NockerlPlan(twenty(0), expanded = true)
        showInChat(content = { box.Chat(419) }) {
            val rowH = field().fetchSemanticsNode().place.bottom + 6 - messageRow()
            assertEquals("half of 411", 411f / 2, lift(PlanTag) + rowH, 2f)
            // First step begins right at the top (not centered in the box!).
            val listTop = messageRow() - lift(PlanTag)
            assertEquals("starts at top", listTop + 10f, stepTop(1), 1.5f)
            keyboard(111)
            assertEquals("half of 300 free", 150f, lift(PlanTag) + rowH, 2f)
            assertEquals("still starts at top with keyboard", messageRow() - lift(PlanTag) + 10f, stepTop(1), 1.5f)
            keyboard(300)
            assertEquals("at least one 48dp row + 10", 58f, lift(PlanTag), 1f)
            keyboard(0)
            assertEquals(411f / 2, lift(PlanTag) + rowH, 2f)
        }
    }

    @Test
    fun `a shorter plan takes the place of a long one and the list keeps following`() {
        fun planOf(
            name: String,
            count: Int,
            runningAt: Int,
        ) = List(count) { i ->
            val state =
                if (i < runningAt) {
                    DONE
                } else if (i == runningAt) {
                    RUNNING
                } else {
                    PENDING
                }
            NockerlTodoItem("$name ${i + 1}", state, id = "$name$i")
        }
        box.plan = NockerlPlan(planOf("a", 20, 18), expanded = true)
        showBox {
            // 10 + 20*48 - 274 = 696.
            assertEquals(696f, scrollValue(), 2f)
            // Removing the trailing step shortens the list without changing activeIndex; clamping is not user scroll.
            box.plan = NockerlPlan(planOf("a", 20, 18).dropLast(1), expanded = true)
            waitForIdle()
            assertEquals(648f, scrollValue(), 2f)
            // Same plan with first 10 steps gone: pulls up by itself, not user's hand.
            box.plan = NockerlPlan(planOf("a", 20, 18).drop(10), expanded = true)
            waitForIdle()
            // 10 + 10*48 - 274 = 216.
            assertEquals(216f, scrollValue(), 2f)
            // A brand new plan with 14 steps, first one running -> follows to 0.
            box.plan = NockerlPlan(planOf("b", 14, 0), expanded = true)
            waitForIdle()
            assertEquals(0f, scrollValue(), 2f)
            // Its 10th step runs -> follows to 8 * 48 = 384.
            box.plan = NockerlPlan(planOf("b", 14, 9), expanded = true)
            waitForIdle()
            assertEquals(384f, scrollValue(), 2f)
        }
    }

    @OptIn(ExperimentalComposeUiApi::class)
    @Test
    fun `mouse wheel and keyboard scroll stop following, and dragging mid-glide lets go immediately`() {
        // Mouse wheel stops following.
        box.plan = NockerlPlan(twenty(13), expanded = true)
        showBox {
            val mid = Offset(200f, messageRow() - 120f)
            onRoot().performMouseInput {
                moveTo(mid)
                scroll(-3f)
            }
            waitForIdle()
            val afterWheel = scrollValue()
            box.plan = NockerlPlan(twenty(16), expanded = true)
            waitForIdle()
            assertEquals("stays after wheel", afterWheel, scrollValue(), 2f)
        }

        // Key press inside the list stops following.
        box.plan = NockerlPlan(twenty(13), expanded = true)
        showBox {
            val beforeKey = scrollValue()
            onNodeWithContentDescription("Plan").requestFocus().performKeyInput { pressKey(Key.PageUp) }
            waitForIdle()
            val afterKey = scrollValue()
            box.plan = NockerlPlan(twenty(16), expanded = true)
            waitForIdle()
            assertEquals("stays after key ($beforeKey -> $afterKey)", afterKey, scrollValue(), 2f)
        }

        // Dragging while gliding to a further step cancels the glide and stays where the user dragged.
        box.plan = NockerlPlan(twenty(13), expanded = true)
        showBox {
            mainClock.autoAdvance = false
            val before = scrollValue()
            box.plan = NockerlPlan(twenty(18), expanded = true)
            repeat(5) { frame() }
            val onTheWay = scrollValue()
            assertTrue("gliding down: $before -> $onTheWay", onTheWay > before)
            val midY = messageRow() - 120f
            onRoot().performTouchInput { swipe(Offset(200f, midY), Offset(200f, midY + 180f)) }
            repeat(30) { frame() }
            val stayed = scrollValue()
            assertTrue("user dragged up and stayed: $stayed < $onTheWay", stayed < onTheWay)
            box.plan = NockerlPlan(twenty(19), expanded = true)
            repeat(30) { frame() }
            assertEquals("did not resume after mid-glide drag", stayed, scrollValue(), 2f)
        }
    }

    @Test
    fun `narrow rooms at 443, 380, 356, 324, and 240 keep priority order with zero overlap`() {
        box.running = BoxOverChat().running
        box.question = box.asks("q1").copy(expanded = false)
        box.plan = NockerlPlan(Five)
        box.stops = true
        var wide by mutableStateOf(419)
        showInChat(content = { box.Chat(wide) }) {
            fun pillsOf(vararg tags: SemanticsMatcher) =
                tags
                    .filter { matcher ->
                        onAllNodes(matcher).fetchSemanticsNodes().any { it.layoutInfo.isPlaced }
                    }.map { it to pill(it) }

            // 443dp phone (419dp box): all four fit with running as dot + "2" and plan keeps "3 of 5".
            val atFold = pillsOf(QuestionTag, PlanTag, RunningTag, StopTag)
            assertEquals(4, atFold.size)
            val planFullW = pill(PlanTag).width
            assertTrue("plan shows words at 443: $planFullW", planFullW > 65f)
            assertTrue("running is compact dot+2 at 443: ${pill(RunningTag).width}", pill(RunningTag).width < 55f)
            atFold.zipWithNext { (_, a), (_, b) -> assertTrue("fold gap: $atFold", b.left - a.right >= 7.5f) }

            // Narrower (360dp box): running disappears first, plan keeps "3 of 5".
            wide = 360
            waitForIdle()
            val atMid = pillsOf(QuestionTag, PlanTag, RunningTag, StopTag)
            assertEquals(3, atMid.size)
            assertEquals("plan keeps full words at 360", planFullW, pill(PlanTag).width, 1f)
            atMid.zipWithNext { (_, a), (_, b) -> assertTrue("mid gap: $atMid", b.left - a.right >= 7.5f) }

            // Tighter (342dp box): question truncates, plan still keeps "3 of 5".
            wide = 342
            waitForIdle()
            val qFullW = atFold[0].second.width
            val qNowW = pill(QuestionTag).width
            assertTrue("question truncated: $qNowW < $qFullW", qNowW < qFullW - 2f)
            assertEquals("plan keeps full words at 342", planFullW, pill(PlanTag).width, 1f)

            // Even tighter (324dp box): plan drops to sign-only while question keeps its words.
            wide = 324
            waitForIdle()
            assertTrue("plan is sign-only at 324: ${pill(PlanTag).width}", pill(PlanTag).width < 46f)
            assertTrue("question keeps words at 324: ${pill(QuestionTag).width}", pill(QuestionTag).width > 60f)
            val at324 = pillsOf(QuestionTag, PlanTag, StopTag)
            at324.zipWithNext { (_, a), (_, b) -> assertTrue("324 gap: $at324", b.left - a.right >= 7.5f) }

            // 240dp wide with all four tags: zero overlap, nothing outside the box.
            wide = 240
            waitForIdle()
            val at240 = pillsOf(QuestionTag, PlanTag, RunningTag, StopTag)
            assertEquals(3, at240.size)
            val boxLeft = (443f - 240f) / 2f
            at240.zipWithNext { (_, a), (_, b) -> assertTrue("240 gap: $at240", b.left - a.right >= 7.5f) }
            assertTrue(
                "inside 240: ${at240.first().second.left}..${at240.last().second.right} vs $boxLeft..${boxLeft + 240}",
                at240.first().second.left >= boxLeft && at240.last().second.right <= boxLeft + 240f,
            )
        }
    }

    @Test
    fun `open for what runs, with all four tags at 443, it comes to rest and keeps its tag`() {
        box.running = BoxOverChat().running
        box.question = box.asks("q1").copy(expanded = false)
        box.plan = NockerlPlan(Five)
        box.stops = true
        showBox {
            runningTag().performClick()
            // This waits until nobody asks for a next picture, and gives up after a minute.
            waitForIdle()
            assertTrue("open", isOpen(RunningTag))
            runningTag().performClick()
            waitForIdle()
            assertEquals("closed again", false, isOpen(RunningTag))
        }
    }

    @Test
    @Config(qualifiers = "w443dp-h970dp-mdpi")
    fun `closed Fold 443x970 and RTL mirror cleanly with zero overlap`() {
        checkScreen(419, rtl = false)
        checkScreen(419, rtl = true)
    }

    @Test
    @Config(qualifiers = "w852dp-h883dp-mdpi")
    fun `open Fold 852x883 lays out cleanly`() = checkScreen(826, rtl = false)

    @Test
    @Config(qualifiers = "w800dp-h1280dp-mdpi")
    fun `upright tablet 800x1280 lays out cleanly`() = checkScreen(776, rtl = false)

    @Test
    @Config(qualifiers = "w1280dp-h800dp-mdpi")
    fun `landscape tablet 1280x800 lays out cleanly`() = checkScreen(826, rtl = false)

    private fun checkScreen(
        wide: Int,
        rtl: Boolean,
    ) {
        box.running = BoxOverChat().running
        box.question = box.asks("q1").copy(expanded = false)
        box.plan = NockerlPlan(Five, expanded = true)
        box.stops = true
        val dir = if (rtl) LayoutDirection.Rtl else LayoutDirection.Ltr
        showInChat(content = {
            CompositionLocalProvider(LocalLayoutDirection provides dir) { box.Chat(wide) }
        }) {
            assertEquals(250f, lift(PlanTag), 1f)
            val tags = listOf(QuestionTag, PlanTag, StopTag).map { pill(it) }
            if (rtl) {
                // In RTL, question stands on the right, plan to its left, stop on the far left.
                assertTrue("RTL order: $tags", tags[0].left > tags[1].right && tags[1].left > tags[2].right)
            } else {
                assertTrue("LTR order: $tags", tags[0].right < tags[1].left && tags[1].right < tags[2].left)
            }
            assertEquals(emptyList<String>(), cutOff())
        }
    }

    private fun showBox(then: ComposeUiTest.() -> Unit) = showInChat(content = { box.Chat(419) }) { then() }

    private fun ComposeUiTest.stepTop(number: Int): Float =
        onNode(
            (
                hasContentDescription("Done: Check weather station sensor $number") or
                    hasContentDescription("In progress: Check weather station sensor $number") or
                    hasContentDescription("Pending: Check weather station sensor $number")
            ),
        ).fetchSemanticsNode().place.top

    private fun ComposeUiTest.scrollValue(): Float {
        val node = onNodeWithContentDescription("Plan").fetchSemanticsNode()
        return node.config[SemanticsProperties.VerticalScrollAxisRange].value()
    }

    private fun twenty(runningAt: Int) =
        List(20) { i ->
            val state =
                if (i < runningAt) {
                    DONE
                } else if (i == runningAt) {
                    RUNNING
                } else {
                    PENDING
                }
            NockerlTodoItem("Check weather station sensor ${i + 1}", state, id = "s${i + 1}")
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
