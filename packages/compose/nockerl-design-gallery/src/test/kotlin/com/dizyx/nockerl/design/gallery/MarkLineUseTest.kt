package com.dizyx.nockerl.design.gallery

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
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import com.dizyx.nockerl.design.components.NockerlMark
import com.dizyx.nockerl.design.components.NockerlMarkLine
import com.dizyx.nockerl.design.tokens.NockerlColors
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowInstrumentation

/** The line with a mark at each time when something was wrong: what it says, and what stands above a mark. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class MarkLineUseTest {
    @Before
    fun host() = declareHostActivity()

    private val opened = mutableListOf<String>()

    /** The app may send them in any order. */
    private val marks =
        listOf(
            NockerlMark("c", at = 0.8f, label = "7:02 PM, shop"),
            NockerlMark("a", at = 0.2f, label = "5:17 AM, website"),
            NockerlMark("b", at = 0.5f, label = "12:00 PM, mail"),
        )

    /** The line is 200 long. */
    private fun shown(
        marks: List<NockerlMark> = this.marks,
        name: String? = null,
        high: Int? = null,
        opens: Boolean = false,
        then: ComposeUiTest.(NockerlColors) -> Unit,
    ) = showInChat(content = {
        InCard(high, wide = 200) {
            NockerlMarkLine(
                marks = marks,
                from = "12 AM",
                to = "Now",
                modifier = Modifier.testTag("marks"),
                onOpen = if (opens) ({ opened += it }) else null,
                contentDescription = name,
            )
        }
    }, then = then)

    private fun ComposeUiTest.line() = onNodeWithTag("marks")

    /** What stands above a mark, or nothing. */
    private fun ComposeUiTest.said(): String? {
        waitForIdle()
        return line().fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription)
    }

    @Test
    fun `it is one picture that says every mark, from the first to the last one`() {
        fun said(
            marks: List<NockerlMark>,
            name: String? = null,
        ): String {
            lateinit var all: String
            shown(marks, name) {
                all =
                    line().fetchSemanticsNode().config[SemanticsProperties.ContentDescription].single()
            }
            return all
        }
        assertEquals("Errors. 5:17 AM, website; 12:00 PM, mail; 7:02 PM, shop", said(marks, "Errors"))
        assertEquals("12 AM to Now. None", said(emptyList()))
        val many = List(40) { NockerlMark("$it", it / 40f, "Mark ${it + 1}") }
        assertEquals("12 AM to Now. 40 in all, the last one Mark 40", said(many))
    }

    @Test
    fun `what was wrong stands above the mark that somebody points at, and nobody points at one that is far away`() =
        shown {
            fun mouse(x: Float): String? = line().performMouseInput { moveTo(Offset(x, 40f)) }.let { said() }
            val seen = listOf(42f, 70f, 95f, 199f, 162f).map { mouse(it) }
            assertEquals(listOf("5:17 AM, website", null, "12:00 PM, mail", null, "7:02 PM, shop"), seen)
            line().performMouseInput { exit(Offset(162f, -5f)) }
            assertEquals("the mouse goes, and so do the words", null, said())
            line().performTouchInput { click(Offset(160f, 40f)) }
            assertEquals("after a finger they stay for a while", "7:02 PM, shop", said())
        }

    @Test
    fun `with onOpen every mark is a button, and a tap beside all of them opens nothing`() =
        shown(name = "Errors", opens = true) {
            val buttons = onAllNodes(hasClickAction()).fetchSemanticsNodes()
            val names = buttons.map { it.config[SemanticsProperties.ContentDescription].single() }
            assertEquals(listOf("5:17 AM, website", "12:00 PM, mail", "7:02 PM, shop"), names)
            assertEquals(
                "no further than somebody would mean it",
                listOf(16f to 64f, 76f to 124f, 136f to 184f),
                buttons.map {
                    it.place.left to
                        it.place.right
                },
            )
            line().performTouchInput {
                click(Offset(100f, 40f))
                click(Offset(70f, 40f))
            }
            waitForIdle()
            assertEquals(listOf("b"), opened)
        }

    @Test
    fun `the arrows go from one mark to the next, and Enter opens it`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        shown(opens = true) {
            fun press(key: Key): String? = line().performKeyInput { pressKey(key) }.let { said() }
            line().requestFocus()
            assertEquals("it begins at the last one", "7:02 PM, shop", said())
            val seen =
                listOf(
                    Key.DirectionLeft,
                    Key.DirectionLeft,
                    Key.DirectionLeft,
                    Key.MoveEnd,
                    Key.MoveHome,
                ).map { press(it) }
            assertEquals(
                listOf("12:00 PM, mail", "5:17 AM, website", "5:17 AM, website", "7:02 PM, shop", "5:17 AM, website"),
                seen,
            )
            press(Key.Enter)
            assertEquals(listOf("a"), opened)
        }
    }

    /** From where to where something in this color stands. */
    private fun ComposeUiTest.rows(ink: Int): IntRange {
        val seen = screenshot()
        val its = (0 until 300).filter { y -> ink in seen.colors(Rect(0f, y.toFloat(), 200f, y + 1f)) }
        return its.first()..its.last()
    }

    @Test
    fun `it stands at the lower edge of its card, and with little room it has no words`() {
        for ((high, tip, low) in listOf(
            Triple(null, 20, 56),
            Triple(200, 140, 176),
            Triple(40, 32, 38),
            Triple(45, 9, 21),
        )) {
            shown(high = high) { colors ->
                val size = line().fetchSemanticsNode().size
                assertEquals(high ?: 80, size.height)
                val red = rows(colors.statusError.toArgb())
                assertEquals("so high begin the marks in $high", tip.toFloat(), red.first.toFloat(), 3f)
                assertEquals("and there is the line", low.toFloat(), red.last.toFloat(), 3f)
            }
        }
    }
}
