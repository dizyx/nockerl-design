package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusDirection
import androidx.compose.ui.focus.FocusManager
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsNodeInteractionCollection
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isFocused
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
import org.junit.Assert.assertFalse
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
    private var reason by mutableStateOf<String?>(null)
    private var because by mutableStateOf<String?>(null)
    private var until by mutableStateOf<String?>(null)
    private var takeBack by mutableStateOf<(() -> Unit)?>(null)
    private val chosen = mutableListOf<NockerlWaits>()

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `it says when it will be read, and the other two ways stand behind that`() {
        val expected =
            mapOf(
                NEXT_STEP to listOf("Reads it at the next step", NOW_DOES, DONE_DOES),
                WHEN_DONE to listOf("Reads it when done", NOW_DOES, NEXT_DOES),
                NOW to listOf("Stops the reply and reads it"),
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

            fun tap(does: String) {
                button(does).performTouchInput { click() }
                repeat(4) { frame() }
            }
            tap(DONE_DOES)
            assertEquals("it has only just appeared", emptyList<NockerlWaits>(), chosen)
            mainClock.advanceTimeBy(HALF_A_SECOND)
            val place = button(DONE_DOES).fetchSemanticsNode().place.center
            tap(DONE_DOES)
            tap(NEXT_DOES)
            assertEquals("once", listOf(WHEN_DONE), chosen)
            val other = button(NEXT_DOES).fetchSemanticsNode().place
            assertTrue("another button stands there now: $place, $other", other.contains(place))
            mainClock.advanceTimeBy(HALF_A_SECOND)
            tap(NEXT_DOES)
            assertEquals("a little later it counts", listOf(WHEN_DONE, NEXT_STEP), chosen)
            mainClock.advanceTimeBy(HALF_A_SECOND)
            waits = WHEN_DONE
            frame()
            tap(NEXT_DOES)
            assertEquals("the app has just changed it", 2, chosen.size)
        }

    @Test
    fun `an app that does not answer can be asked again`() =
        showInChat(content = {
            NockerlMessage(USER, waits = NEXT_STEP, onWaitsChange = { chosen += it }) { Text("a") }
        }) {
            for (i in 1..2) {
                choose(NOW_DOES)
                assertEquals("$i", i, chosen.size)
            }
        }

    @Test
    fun `when Now is not possible, the buttons are there again, and the reason stands in the place of the word`() =
        showInChat(content = { Waiting() }) {
            choose(NOW_DOES)
            assertEquals("nothing to choose", 0, buttons())
            reason = "Next step, subagents still work"
            waits = NEXT_STEP
            waitForIdle()
            assertEquals("instead of the word", 1, onAllNodes(hasContentDescription("step", true)).count())
            assertEquals(LiveRegionMode.Polite, announced("Next step, subagents still work"))
            assertEquals(2, buttons())
            choose(DONE_DOES)
            assertEquals(listOf(NOW, WHEN_DONE), chosen)
        }

    @Test
    fun `it stands in the place of the status, and only for the user`() {
        showInChat(content = { Waiting(status = NockerlMessageStatus.SENT) }) {
            assertEquals(0, onAllNodes(hasText("Sent")).count())
            waits = null
            waitForIdle()
            assertEquals("it was read", 1, onAllNodes(hasText("Sent")).count())
            assertEquals(0, buttons())
        }
        waits = NEXT_STEP
        showInChat(content = { Waiting(from = AGENT, status = NockerlMessageStatus.WORKING) }) {
            assertEquals(1, onAllNodes(hasText("Working")).count())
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
        val edit = NockerlMessageAction("Edit") {}
        showInChat(content = {
            NockerlMessage(
                USER,
                waits = NEXT_STEP,
                onWaitsChange = {},
                meta = listOf("3:20 PM"),
                actions = listOf(edit),
            ) {
                Text("a")
            }
        }) {
            val line = listOf("Reads it at the next step, 3:20 PM", NOW_DOES, DONE_DOES, "Edit")
            assertEquals(line, readingOrder().drop(2))
        }
    }

    @Test
    fun `whoever chooses with the keyboard stays in the same place, and is at the message when the buttons go`() {
        val hands = Hands(InputMode.Keyboard)
        showInChat(content = {
            CompositionLocalProvider(LocalInputModeManager provides hands) { Waiting() }
        }) { colors ->
            button(DONE_DOES).requestFocus()
            press(DONE_DOES)
            button(NEXT_DOES).assertIsFocused()
            button(NOW_DOES).requestFocus()
            press(NOW_DOES)
            assertEquals(listOf(WHEN_DONE, NOW), chosen)
            val words = onNode(hasText("Leave the login alone")).fetchSemanticsNode().place
            val bubble = focused().single()
            assertTrue("the bubble around the words: $bubble, $words", bubble.contains(words.center))

            fun ring() =
                screenshot().getPixel(bubble.center.x.toInt(), bubble.top.toInt() - 3) == colors.accentPrimary.toArgb()
            assertTrue("one sees where it is", ring())
            waits = null
            waitForIdle()
            assertEquals("it was read, and nothing else happens to the focus", listOf(bubble), focused())
            hands.inputMode = InputMode.Touch
            waitForIdle()
            assertFalse("a finger does not see that", ring())
        }
    }

    @Test
    fun `whoever is at a button of a message that is read right then is at the message, and nobody else`() {
        lateinit var input: InputModeManager
        lateinit var keys: FocusManager
        showInChat(content = {
            input = LocalInputModeManager.current
            keys = LocalFocusManager.current
            TextField("Then", {})
            Waiting()
        }) {
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            onNode(hasSetTextAction()).requestFocus()
            waits = null
            waitForIdle()
            onNode(hasSetTextAction()).assertIsFocused()
            waits = NEXT_STEP
            waitForIdle()
            runOnIdle { keys.moveFocus(FocusDirection.Next) }
            button(NOW_DOES).assertIsFocused()
            waits = null
            waitForIdle()
            val words = onNode(hasText("Leave the login alone")).fetchSemanticsNode().place
            assertTrue("${focused()}, $words", focused().single().contains(words.center))
        }
    }

    /** Whether somebody uses a keyboard, or a finger. */
    private class Hands(
        now: InputMode,
    ) : InputModeManager {
        override var inputMode by mutableStateOf(now)

        override fun requestInputMode(inputMode: InputMode): Boolean {
            this.inputMode = inputMode
            return true
        }
    }

    private fun ComposeUiTest.focused(): List<Rect> = onAllNodes(isFocused()).fetchSemanticsNodes().map { it.place }

    @Test
    fun `a tap takes the focus away from nobody who is writing`() =
        showInChat(content = {
            TextField("Then", {})
            Waiting()
        }) {
            onNode(hasSetTextAction()).performClick()
            for (way in listOf(DONE_DOES, NOW_DOES)) {
                choose(way)
                onNode(hasSetTextAction()).assertIsFocused()
            }
            assertEquals(listOf(WHEN_DONE, NOW), chosen)
        }

    @Test
    fun `a change is read out once, and neither what was like that from the beginning nor words that go`() =
        showInChat(content = { Waiting() }) {
            assertEquals(null, announced("Reads it at the next step"))
            waits = WHEN_DONE
            waitForIdle()
            assertEquals(LiveRegionMode.Polite, announced("Reads it when done"))
            for ((words, isNews) in listOf("Not now" to true, null to false, "Later" to true)) {
                reason = words
                waitForIdle()
                val expected = if (isNews) LiveRegionMode.Polite else null
                assertEquals("$words", expected, announced(words ?: "Reads it when done"))
            }
        }

    @Test
    fun `an app can say why it takes longer, and every new reason is read out once`() =
        showInChat(content = { Waiting() }) {
            val word = onNodeWithContentDescription(NEXT).fetchSemanticsNode().place
            for (why in listOf("subagents still work", "one subagent still works")) {
                because = why
                waitForIdle()
                assertEquals(LiveRegionMode.Polite, announced("$NEXT: $why"))
                val both = onNodeWithContentDescription("$NEXT: $why").fetchSemanticsNode().place
                assertTrue("it stands behind the word: $word, $both", both.width > word.width + 80)
                assertEquals("one can still choose", 2, buttons())
            }
            because = null
            waitForIdle()
            assertEquals("its end is no news", null, announced(NEXT))
        }

    @Test
    fun `a reason from the start is no news, it is over with Now, and other words take the place of all of it`() {
        because = "subagents still work"
        showInChat(content = { Waiting() }) {
            assertEquals(null, announced("$NEXT: subagents still work"))
            val then =
                listOf(NOW to "Stops the reply and reads it", WHEN_DONE to "Reads it when done: subagents still work")
            for ((way, said) in then) {
                waits = way
                waitForIdle()
                assertEquals("$way", LiveRegionMode.Polite, announced(said))
            }
            reason = "Goes on at 3:30 PM"
            waitForIdle()
            assertEquals(LiveRegionMode.Polite, announced("Goes on at 3:30 PM"))
        }
    }

    @Test
    fun `one that waits for a moment says until when, and the only other way is to try it now`() {
        val moments = listOf("Sunday, 11 PM" to null, "Monday, 4 AM" to null, "Monday, 4 AM" to "it is empty")
        turnScreenReaderOn()
        showInChat(content = { Waiting() }) {
            for ((moment, why) in moments) {
                until = moment
                because = why
                waitForIdle()
                val said = listOfNotNull("Waits until $moment", why).joinToString(": ")
                assertEquals(LiveRegionMode.Polite, announced(said))
                assertEquals(listOf("You", "Leave the login alone", said, TRY), readingOrder())
            }
            until = null
            because = null
            waitForIdle()
            assertEquals("its end is no news", null, announced(NEXT))
            assertEquals(2, buttons())
            until = "11 PM"
            waitForIdle()
            choose(TRY)
            assertEquals(listOf(NOW), chosen)
            assertEquals(listOf("You", "Leave the login alone", "Stops the reply and reads it"), readingOrder())
        }
    }

    @Test
    fun `whoever has sent it can take it back, as long as nobody has read it`() {
        var taken = 0
        takeBack = { taken++ }
        showInChat(content = { Waiting() }) {
            button(BACK).assertExists()
            assertEquals("behind the other two", 3, buttons())
            choose(DONE_DOES)
            button(BACK).performTouchInput { click() }
            assertEquals("a quick second tap", 0, taken)
            choose(BACK)
            assertEquals(1, taken)
            until = "11 PM"
            waitForIdle()
            assertEquals("and to try it now", 2, buttons())
            for (way in listOf(NOW, null)) {
                waits = way
                waitForIdle()
                assertEquals("$way", 0, buttons())
            }
        }
        showInChat(content = { NockerlMessage(USER, waits = WHEN_DONE, onTakeBack = {}) { Text("a") } }) {
            button(BACK).assertExists()
            assertEquals("also alone", 1, buttons())
        }
    }

    private fun ComposeUiTest.announced(said: String): LiveRegionMode? =
        onNodeWithContentDescription(said).fetchSemanticsNode().config.getOrNull(SemanticsProperties.LiveRegion)

    @Test
    fun `the dot moves only for the moment until it is read, and the bubble is paler as long as it waits`() =
        showInChat(content = { Waiting() }) {
            mainClock.autoAdvance = false

            fun dots(way: NockerlWaits): Set<List<Int>> {
                waits = way
                repeat(60) { frame() }
                // The word begins with its dot, and that is 7 wide.
                val line = onNode(hasContentDescription("reads it", true, true)).fetchSemanticsNode().place
                val dot = Rect(line.left, line.top, line.left + 7, line.bottom)
                return List(4) { repeat(12) { frame() }.run { screenshot().colors(dot) } }.toSet()
            }
            val still = dots(NEXT_STEP)
            assertEquals("next step", 1, still.size)
            assertTrue("there is a dot", still.single().distinct().size > 1)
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
        for (moment in listOf(null, "Sunday, 11 PM")) {
            until = moment
            for ((letters, wide) in listOf(1f to 387, 1f to 240, 2f to 387, 2f to 280)) {
                showInChat(density = 2f, fontScale = letters, content = {
                    Column(Modifier.width(wide.dp)) { Waiting() }
                }) { assertEquals("$letters in $wide, $moment", emptyList<String>(), cutOff()) }
            }
            takeBack = {}
        }
    }

    @Composable
    private fun Waiting(
        from: NockerlMessageFrom = USER,
        status: NockerlMessageStatus? = null,
    ) = NockerlMessage(
        from = from,
        status = status,
        statusText = reason,
        waits = waits,
        waitsReason = because,
        waitsUntil = until,
        onTakeBack = takeBack,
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

    /** A tap, as soon as it counts. */
    private fun ComposeUiTest.choose(does: String) {
        mainClock.advanceTimeBy(HALF_A_SECOND)
        button(does).performTouchInput { click() }
        waitForIdle()
    }

    private fun ComposeUiTest.press(does: String) {
        mainClock.advanceTimeBy(HALF_A_SECOND)
        button(does).performKeyInput { pressKey(Key.Enter) }
        waitForIdle()
    }

    private fun SemanticsNodeInteractionCollection.count(): Int = fetchSemanticsNodes().size

    private fun ComposeUiTest.buttons() = onAllNodes(hasClickAction()).fetchSemanticsNodes().size

    private companion object {
        const val HALF_A_SECOND = 520L
        const val NEXT = "Reads it at the next step"
        const val NOW_DOES = "Now: stops the reply and reads it"
        const val NEXT_DOES = "Next step: reads it and goes on"
        const val DONE_DOES = "When done: finishes the reply first"
        const val TRY = "Now: tries it right away"
        const val BACK = "Take back: nobody reads it"
    }
}
