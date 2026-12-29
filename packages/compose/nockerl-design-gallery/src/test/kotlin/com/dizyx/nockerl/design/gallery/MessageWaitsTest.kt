package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageAction
import com.dizyx.nockerl.design.components.NockerlMessageFrom
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlMessageFrom.USER
import com.dizyx.nockerl.design.components.NockerlMessageStatus
import com.dizyx.nockerl.design.components.NockerlWaits
import com.dizyx.nockerl.design.components.NockerlWaits.NEXT_STEP
import com.dizyx.nockerl.design.components.NockerlWaits.NOW
import com.dizyx.nockerl.design.components.NockerlWaits.WHEN_DONE
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** A message that was sent while a reply is still being written: when it will be read, and how somebody changes that. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class MessageWaitsTest {
    private var waits by mutableStateOf<NockerlWaits?>(NEXT_STEP)
    private val chosen = mutableListOf<NockerlWaits>()

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `it says when it will be read, and the other two ways stand behind that`() {
        val expected =
            mapOf(
                NEXT_STEP to listOf("Reads it at the next step", NOW_DOES, DONE_DOES),
                WHEN_DONE to listOf("Reads it when done", NOW_DOES, NEXT_DOES),
                NOW to listOf("Reads it now"),
            )
        turnScreenReaderOn()
        for ((way, said) in expected) {
            waits = way
            showInChat(content = { Waiting() }) {
                assertEquals("$way", listOf("You", "Leave the login alone") + said, readingOrder())
            }
        }
    }

    @Test
    fun `a tap chooses, and the second tap of a quick one does not count`() =
        showInChat(content = { Waiting() }) {
            mainClock.autoAdvance = false
            val place = button(DONE_DOES).fetchSemanticsNode().place.center
            for (does in listOf(DONE_DOES, NEXT_DOES)) {
                button(does).performTouchInput { click() }
                repeat(4) { frame() }
            }
            assertEquals("once", listOf(WHEN_DONE), chosen)
            val other = button(NEXT_DOES).fetchSemanticsNode().place
            assertTrue("another button stands there now: $place, $other", other.contains(place))
            repeat(30) { frame() }
            button(NEXT_DOES).performTouchInput { click() }
            assertEquals("a little later it counts", listOf(WHEN_DONE, NEXT_STEP), chosen)
        }

    @Test
    fun `an app that does not answer can be asked again, and it can take a choice back`() {
        showInChat(content = {
            NockerlMessage(USER, waits = NEXT_STEP, onWaitsChange = { chosen += it }) { Text("a") }
        }) {
            for (i in 1..2) {
                button(NOW_DOES).performClick()
                waitForIdle()
                mainClock.advanceTimeBy(500)
                assertEquals("$i", i, chosen.size)
            }
        }
        waits = NOW
        showInChat(content = { Waiting() }) {
            assertEquals("nothing to choose", 0, buttons())
            waits = NEXT_STEP
            waitForIdle()
            assertEquals("the app could not do it", 2, buttons())
            button(DONE_DOES).performClick()
            assertEquals(WHEN_DONE, chosen.last())
        }
    }

    @Test
    fun `it stands in the place of the status, and only for the user`() {
        showInChat(content = { Waiting(status = NockerlMessageStatus.SENT) }) {
            assertEquals(0, onAllNodes(hasText("Sent")).fetchSemanticsNodes().size)
            waits = null
            waitForIdle()
            assertEquals("it was read", 1, onAllNodes(hasText("Sent")).fetchSemanticsNodes().size)
            assertEquals(0, buttons())
        }
        waits = NEXT_STEP
        showInChat(content = { Waiting(from = AGENT, status = NockerlMessageStatus.WORKING) }) {
            assertEquals(1, onAllNodes(hasText("Working")).fetchSemanticsNodes().size)
            assertEquals(0, buttons())
        }
    }

    @Test
    fun `without somebody who listens, one only sees what will happen`() =
        showInChat(content = { NockerlMessage(USER, waits = WHEN_DONE) { Text("a") } }) {
            onNodeWithContentDescription("Reads it when done").assertExists()
            assertEquals(0, buttons())
        }

    @Test
    fun `what the app has to say stands behind it`() {
        turnScreenReaderOn()
        val back = NockerlMessageAction("Take it back") {}
        showInChat(content = {
            NockerlMessage(
                USER,
                waits = NEXT_STEP,
                onWaitsChange = {},
                meta = listOf("3:20 PM"),
                actions = listOf(back),
            ) {
                Text("a")
            }
        }) {
            val line = listOf("Reads it at the next step, 3:20 PM", NOW_DOES, DONE_DOES, "Take it back")
            assertEquals(line, readingOrder().drop(2))
        }
    }

    @Test
    fun `whoever chooses with the keyboard is at the first button then, and at the message after the last one`() {
        lateinit var input: InputModeManager
        showInChat(content = {
            input = LocalInputModeManager.current
            Waiting()
        }) {
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            button(DONE_DOES).requestFocus()
            button(DONE_DOES).performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            button(NOW_DOES).assertIsFocused()
            mainClock.advanceTimeBy(500)
            button(NOW_DOES).performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertEquals(listOf(WHEN_DONE, NOW), chosen)
            val focused = onAllNodes(SemanticsMatcher.expectValue(SemanticsProperties.Focused, true))
            val place = focused.fetchSemanticsNodes().single().place
            val words = onNode(hasText("Leave the login alone")).fetchSemanticsNode().place
            assertTrue("the bubble around the words: $place, $words", place.contains(words.center))
        }
    }

    @Test
    fun `a tap takes the focus away from nobody who is writing`() =
        showInChat(content = {
            TextField("Then", {})
            Waiting()
        }) {
            onNode(hasSetTextAction()).performClick()
            for (way in listOf(DONE_DOES, NOW_DOES)) {
                button(way).performTouchInput { click() }
                mainClock.advanceTimeBy(500)
                waitForIdle()
                onNode(hasSetTextAction()).assertIsFocused()
            }
            assertEquals(listOf(WHEN_DONE, NOW), chosen)
        }

    @Test
    fun `a change is read out once, and not what was like that from the beginning`() =
        showInChat(content = { Waiting() }) {
            fun announced(said: String) =
                onNodeWithContentDescription(said).fetchSemanticsNode().config.getOrNull(SemanticsProperties.LiveRegion)
            assertEquals(null, announced("Reads it at the next step"))
            waits = WHEN_DONE
            waitForIdle()
            assertEquals(LiveRegionMode.Polite, announced("Reads it when done"))
        }

    @Test
    fun `the dot moves only for the moment until it is read, and the bubble is paler as long as it waits`() =
        showInChat(content = { Waiting() }) {
            mainClock.autoAdvance = false

            fun dots(way: NockerlWaits): Set<List<Int>> {
                waits = way
                repeat(60) { frame() }
                val word = onNodeWithContentDescription("Reads it", substring = true).fetchSemanticsNode().place
                val dot = Rect(word.left - 14, word.top, word.left - 5, word.bottom)
                return List(4) { repeat(12) { frame() }.run { screenshot().colors(dot) } }.toSet()
            }
            assertEquals("next step", 1, dots(NEXT_STEP).size)
            assertEquals("when done", 1, dots(WHEN_DONE).size)
            assertTrue("now", dots(NOW).size > 1)
            val words = onNode(hasText("Leave the login alone")).fetchSemanticsNode().place
            val pale = screenshot().colorIn(words)
            waits = null
            repeat(30) { frame() }
            assertNotEquals("the bubble", pale, screenshot().colorIn(words))
        }

    private fun Bitmap.colorIn(place: Rect): Int = getPixel(place.left.toInt() - 5, place.center.y.toInt())

    @Test
    @Config(qualifiers = "w411dp-h891dp-xhdpi")
    fun `with large letters and little room the line breaks, and nothing is cut off`() {
        for ((letters, wide) in listOf(1f to 387, 1f to 240, 2f to 387, 2f to 280)) {
            showInChat(density = 2f, fontScale = letters, content = {
                Column(Modifier.width(wide.dp)) { Waiting() }
            }) { assertEquals("$letters in $wide", emptyList<String>(), cutOff()) }
        }
    }

    @Composable
    private fun Waiting(
        from: NockerlMessageFrom = USER,
        status: NockerlMessageStatus? = null,
    ) = NockerlMessage(
        from = from,
        status = status,
        waits = waits,
        onWaitsChange = {
            chosen += it
            waits = it
        },
    ) { Text("Leave the login alone") }

    /** One picture further. What the app has changed before is in it. */
    private fun ComposeUiTest.frame() {
        waitForIdle()
        mainClock.advanceTimeByFrame()
        waitForIdle()
    }

    private fun ComposeUiTest.button(does: String) = onNode(hasText(does) and hasClickAction())

    private fun ComposeUiTest.buttons() = onAllNodes(hasClickAction()).fetchSemanticsNodes().size

    private companion object {
        const val NOW_DOES = "Now: stops the reply and reads it"
        const val NEXT_DOES = "Next step: reads it and goes on"
        const val DONE_DOES = "When done: finishes the reply first"
    }
}
