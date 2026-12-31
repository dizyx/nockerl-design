package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.MouseInjectionScope
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlPeak
import com.dizyx.nockerl.design.components.NockerlPeakChart
import com.dizyx.nockerl.design.components.NockerlPeakTone
import com.dizyx.nockerl.design.tokens.NockerlColors
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowInstrumentation

/** Many values in one graph: a finger, a mouse and the keyboard go from one to the next. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class GraphsUseTest {
    @Before
    fun host() = declareHostActivity()

    private val scroll = ScrollState(0)
    private val opened = mutableListOf<String>()

    /** Eleven days, and the fifth one is the highest. */
    private val days =
        List(11) { NockerlPeak("$it", "Day ${it + 1}", if (it == 4) 100 else it + 1, tone = NockerlPeakTone.RUNS) }

    /** On a page that scrolls, from 100 on. The line is 200 long. */
    private fun shown(
        opens: Boolean = false,
        then: ComposeUiTest.(NockerlColors) -> Unit,
    ) = showInChat(content = {
        Column(Modifier.height(400.dp).verticalScroll(scroll)) {
            Spacer(Modifier.height(100.dp))
            NockerlPeakChart(
                peaks = days,
                modifier = Modifier.width(200.dp).testTag("chart"),
                onOpen = if (opens) ({ opened += it }) else null,
            )
            Spacer(Modifier.height(600.dp))
        }
    }, then = then)

    private fun ComposeUiTest.chart() = onNode(hasTestTag("chart"))

    /** Which one stands above the line, or nothing. */
    private fun ComposeUiTest.said(): String? {
        waitForIdle()
        return chart().fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription)
    }

    /** How high the line rises somewhere, in its color. The ring of the keyboard has it, too, right outside of the chart. */
    private fun ComposeUiTest.rises(colors: NockerlColors): Int {
        val seen = screenshot()
        val top = 100 - scroll.value
        val low = top + 142
        val rows =
            (maxOf(0, top) until low - 1).filter {
                colors.accentPrimary.toArgb() in
                    seen.colors(Rect(0f, it.toFloat(), 200f, it + 1f))
            }
        return low - (rows.minOrNull() ?: low)
    }

    @Test
    fun `nothing in it has a color, only the line, and that rises around the one below a finger`() =
        shown { colors ->
            assertEquals(0, rises(colors))
            chart().performTouchInput {
                down(Offset(150f, 80f))
                moveBy(Offset(-30f, 2f))
                moveTo(Offset(76f, 80f))
            }
            assertEquals("Day 5: 100", said())
            assertEquals("as high as its mountain", 108f, rises(colors).toFloat(), 4f)
            chart().performTouchInput { moveTo(Offset(199f, 80f)) }
            assertEquals("Day 11: 11", said())
            chart().performTouchInput { moveTo(Offset(-80f, 80f)) }
            assertEquals("also when it goes beyond the line", "Day 1: 1", said())
        }

    @Test
    fun `a finger that stays for a moment is enough, and what it says stands there a while longer than the finger`() =
        shown {
            mainClock.autoAdvance = false
            chart().performTouchInput { down(Offset(199f, 80f)) }
            assertEquals("nobody knows yet what it wants", null, said())
            mainClock.advanceTimeBy(150)
            assertEquals("Day 11: 11", said())
            chart().performTouchInput { up() }
            mainClock.advanceTimeBy(3_800)
            assertEquals("Day 11: 11", said())
            mainClock.advanceTimeBy(300)
            assertEquals(null, said())
        }

    @Test
    fun `up and down scrolls the page, and nothing rises for that`() =
        shown { colors ->
            chart().performTouchInput {
                down(Offset(100f, 120f))
                repeat(6) { moveBy(Offset(1f, -15f)) }
            }
            assertTrue("${scroll.value}", scroll.value > 30)
            assertEquals(null to 0, said() to rises(colors))
            chart().performTouchInput { up() }
        }

    @Test
    fun `what a finger has left there goes with the page`() =
        shown {
            chart().performTouchInput { click(Offset(199f, 80f)) }
            assertEquals("Day 11: 11", said())
            runOnIdle { scroll.dispatchRawDelta(20f) }
            assertEquals(null, said())
        }

    @Test
    fun `a mouse only has to be over it, and a tap opens one`() =
        shown(opens = true) {
            fun mouse(what: MouseInjectionScope.() -> Unit) = chart().performMouseInput(what).also { waitForIdle() }
            mouse { moveTo(Offset(199f, 80f)) }
            assertEquals("Day 11: 11", said())
            mouse { moveTo(Offset(199f, -20f)) }
            assertEquals(null, said())
            chart().performTouchInput { click(Offset(1f, 80f)) }
            mouse { click(Offset(199f, 80f)) }
            assertEquals(listOf("0", "10"), opened)
        }

    @Test
    fun `a finger that slides opens nothing`() =
        shown(opens = true) {
            chart().performTouchInput {
                down(Offset(20f, 80f))
                moveBy(Offset(60f, 0f))
                up()
            }
            assertEquals(emptyList<String>(), opened)
        }

    @Test
    fun `a screen reader has a button for each of them, one beside the other`() =
        shown(opens = true) {
            val all = onAllNodes(hasClickAction()).fetchSemanticsNodes()
            assertEquals(
                days.map {
                    "${it.label}: ${it.value}"
                },
                all.map { it.config[SemanticsProperties.ContentDescription].single() },
            )
            assertEquals(0f to 200f, all.first().place.left to all.last().place.right)
            for ((one, next) in all.zipWithNext()) assertEquals(one.place.right, next.place.left, 1f)
        }

    @Test
    fun `the keyboard begins at the last one, goes from one to the next, and opens it with Enter`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        for (opens in listOf(false, true)) {
            shown(opens) { colors ->
                fun press(key: Key) = chart().performKeyInput { pressKey(key) }
                chart().requestFocus()
                assertEquals("Day 11: 11", said())
                press(Key.DirectionRight)
                press(Key.DirectionLeft)
                assertEquals("Day 10: 10", said())
                press(Key.MoveHome)
                assertEquals("Day 1: 1", said())
                press(Key.MoveEnd)
                repeat(6) { press(Key.DirectionLeft) }
                assertEquals("Day 5: 100", said())
                assertEquals(108f, rises(colors).toFloat(), 4f)
                press(Key.Enter)
                assertEquals(if (opens) listOf("4") else emptyList(), opened)
            }
        }
    }

    @Test
    fun `a small one without a button is only a picture`() =
        showInChat(content = {
            NockerlPeakChart(days, Modifier.width(200.dp).testTag("chart"), height = 26.dp)
        }) {
            chart().performTouchInput { click(Offset(199f, 10f)) }
            assertEquals(null, said())
            assertEquals(26, chart().fetchSemanticsNode().size.height)
        }
}
