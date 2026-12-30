package com.dizyx.nockerl.design.gallery

import androidx.activity.OnBackPressedDispatcher
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import com.dizyx.nockerl.design.components.NockerlNotice
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/** A notice with more to say than what stands on its tag. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class MessageBoxNoticeTest {
    private val box = BoxOverChat()

    /** With everything that somebody does to it. */
    private val unsure =
        NockerlNotice(
            line = LINE,
            isError = true,
            onDismiss = { box.said += "dismissed" },
            fullText = ALL,
            onExpandedChange = { box.said += if (it) "opens" else "closes" },
        )

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a tap on its tag opens it, and an arrow takes the place of the cross then`() {
        box.stops = true
        showBox {
            box.notice = unsure
            waitForIdle()
            assertEquals("not by itself", listOf(false, 0, 1), listOf(isOpen(Tag), count(Text), count(Cross)))
            onNode(Tag).performTouchInput { click(Offset(40f, height / 2f)) }
            waitForIdle()
            assertEquals(listOf(true, 1, 0), listOf(isOpen(Tag), count(Text), count(Cross)))
            // Where the cross was before. Nobody dismisses it by mistake.
            val seen = pill(Tag)
            onRoot().performTouchInput { click(Offset(seen.right - 14, seen.center.y)) }
            waitForIdle()
            assertEquals(listOf(false, 0, 1), listOf(isOpen(Tag), count(Text), count(Cross)))
            assertEquals(listOf("opens", "closes"), box.said)
            onNode(Cross).performClick()
            assertEquals("dismissed", box.said.last())
        }
    }

    @Test
    fun `whoever writes goes on writing, and Back closes it`() {
        box.text = "Then update"
        box.notice = unsure
        lateinit var back: OnBackPressedDispatcher
        showInChat(content = {
            back = LocalOnBackPressedDispatcherOwner.current!!.onBackPressedDispatcher
            box.Chat()
        }) {
            field().performClick()
            onNode(Tag).performTouchInput { click(Offset(40f, height / 2f)) }
            waitForIdle()
            field().assertIsFocused()
            runOnIdle { back.onBackPressed() }
            waitForIdle()
            assertEquals(false, isOpen(Tag))
            assertEquals(listOf("opens", "closes"), box.said)
            field().assertIsFocused()
            assertEquals("Then update", box.text)
        }
    }

    @Test
    fun `when it is gone the box closes with its words in it, and the next one stays closed`() =
        showBox {
            for (then in listOf(null, NockerlNotice(LINE, onExpandedChange = unsure.onExpandedChange))) {
                box.said.clear()
                box.notice = unsure
                waitForIdle()
                assertEquals("this one is another one", false, isOpen(Tag))
                onNode(Tag).performTouchInput { click(Offset(40f, height / 2f)) }
                waitForIdle()
                mainClock.autoAdvance = false
                box.notice = then
                val seen =
                    List(60) {
                        frame()
                        val text = onAllNodes(Text, useUnmergedTree = true).fetchSemanticsNodes().singleOrNull()
                        text?.place?.top
                    }
                val there = seen.takeWhile { it != null }.map { it!! }
                assertTrue("not at once: $seen", there.size > 5)
                assertTrue(
                    "down behind the message: $seen",
                    there.zipWithNext().all { (one, next) ->
                        next >= one - 0.5f
                    },
                )
                assertTrue("and then it is gone: $seen", seen.drop(there.size).all { it == null })
                mainClock.autoAdvance = true
                waitForIdle()
                assertEquals(listOf("opens", "closes"), box.said)
            }
        }

    @Test
    fun `it takes the box from the list, and a question takes it from the notice`() =
        showBox {
            runningTag().performClick()
            waitForIdle()
            box.notice = unsure
            waitForIdle()
            assertEquals(listOf(false, 0), listOf(isOpen(Tag), jobs().size))
            onNode(Tag).performTouchInput { click(Offset(40f, height / 2f)) }
            waitForIdle()
            box.said.clear()
            box.question = box.asks("one")
            waitForIdle()
            assertEquals(listOf(true, false, 0), listOf(isOpen(QuestionTag), isOpen(Tag), count(Text)))
            assertEquals("the notice, and then the question", listOf("closes", "opens"), box.said)
            // A tap changes over, and nobody has answered the question.
            onNode(Tag).performTouchInput { click(Offset(40f, height / 2f)) }
            waitForIdle()
            assertEquals(listOf(false, true, 1), listOf(isOpen(QuestionTag), isOpen(Tag), count(Text)))
            box.notice = null
            waitForIdle()
            assertEquals("what was put away stays there", false, isOpen(QuestionTag))
        }

    @Test
    fun `an app can keep track of it, and with nothing more to say there is nothing to open`() {
        val heard = mutableListOf<Boolean>()
        showBox {
            box.notice = unsure.copy(expanded = true, onExpandedChange = { heard += it })
            waitForIdle()
            assertEquals(true, isOpen(Tag))
            onNode(Tag).performTouchInput { click(Offset(40f, height / 2f)) }
            waitForIdle()
            assertEquals("until the app has done it", listOf(true, listOf(false)), listOf(isOpen(Tag), heard))
            box.notice = box.notice!!.copy(expanded = false)
            waitForIdle()
            assertEquals(false, isOpen(Tag))
            for (nothing in listOf(null, "", " \n ")) {
                box.notice = unsure.copy(fullText = nothing, expanded = true)
                waitForIdle()
                assertEquals("'$nothing'", listOf(0, 1), listOf(count(OpensSomething), count(Cross)))
            }
        }
    }

    @Test
    fun `a long one scrolls, never takes more than half of the window, and ends in the middle of a line`() {
        for (all in listOf(ALL, List(12) { ALL }.joinToString(" "))) {
            box.notice = unsure.copy(fullText = all)
            showBox {
                onNode(Tag).performTouchInput { click(Offset(40f, height / 2f)) }
                waitForIdle()
                val scrolls = SemanticsMatcher.keyIsDefined(SemanticsProperties.VerticalScrollAxisRange)
                val seen = onNode(scrolls and !hasText("", substring = true)).fetchSemanticsNode()
                val text = onNode(hasText(all)).fetchSemanticsNode()
                val middles =
                    text.lines.run { (0..<lineCount).map { text.place.top + (getLineTop(it) + getLineBottom(it)) / 2 } }
                val isCut = middles.any { abs(it - seen.place.bottom) <= 1 }
                assertEquals("$seen and $middles", all != ALL, isCut)
                assertTrue("${seen.place}", seen.place.bottom - seen.place.top <= 252)
                assertEquals("all the way down to the message", messageRow(), seen.place.bottom, 1f)
                val range = seen.config[SemanticsProperties.VerticalScrollAxisRange]
                assertEquals("there is more", all != ALL, range.maxValue() > 0)
            }
        }
    }

    @Test
    fun `with little room, a finger can hit both the words and the cross`() {
        box.stops = true
        box.stopping = true
        box.running = null
        box.notice = unsure
        for (wide in listOf(387, 260)) {
            box.said.clear()
            showInChat(content = { box.Chat(wide) }) {
                val tag = onNode(Tag).fetchSemanticsNode().place
                for (x in listOf(tag.right - 12, tag.left + 12)) {
                    onRoot().performTouchInput { click(Offset(x, tag.center.y)) }
                    waitForIdle()
                }
                assertEquals("$wide", listOf("dismissed", "opens"), box.said)
            }
        }
    }

    @Test
    fun `a screen reader hears that it opens, and reads all of it before the field`() {
        turnScreenReaderOn()
        box.notice = unsure
        showBox {
            assertEquals(listOf(LINE, "Dismiss: $LINE"), readingOrder().take(2))
            onNode(Tag).performTouchInput { click(Offset(40f, height / 2f)) }
            waitForIdle()
            assertEquals(listOf(LINE, ALL), readingOrder().take(2))
            mainClock.autoAdvance = false
            box.notice = null
            repeat(3) { frame() }
            val seen = onAllNodes(Text, useUnmergedTree = true).fetchSemanticsNodes()
            assertEquals("one still sees it go", 1, seen.size)
            assertEquals("and it is not read any more", 0, readingOrder().count { it == ALL })
        }
    }

    @Test
    @Config(qualifiers = "w411dp-h891dp-xxxhdpi")
    fun `the words can be read, and so can the sign on its coin`() {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            for (isError in listOf(true, false)) {
                box.notice = unsure.copy(isError = isError, icon = TerminalIcon, expanded = true)
                showInChat(mode, density = 4f, content = { box.Chat() }) {
                    val text = onNode(Text).fetchSemanticsNode().letters
                    val picture = screenshot()
                    val words = picture.contrastIn(text)
                    assertTrue("$mode, words: $words", words >= 4.5f)
                    // The coin is 24 large, 9 before the text and 2 above it.
                    val middle = Offset(text.left - (9 + 12) * 4, text.top + 10 * 4)
                    val sign = picture.contrastIn(Rect(middle, 8 * 4f))
                    assertTrue("$mode, $isError, sign: $sign", sign >= 3f)
                }
            }
        }
    }

    private fun showBox(then: ComposeUiTest.() -> Unit) = showInChat(content = { box.Chat() }) { then() }

    private fun ComposeUiTest.count(what: SemanticsMatcher): Int =
        onAllNodes(what).fetchSemanticsNodes().count { it.layoutInfo.isPlaced }

    private companion object {
        const val LINE = "May not have sent"
        const val ALL =
            "The gateway did not answer. Look in the chat whether the message is there, before you send it again."
        val OpensSomething = SemanticsMatcher.keyIsDefined(SemanticsProperties.StateDescription)
        val Tag = OpensSomething and hasContentDescription(LINE)
        val Cross = hasContentDescription("Dismiss: $LINE")

        /** All of it. Together with everything that a screen reader does not know, it is found while it goes, too. */
        val Text = hasText(ALL)
    }
}
